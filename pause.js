'use strict';

// Menú de pausa: overlay propio (#pause-overlay), independiente de #overlay,
// que usan game over, victoria y habilidades. `paused` es true si y solo si
// este menú está abierto.
const pauseOverlay = document.getElementById('pause-overlay');
const pauseMain = document.getElementById('pause-main');
const pauseControls = document.getElementById('pause-controls');
const pauseResumeBtn = document.getElementById('pause-resume');
const pauseRestartBtn = document.getElementById('pause-restart');
const pauseControlsBtn = document.getElementById('pause-show-controls');
const pauseBackBtn = document.getElementById('pause-back');
const startLevelSelect = document.getElementById('start-level');

// Teclas cuya pulsación inicial llegó durante el juego. Solo se aceptan las
// repeticiones de estas: así, una tecla que venía pulsada desde el menú no hace
// nada hasta soltarla y volver a pulsarla.
const keysPressedInGame = new Set();

function readStartLevel() {
  const saved = Number(localStorage.getItem(START_LEVEL_STORAGE_KEY));
  return Number.isInteger(saved) && saved >= 1 && saved <= MAX_START_LEVEL ? saved : 1;
}

// Con el menú abierto, el resto de la página no puede recibir el foco (con Tab
// se llegaría al selector de modo, que reinicia la partida).
function setBackgroundInert(inert) {
  for (const el of pauseOverlay.parentElement.children)
    if (el !== pauseOverlay) el.inert = inert;
}

function showPauseControls(show) {
  pauseMain.classList.toggle('hidden', show);
  pauseControls.classList.toggle('hidden', !show);
}

function openPauseMenu() {
  paused = true;
  cancelAnimationFrame(animId);
  startLevelSelect.value = readStartLevel();
  showPauseControls(false);
  setBackgroundInert(true);
  pauseOverlay.classList.remove('hidden');
  pauseResumeBtn.focus();
}

// Solo oculta el menú; quien lo llama (togglePause o init) arranca el bucle.
function closePauseMenu() {
  paused = false;
  if (pauseOverlay.contains(document.activeElement)) document.activeElement.blur();
  pauseOverlay.classList.add('hidden');
  setBackgroundInert(false);
  keysPressedInGame.clear();
}

function togglePause() {
  if (gameOver || abilityMenuOpen) return;
  if (!paused) {
    openPauseMenu();
    return;
  }
  closePauseMenu();
  cancelAnimationFrame(animId);
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

function backToPauseMenu() {
  showPauseControls(false);
  pauseControlsBtn.focus();
}

// Algunos navegadores envían a la página el Escape que cierra la lista desplegada
// del selector; ese Escape no debe cerrar también el menú.
function isStartLevelListOpen() {
  return CSS.supports('selector(:open)') && startLevelSelect.matches(':open');
}

// Devuelve true si la tecla es del menú de pausa y no debe llegar al juego.
// Silenciar (M) se atiende antes en game.js, así que sigue funcionando en pausa.
// No cancela la acción nativa (Tab, Enter, Espacio, flechas del selector).
function handlePauseKey(e) {
  if (e.code === 'Escape' && paused && isStartLevelListOpen()) return true;
  const isToggleKey = e.code === 'KeyP' || e.code === 'Escape';
  if (isToggleKey && !e.repeat) {
    if (e.code === 'Escape' && paused && !pauseControls.classList.contains('hidden')) backToPauseMenu();
    else togglePause();
    return true;
  }
  // Mantener Enter/Espacio no debe activar también el botón que recibe el foco después.
  if (paused && e.repeat && e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
  }
  return paused || isToggleKey;
}

// true si es la repetición de una tecla que no se pulsó durante el juego.
function isStaleRepeat(e) {
  if (e.repeat) return !keysPressedInGame.has(e.code);
  keysPressedInGame.add(e.code);
  return false;
}

for (let n = 1; n <= MAX_START_LEVEL; n++) startLevelSelect.add(new Option(n, n));
// La lista de controles se copia del tooltip para no mantenerla dos veces.
pauseControls.insertBefore(document.querySelector('#info-tooltip ul').cloneNode(true), pauseBackBtn);

pauseResumeBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', () => init());
pauseControlsBtn.addEventListener('click', () => {
  showPauseControls(true);
  pauseBackBtn.focus();
});
pauseBackBtn.addEventListener('click', backToPauseMenu);
startLevelSelect.addEventListener('change', () => {
  localStorage.setItem(START_LEVEL_STORAGE_KEY, startLevelSelect.value);
});
