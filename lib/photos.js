'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { fetchText } = require('./http');

// Кэш фото: диск, если доступен на запись; иначе — в памяти (serverless).
const CACHE_DIR_BASE = path.join(__dirname, '..', '.cache', 'photos');
let CACHE_DIR = CACHE_DIR_BASE;
try {
  fs.mkdirSync(CACHE_DIR_BASE, { recursive: true });
} catch {
  CACHE_DIR = null;
}
const memCache = new Map();
function memKey(key) {
  return crypto.createHash('sha1').update(key).digest('hex');
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const TTL_FOUND = 6 * 60 * 60 * 1000;
const TTL_NONE = 2 * 60 * 1000;

// домены стоковых/водяных/неудобных картинок — не берём
const BAD_HOSTS =
  /(gettyimages|alamy|shutterstock|dreamstime|123rf|istockphoto|depositphotos|agefotostock|zuma|imago-images|vecteezy|bigstock|photodune|canstock|stockphoto|pinterest|pinimg|lookaside\.instagram|instagram\.com|fbcdn|tiktokcdn|ytimg|youtube\.com|wikimedia\.org\/.*logo)/i;

function cacheFile(key) {
  return path.join(CACHE_DIR, crypto.createHash('sha1').update(key).digest('hex') + '.json');
}

function readCache(key) {
  try {
    if (CACHE_DIR) {
      const f = cacheFile(key);
      if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
    }
    return memCache.get(memKey(key)) || null;
  } catch {
    return memCache.get(memKey(key)) || null;
  }
}

function writeCache(key, data) {
  const entry = { ts: Date.now(), data };
  try {
    if (CACHE_DIR) fs.writeFileSync(cacheFile(key), JSON.stringify(entry));
  } catch {
    /* кэш не критичен */
  }
  memCache.set(memKey(key), entry);
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function teamToken(name) {
  const words = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, ' ')
    .split(' ')
    .filter((w) => w.length > 2 && !/^(fc|cf|sc|ac|afc|fk|sk|bk|if|club|football|the|uaefa|uefa)$/.test(w));
  return words[0] || '';
}

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, ' ')
    .replace(/\b(fc|cf|sc|ac|afc|fk|sk|bk|if|club|football|the|calcio)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function ddgImages(query) {
  const htmlUrl = 'https://duckduckgo.com/?q=' + encodeURIComponent(query) + '&iax=images&ia=images';
  const htmlRes = await fetchText(htmlUrl, {
    maxAgeMs: 0,
    retries: 1,
    timeoutMs: 8000,
    minGapMs: 150,
    headers: { Accept: 'text/html,application/xhtml+xml' },
  });
  const vqd = (htmlRes.text.match(/vqd=["']?([^"'&]+)/) || [])[1];
  if (!vqd) throw new Error('Не удалось получить токен поиска изображений');
  const apiUrl =
    'https://duckduckgo.com/i.js?l=us-en&o=json&q=' +
    encodeURIComponent(query) +
    '&vqd=' +
    encodeURIComponent(vqd) +
    '&f=,,,,,&p=1';
  const apiRes = await fetchText(apiUrl, {
    maxAgeMs: 0,
    retries: 1,
    timeoutMs: 8000,
    minGapMs: 150,
    headers: { Accept: 'application/json', Referer: 'https://duckduckgo.com/' },
  });
  const data = JSON.parse(apiRes.text);
  return Array.isArray(data.results) ? data.results : [];
}

function scoreResult(r, name) {
  const url = String(r.image || '');
  if (!/^https?:\/\//i.test(url)) return -100;
  let u;
  try {
    u = new URL(url);
  } catch {
    return -100;
  }
  if (BAD_HOSTS.test(u.hostname)) return -100;
  if (!/\.(jpe?g|png|webp)(?:$|[?#])/i.test(u.pathname + u.search)) return -100;
  if (r.width && r.width < 600) return -100;
  if (r.height && r.height < 320) return -100;
  let score = 0;
  const title = String(r.title || '') + ' ' + url;
  if (/train/i.test(title)) score += 3;
  const token = teamToken(name);
  if (token && u.hostname.indexOf(token) >= 0) score += 3;
  if (token && (r.title || '').toLowerCase().indexOf(token) >= 0) score += 1;
  if (r.width && r.height) {
    const ratio = r.width / r.height;
    if (ratio >= 1.2 && ratio <= 2.4) score += 2;
    else if (ratio < 1) score -= 3;
    if (r.width >= 1000 && r.height >= 500) score += 1;
  }
  if (/\.(jpe?g|png|webp)$/i.test(u.pathname)) score += 1;
  return score;
}

async function verifyImage(url) {
  // полностью скачиваем картинку с таймаутом: отсекаем медленные/недоступные хосты,
  // чтобы прокси-сервер потом гарантированно смог её отдать
  const headers = { 'User-Agent': UA, Accept: 'image/*,*/*;q=0.8' };
  try {
    const r = await fetch(url, { redirect: 'follow', headers, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return false;
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (ct && ct.indexOf('image/') !== 0) return false;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 15000) return false;
    return true;
  } catch {
    return false;
  }
}

async function pickForQuery(query, name) {
  let results;
  try {
    results = await ddgImages(query);
  } catch {
    return null;
  }
  const scored = results
    .map((r) => ({ r, score: scoreResult(r, name) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  let checked = 0;
  for (const item of scored) {
    if (checked >= 4) break;
    checked++;
    const r = item.r;
    if (await verifyImage(r.image)) {
      return {
        photo: r.image,
        type: 'training',
        title: r.title || null,
        source: hostOf(r.image),
      };
    }
  }
  return null;
}

/**
 * Ищет реальное фото тренировки команды в интернете.
 * Возвращает { photo, type:'training', title, source } или null.
 */
async function getTrainingPhoto({ name = '' } = {}) {
  const key = 'train|' + normalizeName(name);
  if (!key || key === 'train|') return null;
  const cached = readCache(key);
  if (cached) {
    const age = Date.now() - cached.ts;
    const ttl = cached.data ? TTL_FOUND : TTL_NONE;
    if (age < ttl) return cached.data;
  }
  let found = null;
  const queries = [name + ' training session', name + ' training', name + ' squad training'];
  for (const q of queries) {
    found = await pickForQuery(q, name);
    if (found) break;
  }
  writeCache(key, found);
  return found;
}

function scoreCoachResult(r, coachName, teamName) {
  const url = String(r.image || '');
  if (!/^https?:\/\//i.test(url)) return -100;
  let u;
  try {
    u = new URL(url);
  } catch {
    return -100;
  }
  if (BAD_HOSTS.test(u.hostname)) return -100;
  if (!/\.(jpe?g|png|webp)(?:$|[?#])/i.test(u.pathname + u.search)) return -100;
  if (r.width && r.width < 250) return -100;
  if (r.height && r.height < 250) return -100;

  const hay = (String(r.title || '') + ' ' + url).toLowerCase();
  const tokens = normalizeName(coachName).split(' ').filter((t) => t.length > 2);
  const lastToken = tokens.length ? tokens[tokens.length - 1] : '';
  const nameHits = tokens.length ? tokens.filter((t) => hay.indexOf(t) >= 0).length : 0;
  const teamTok = teamToken(teamName);
  const coachWord = /coach|trainer|manager|head coach|трене|entrenador|t[eé]cnico|allenatore|staff/i.test(hay);
  const hostTeam = Boolean(teamTok && u.hostname.indexOf(teamTok) >= 0);
  const teamWord = Boolean(teamTok && hay.indexOf(teamTok) >= 0);
  // имя тренера в подписи/адресе ИЛИ официальный сайт клуба со страницей тренерского штаба
  if (nameHits === 0 && !(coachWord && hostTeam)) return -100;
  if (!tokens.length && !hostTeam) return -100;

  let score = nameHits ? nameHits * 2 : 1;
  if (lastToken && hay.indexOf(lastToken) >= 0) score += 2;
  if (teamWord) score += 1;
  if (coachWord) score += 2;
  if (hostTeam) score += 2;

  if (r.width && r.height) {
    const ratio = r.height / r.width;
    if (ratio >= 1.0 && ratio <= 2.2) score += 3;
    else if (ratio > 0.75 && ratio < 1.0) score += 1;
    else if (ratio > 2.6) score -= 2;
    if (r.width >= 500) score += 1;
  }
  return score;
}

async function pickCoachForQuery(query, coachName, teamName) {
  let results;
  try {
    results = await ddgImages(query);
  } catch {
    return null;
  }
  const scored = results
    .map((r) => ({ r, score: scoreCoachResult(r, coachName, teamName) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  let checked = 0;
  for (const item of scored) {
    if (checked >= 4) break;
    checked++;
    const r = item.r;
    if (await verifyImage(r.image)) {
      return {
        photo: r.image,
        type: 'coach',
        coachName,
        title: r.title || null,
        source: hostOf(r.image),
      };
    }
  }
  return null;
}

/**
 * Ищет фото главного тренера в интернете (если на Transfermarkt его нет).
 */
async function getCoachPhoto({ coachName = '', teamName = '' } = {}) {
  if (!coachName) return null;
  const key = 'coachphoto|' + normalizeName(coachName) + '|' + normalizeName(teamName);
  const cached = readCache(key);
  if (cached) {
    const age = Date.now() - cached.ts;
    const ttl = cached.data ? TTL_FOUND : TTL_NONE;
    if (age < ttl) return cached.data;
  }
  const quotes = '"' + coachName + '" ';
  const queries = [
    quotes + teamName + ' coach',
    coachName + ' ' + teamName + ' trainer',
    coachName + ' head coach',
    coachName + ' coach portrait',
  ];
  let found = null;
  for (const q of queries) {
    found = await pickCoachForQuery(q, coachName, teamName);
    if (found) break;
  }
  writeCache(key, found);
  return found;
}

function normSimple(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9а-яё ]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPersonDescription(desc) {
  return /(football|soccer|manager|coach|player|futbol|entrenador|тренер|футбол|teknik|trainer|allenatore|entra|joueur|treinador|fußball|spieler|calcio|futebol)/i.test(
    String(desc || '')
  );
}

function pickWikipediaPage(pages, coachName) {
  const toks = normSimple(coachName)
    .split(' ')
    .filter((t) => t.length > 2);
  if (!toks.length) return null;
  let best = null;
  let bestScore = 0;
  for (const p of pages) {
    const thumb = p && p.thumbnail && p.thumbnail.source;
    if (!thumb && !(p && p.original && p.original.source)) continue;
    const title = normSimple(p.title || '');
    const desc = (p.description || '') + ' ' + (p.extract || '');
    const hits = toks.filter((t) => title.indexOf(t) >= 0).length;
    if (!hits) continue;
    if (/(club|team|stadium|disambiguation)/i.test(p.description || '')) continue;
    if (!isPersonDescription(desc) && hits < toks.length) continue;
    let score = hits * 2;
    if (hits === toks.length) score += 3;
    if (/(manager|coach|entrenador|тренер|teknik|trainer|allenatore|head coach)/i.test(desc)) score += 2;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/**
 * Ищет фото тренера в Википедии (надёжный запасной источник).
 */
let wikiCooldownUntil = 0;

async function getWikipediaCoachPhoto({ coachName = '' } = {}) {
  if (!coachName) return null;
  if (Date.now() < wikiCooldownUntil) return null;
  const key = 'wikicoach|' + normSimple(coachName);
  const cached = readCache(key);
  if (cached) {
    const age = Date.now() - cached.ts;
    const ttl = cached.data ? TTL_FOUND : TTL_NONE;
    if (age < ttl) return cached.data;
  }
  const langs = ['en', 'ru', 'es', 'tr'];
  let found = null;
  for (const lang of langs) {
    try {
      const url =
        'https://' +
        lang +
        '.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
        encodeURIComponent(coachName + ' football coach') +
        '&gsrlimit=5&prop=pageimages|description&piprop=thumbnail|original&pithumbsize=900&format=json&origin=*';
      const res = await fetchText(url, {
        maxAgeMs: TTL_FOUND,
        retries: 1,
        timeoutMs: 6000,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'FootballMatchAnalyzer/1.0 (personal local app; contact: local@example.com)',
        },
      });
      const data = JSON.parse(res.text);
      const pages = data.query ? Object.values(data.query.pages) : [];
      const page = pickWikipediaPage(pages, coachName);
      if (page) {
        const photo = (page.thumbnail && page.thumbnail.source) || (page.original && page.original.source);
        if (photo) {
          found = { photo, type: 'coach', coachName, source: 'Wikipedia', title: page.title || null };
          break;
        }
      }
    } catch {
      // Википедия недоступна/ограничила запросы — не долбим остальные языки
      wikiCooldownUntil = Date.now() + 3 * 60 * 1000;
      break;
    }
  }
  writeCache(key, found);
  return found;
}

module.exports = { getTrainingPhoto, getCoachPhoto, getWikipediaCoachPhoto };


