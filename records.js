'use strict';

// Tabla de records local (top 5 único para todos los modos), mejor combo y
// líneas máximas históricas, y pantalla de inicio. Todo se guarda en
// localStorage bajo RECORDS_STORAGE_KEY.
const startScreen = document.getElementById('start-screen');
const startRecordsEl = document.getElementById('start-records');
const playBtn = document.getElementById('play-btn');
const resultEl = document.getElementById('result');
const recordMsg = document.getElementById('record-msg');
const recordForm = document.getElementById('record-form');
const recordNameInput = document.getElementById('record-name');
const resultRecordsEl = document.getElementById('result-records');

let pendingRecord = null;   // marca de la última partida, aún sin guardar
let savedRecord = null;     // marca recién guardada (para resaltar su fila)
let unsavedRecords = null;  // copia en memoria, solo si localStorage no deja escribir
let nameGuardUntil = 0;     // hasta este instante el campo de nombre ignora el teclado
let staleKeys = new Set();  // teclas que ya estaban pulsadas al acabar la partida
const heldKeys = new Set();

// ---- Almacenamiento ----

function toCount(value) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function cleanName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return [...name].slice(0, RECORD_NAME_MAX).join('').trim() || DEFAULT_PLAYER_NAME;
}

// Normaliza lo leído: descarta entradas inválidas en vez de confiar en la forma.
function normalizeRecords(data) {
  const source = data && typeof data === 'object' ? data : {};
  const top = (Array.isArray(source.top) ? source.top : [])
    .filter(r => r && typeof r === 'object' && toCount(r.score) > 0)
    .map(r => ({
      name: cleanName(r.name),
      score: toCount(r.score),
      lines: toCount(r.lines),
      level: toCount(r.level) || 1,
      combo: toCount(r.combo),
      mode: typeof r.mode === 'string' ? r.mode : '',
      date: typeof r.date === 'string' ? r.date : '',
    }));
  return {
    top: sortTop(top),
    bestCombo: toCount(source.bestCombo),
    maxLines: toCount(source.maxLines),
  };
}

// El orden es estable: en caso de empate, la marca más antigua queda delante.
function sortTop(top) {
  return [...top].sort((a, b) => b.score - a.score).slice(0, RECORDS_MAX);
}

function loadRecords() {
  if (unsavedRecords) return unsavedRecords;
  try {
    return normalizeRecords(JSON.parse(localStorage.getItem(RECORDS_STORAGE_KEY)));
  } catch (e) {
    return normalizeRecords(null); // JSON corrupto o almacenamiento no disponible
  }
}

function saveRecords(records) {
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    unsavedRecords = null;
  } catch (e) {
    unsavedRecords = records;
  }
}

function loadPlayerName() {
  try {
    return cleanName(localStorage.getItem(PLAYER_NAME_STORAGE_KEY));
  } catch (e) {
    return DEFAULT_PLAYER_NAME;
  }
}

function savePlayerName(name) {
  try {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, name);
  } catch (e) {
    // Sin almacenamiento solo se pierde la comodidad de recordar el nombre.
  }
}

// ---- Vista ----

function addElement(parent, tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text; // nunca innerHTML: el nombre es texto libre
  parent.appendChild(el);
  return el;
}

// Por valor: lo releído de localStorage no conserva la identidad del objeto.
function isSameRecord(a, b) {
  return !!b && a.date === b.date && a.score === b.score;
}

function formatCombo(value) {
  return value > 0 ? `x${value}` : '–'; // mismo formato que el HUD
}

function renderRecords(container, records, highlighted) {
  container.textContent = '';
  addElement(container, 'span', 'label', 'TOP 5');

  if (records.top.length) {
    const table = addElement(container, 'table', 'records-table');
    const headRow = addElement(addElement(table, 'thead'), 'tr');
    for (const title of ['#', 'Nombre', 'Puntos', 'Lín.', 'Combo']) {
      addElement(headRow, 'th', '', title).scope = 'col';
    }
    const body = addElement(table, 'tbody');
    records.top.forEach((record, i) => {
      const row = addElement(body, 'tr', isSameRecord(record, highlighted) ? 'current' : '');
      addElement(row, 'td', '', i + 1);
      const nameCell = addElement(row, 'td', 'records-name');
      addElement(nameCell, 'span', '', record.name);
      const modeName = Object.hasOwn(MODES, record.mode) ? MODES[record.mode].name : '';
      addElement(nameCell, 'small', '', [`Nv. ${record.level}`, modeName].filter(Boolean).join(' · '));
      addElement(row, 'td', '', record.score.toLocaleString());
      addElement(row, 'td', '', record.lines);
      addElement(row, 'td', '', formatCombo(record.combo));
    });
  } else {
    addElement(container, 'p', 'records-empty', 'Todavía no hay records');
  }

  const stats = addElement(container, 'p', 'records-stats');
  addElement(stats, 'span', '', `Mejor combo: ${formatCombo(records.bestCombo)}`);
  addElement(stats, 'span', '', `Líneas máximas: ${records.maxLines || '–'}`);

  if (hasStoredRecords()) addClearButton(container);
}

function hasStoredRecords() {
  const { top, bestCombo, maxLines } = loadRecords();
  return top.length > 0 || bestCombo > 0 || maxLines > 0;
}

