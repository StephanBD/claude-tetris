'use strict';

// Skins visuales: cada una aporta la paleta (mismos índices que COLORS), el
// color de la rejilla por tema, el color del glifo de power-up, el alpha del ghost y
// la función que pinta un bloque. La apariencia de la página (fondo, panel, botones) vive en
// style.css bajo [data-skin="..."].

// ---- Sprites ----
// Los bloques con glow, curvas o textura se pintan una sola vez por color y
// tamaño en un canvas aparte y después solo se copian: shadowBlur en 200 celdas
// por frame sería caro, y así la sombra nunca toca el contexto del tablero.
// Al ser una única copia, el alpha del ghost también se aplica de forma uniforme.
const skinSprites = new Map();

function getSprite(key, side, paint) {
  let sprite = skinSprites.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = Math.ceil(side);
    paint(sprite.getContext('2d'));
    skinSprites.set(key, sprite);
  }
  return sprite;
}

// Mezcla dos colores #rrggbb; t = 0 devuelve `a`, t = 1 devuelve `b`.
function mixColor(a, b, t) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mixed = [0, 1, 2].map(i => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t));
  return `rgb(${mixed.join(',')})`;
}

function roundedRectPath(context, x, y, side, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + side, y, x + side, y + side, radius);
  context.arcTo(x + side, y + side, x, y + side, radius);
  context.arcTo(x, y + side, x, y, radius);
  context.arcTo(x, y, x + side, y, radius);
  context.closePath();
}

// ---- Funciones de dibujo ----

function drawRetroCell(context, px, py, color, size) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function drawNeonCell(context, px, py, color, size) {
  // El halo rebasa la celda un 20 % como mucho: se funde con las vecinas sin
  // llegar a tapar su glifo de power-up.
  const pad = size * 0.2;
  const sprite = getSprite(`neon|${color}|${size}`, size + pad * 2, g => {
    const line = Math.max(0.75, size * 0.08);
    const inset = pad + size * 0.1 + line / 2;
    const side = size * 0.8 - line;
    roundedRectPath(g, inset, inset, side, size * 0.12);
    g.fillStyle = mixColor(color, '#000000', 0.45);
    g.strokeStyle = color;
    g.lineWidth = line;
    g.shadowColor = color;
    g.shadowBlur = size * 0.3;
    g.fill();
    g.stroke();
    // Filo interior claro, como el gas encendido del tubo.
    g.shadowBlur = 0;
    g.strokeStyle = mixColor(color, '#ffffff', 0.6);
    g.lineWidth = line * 0.4;
    g.stroke();
  });
  context.drawImage(sprite, px - pad, py - pad);
}

function drawPastelCell(context, px, py, color, size) {
  const sprite = getSprite(`pastel|${color}|${size}`, size, g => {
    const line = Math.max(0.5, size * 0.05);
    const inset = size * 0.04 + line / 2;
    const side = size - inset * 2;
    roundedRectPath(g, inset, inset, side, size * 0.26);
    g.fillStyle = color;
    g.fill();
    // El borde más oscuro mantiene visibles los tonos claros sobre fondo blanco.
    g.strokeStyle = mixColor(color, '#4a3560', 0.4);
    g.lineWidth = line;
    g.stroke();
    roundedRectPath(g, size * 0.2, size * 0.17, size * 0.22, size * 0.1);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fill();
  });
  context.drawImage(sprite, px, py);
}

// Textura 7x7: cada carácter es un "píxel" con su tono ('.' = color base).
const PIXEL_TEXTURE = [
  'HHHHHHL',
  'HLL...D',
  'HL.d..D',
  'H..d.dD',
  'H.dd..D',
  'H..d.dD',
  'LDDDDDD',
];
const PIXEL_TONES = {
  H: ['#ffffff', 0.5],
  L: ['#ffffff', 0.22],
  d: ['#000000', 0.16],
  D: ['#000000', 0.42],
  '.': ['#000000', 0],
};

function drawPixelCell(context, px, py, color, size) {
  const cells = PIXEL_TEXTURE.length;
  const sprite = getSprite(`pixel|${color}`, cells, g => {
    PIXEL_TEXTURE.forEach((row, y) => [...row].forEach((tone, x) => {
      g.fillStyle = mixColor(color, ...PIXEL_TONES[tone]);
      g.fillRect(x, y, 1, 1);
    }));
  });
  const gap = size / 30;
  // Por debajo de 2 px por texel el vecino más próximo se comería filas enteras.
  context.imageSmoothingEnabled = size < cells * 2;
  context.drawImage(sprite, px + gap, py + gap, size - gap * 2, size - gap * 2);
}

