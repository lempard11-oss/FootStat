'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Хранилище «Аналитики ставок»: прогнозы, которые сайт делает сам.
// На обычном сервере (Render) файл лежит в .cache. При недоступности FS — только в памяти.
const BASE_DIR = path.join(__dirname, '..', '.cache');
const FILE = path.join(BASE_DIR, 'bets.json');

let mem = { updatedAt: null, days: {} };
let loaded = false;

function ensureDir() {
  try {
    fs.mkdirSync(BASE_DIR, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

function load() {
  if (loaded) return mem;
  loaded = true;
  try {
    if (fs.existsSync(FILE)) {
      const raw = fs.readFileSync(FILE, 'utf8');
      const data = JSON.parse(raw);
      if (data && typeof data === 'object' && data.days) mem = data;
    }
  } catch {
    /* игнорируем повреждённый файл */
  }
  return mem;
}

function save() {
  mem.updatedAt = new Date().toISOString();
  try {
    if (ensureDir()) fs.writeFileSync(FILE, JSON.stringify(mem));
  } catch {
    /* хранилище только в памяти */
  }
}

function getStore() {
  return load();
}

function getDay(date) {
  const st = load();
  return st.days[date] || [];
}

function setDay(date, list) {
  const st = load();
  st.days[date] = list;
  save();
}

function addPrediction(p) {
  if (!p || !p.date || !p.home || !p.away) return null;
  const st = load();
  const day = st.days[p.date] || [];
  const key = String(p.home.id) + '|' + String(p.away.id) + '|' + p.date;
  const idx = day.findIndex((x) => x.key === key);
  if (idx >= 0) {
    // не теряем уже найденный результат
    if (day[idx].result && !p.result) p.result = day[idx].result;
    day[idx] = { ...day[idx], ...p, key };
  } else {
    day.push({ ...p, key });
  }
  st.days[p.date] = day;
  save();
  return p;
}

function updateResult(date, key, result) {
  const st = load();
  const day = st.days[date];
  if (!day) return false;
  const item = day.find((x) => x.key === key);
  if (!item) return false;
  item.result = result;
  save();
  return true;
}

function listDates() {
  const st = load();
  return Object.keys(st.days).sort().reverse();
}

function allPredictions() {
  const st = load();
  const out = [];
  for (const d of Object.keys(st.days)) {
    for (const p of st.days[d]) out.push(p);
  }
  out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return out;
}

module.exports = {
  getStore,
  getDay,
  setDay,
  addPrediction,
  updateResult,
  listDates,
  allPredictions,
};