// Confirmación en dos clics: el primero arma el botón durante unos segundos.
function addClearButton(container) {
  const button = addElement(container, 'button', 'records-clear', 'Borrar records');
  button.type = 'button';
  let armed = false;
  let armedAt = 0;
  button.addEventListener('click', () => {
    if (armed) {
      // Un doble clic (o Enter mantenido) no cuenta como confirmación.
      if (performance.now() - armedAt >= RECORDS_CONFIRM_DELAY_MS) clearRecords();
      return;
    }
    armed = true;
    armedAt = performance.now();
    button.textContent = '¿Seguro? Pulsa otra vez';
    button.classList.add('armed');
    setTimeout(() => {
      armed = false;
      button.textContent = 'Borrar records';
      button.classList.remove('armed');
    }, RECORDS_CONFIRM_MS);
  });
}

function clearRecords() {
  saveRecords(normalizeRecords(null));
  savedRecord = null;
  if (isStartScreenOpen()) {
    renderStartRecords();
    playBtn.focus();
  } else {
    if (!pendingRecord) showRecordMessage('Records borrados');
    renderResultRecords();
    (pendingRecord ? recordNameInput : recordMsg).focus();
  }
}

// ---- Pantalla de inicio ----

function isStartScreenOpen() {
  return !startScreen.classList.contains('hidden');
}

function renderStartRecords() {
  renderRecords(startRecordsEl, loadRecords(), null);
}

function showStartScreen() {
  gameOver = true; // aún no hay partida en curso: nada que pausar ni terminar
  renderStartRecords();
  startScreen.classList.remove('hidden');
  playBtn.focus();
}

// ---- Fin de partida ----

function showRecordMessage(text) {
  recordMsg.textContent = text;
  recordMsg.classList.toggle('hidden', !text);
}

// Mientras la marca está pendiente se muestra ya en su puesto, con el nombre
// que haya en el campo.
function renderResultRecords() {
  const records = loadRecords();
  if (!pendingRecord) {
    renderRecords(resultRecordsEl, records, savedRecord);
    return;
  }
  const preview = { ...pendingRecord, name: cleanName(recordNameInput.value) };
  renderRecords(resultRecordsEl, { ...records, top: sortTop([...records.top, preview]) }, preview);
}

// La llaman endGame() y winGame() una sola vez por partida, con el overlay ya visible.
function registerGameEnd() {
  const records = loadRecords();
  records.bestCombo = Math.max(records.bestCombo, gameBestCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  saveRecords(records);

  savedRecord = null;
  const last = records.top[RECORDS_MAX - 1];
  const qualifies = score > 0 && (!last || score > last.score);
  pendingRecord = qualifies
    ? { name: '', score, lines, level, combo: gameBestCombo, mode: activeModeId, date: new Date().toISOString() }
    : null;

  recordNameInput.value = loadPlayerName();
  recordForm.classList.toggle('hidden', !qualifies);
  showRecordMessage(qualifies ? '¡Nuevo récord! Entras en el top 5' : '');
  renderResultRecords();
  resultEl.classList.remove('hidden');

  if (qualifies) {
    // El jugador puede seguir aporreando teclas: que no escriban ni envíen el nombre.
    nameGuardUntil = performance.now() + RECORD_NAME_GUARD_MS;
    staleKeys = new Set(heldKeys);
    recordNameInput.focus();
    recordNameInput.select();
  }
}

function commitPendingRecord() {
  if (!pendingRecord) return;
  const entry = { ...pendingRecord, name: cleanName(recordNameInput.value) };
  pendingRecord = null;
  const records = loadRecords();
  records.top = sortTop([...records.top, entry]);
  // Solo cambia algo si se borraron los records con la marca aún pendiente.
  records.bestCombo = Math.max(records.bestCombo, entry.combo);
  records.maxLines = Math.max(records.maxLines, entry.lines);
  saveRecords(records);
  savePlayerName(entry.name);
  savedRecord = entry;
}

// Se llama al principio de init(): guarda la marca pendiente y cierra la
// pantalla de inicio y el bloque de resultados (así no aparece en los demás
// usos de #overlay, como el menú de habilidades).
function closeRecordScreens() {
  commitPendingRecord();
  playBtn.blur();
  recordNameInput.blur();
  startScreen.classList.add('hidden');
  resultEl.classList.add('hidden');
}

playBtn.addEventListener('click', () => init());

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  commitPendingRecord();
  recordForm.classList.add('hidden');
  showRecordMessage('Récord guardado');
  renderResultRecords();
  recordMsg.focus(); // no a "Reiniciar": un Enter mantenido reiniciaría la partida
});

recordNameInput.addEventListener('input', renderResultRecords);
recordNameInput.addEventListener('keydown', e => {
  if (performance.now() < nameGuardUntil) staleKeys.add(e.code); // bloqueada hasta que se suelte
  if (staleKeys.has(e.code)) e.preventDefault();
});

// Al cerrar o recargar la página tampoco se pierde la marca pendiente.
window.addEventListener('pagehide', commitPendingRecord);

document.addEventListener('keydown', e => heldKeys.add(e.code), true);
document.addEventListener('keyup', e => { heldKeys.delete(e.code); staleKeys.delete(e.code); }, true);
window.addEventListener('blur', () => { heldKeys.clear(); staleKeys.clear(); });