// ---- Tabla de skins ----

const SKINS = {
  retro: {
    name: 'Retro',
    colors: COLORS,
    grid: GRID_COLORS,
    glyph: '#fff',
    ghostAlpha: 0.2,
    drawCell: drawRetroCell,
  },
  neon: {
    name: 'Neon',
    colors: [
      null,
      '#00e5ff', // 1  I
      '#ffe600', // 2  O
      '#c53dff', // 3  T
      '#39ff14', // 4  S
      '#ff1f3d', // 5  Z
      '#1f5cff', // 6  J
      '#ff8a00', // 7  L
      '#74839c', // 8  basura
      '#ff5fc8', // 9  +
      '#00b38a', // 10 U
      '#8f7dff', // 11 Y
      '#f6ffa3', // 12 single
      '#b8734a', // 13 hollow
      '#ffffff', // 14 comodín
    ],
    grid: { dark: '#15152b', light: '#2b1535' },
    glyph: '#fff',
    ghostAlpha: 0.45,
    drawCell: drawNeonCell,
  },
  pastel: {
    name: 'Pastel',
    colors: [
      null,
      '#9be8f2', // 1  I
      '#ffdd80', // 2  O
      '#e39fe6', // 3  T
      '#abe39b', // 4  S
      '#ff9a9a', // 5  Z
      '#8cc0ff', // 6  J
      '#ffbd85', // 7  L
      '#b3bac6', // 8  basura
      '#ffb8dc', // 9  +
      '#74cbb2', // 10 U
      '#a596ee', // 11 Y
      '#fffac4', // 12 single
      '#c9a184', // 13 hollow
      '#ffffff', // 14 comodín
    ],
    grid: { dark: '#3d3850', light: '#eadff0' },
    glyph: '#4a3560',
    ghostAlpha: 0.3,
    drawCell: drawPastelCell,
  },
  pixel: {
    name: 'Pixel art',
    colors: [
      null,
      '#38d8e8', // 1  I
      '#ffc800', // 2  O
      '#b040d0', // 3  T
      '#40c840', // 4  S
      '#e02840', // 5  Z
      '#3060e8', // 6  J
      '#ff8420', // 7  L
      '#808090', // 8  basura
      '#ff78b0', // 9  +
      '#008c78', // 10 U
      '#7858d8', // 11 Y
      '#fff088', // 12 single
      '#a85838', // 13 hollow
      '#fff4e8', // 14 comodín
    ],
    grid: { dark: '#2c2c4c', light: '#c8c0a0' },
    glyph: '#fff',
    ghostAlpha: 0.25,
    drawCell: drawPixelCell,
  },
};

// ---- Skin activa ----

const skinSelect = document.getElementById('skin-select');
let currentSkin = DEFAULT_SKIN;

function getActiveSkin() {
  return SKINS[currentSkin];
}

// Repinta los tres canvas con el estado actual. Hace falta al cambiar de skin o
// de tema porque el bucle puede estar parado (pausa, menús, fin de partida).
function redrawCanvases() {
  if (!current) return; // todavía no hay partida
  draw();
  drawNextPanel();
  drawHoldPanel();
}

function applySkin(id) {
  // Solo claves propias: 'constructor' y compañía también "existen" en SKINS.
  currentSkin = Object.prototype.hasOwnProperty.call(SKINS, id) ? id : DEFAULT_SKIN;
  document.documentElement.dataset.skin = currentSkin;
  skinSelect.value = currentSkin;
  localStorage.setItem(SKIN_STORAGE_KEY, currentSkin);
  redrawCanvases();
}

// Evita que una misma tecla mueva la pieza y cambie la skin. Al cerrar la lista
// sin elegir nada no hay `change` ni blur: si se abrió con el ratón, la siguiente
// tecla es del juego; si se llegó con Tab, el teclado es del selector.
let skinSelectByPointer = false;

function onSkinSelectKeydown(e) {
  const canDetectOpen = CSS.supports('selector(:open)');
  if (skinSelectByPointer && canDetectOpen && !skinSelect.matches(':open')) {
    e.preventDefault();
    skinSelect.blur();
  } else {
    e.stopPropagation();
  }
}

function initSkin() {
  applySkin(localStorage.getItem(SKIN_STORAGE_KEY));
  skinSelect.addEventListener('pointerdown', () => { skinSelectByPointer = true; });
  skinSelect.addEventListener('blur', () => { skinSelectByPointer = false; });
  skinSelect.addEventListener('keydown', onSkinSelectKeydown);
  skinSelect.addEventListener('change', () => { applySkin(skinSelect.value); skinSelect.blur(); });
}
