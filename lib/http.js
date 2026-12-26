'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Кэш-диск. На serverless (Netlify/Vercel) файловая система доступна только для чтения —
// тогда кэш работает в памяти (getters ниже используют safeCacheDir()).
const CACHE_DIR_BASE = path.join(__dirname, '..', '.cache');
let CACHE_DIR = CACHE_DIR_BASE;
try {
  fs.mkdirSync(CACHE_DIR_BASE, { recursive: true });
} catch {
  CACHE_DIR = null; // кэш только в памяти
}

const memCache = new Map();

function memKey(url) {
  return crypto.createHash('sha1').update(url).digest('hex');
}

function safeCacheDir() {
  return CACHE_DIR;
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const THROTTLE_BY_PASS = new Map();
async function throttle(minGapMs, pass) {
  // Ограничение только внутри одной последовательности (pass), а не глобально:
  // разные независимые запросы выполняются параллельно.
  const key = pass || 'default';
  const now = Date.now();
  const last = THROTTLE_BY_PASS.get(key) || 0;
  const wait = Math.max(0, last + minGapMs - now);
  THROTTLE_BY_PASS.set(key, now + wait);
  if (wait > 0) await sleep(wait);
}

function cacheFile(url) {
  return path.join(CACHE_DIR, crypto.createHash('sha1').update(url).digest('hex') + '.json');
}

function readCache(url) {
  try {
    if (CACHE_DIR) {
      const f = cacheFile(url);
      if (fs.existsSync(f)) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8'));
        if (data && typeof data.body === 'string') return data;
      }
    }
    return memCache.get(memKey(url)) || null;
  } catch {
    return memCache.get(memKey(url)) || null;
  }
}

function writeCache(url, body, finalUrl) {
  const entry = { ts: Date.now(), finalUrl, body };
  try {
    if (CACHE_DIR) fs.writeFileSync(cacheFile(url), JSON.stringify(entry));
  } catch {
    /* кэш не критичен */
  }
  memCache.set(memKey(url), entry);
}

/**
 * Загружает текст страницы с повторами, вежливой задержкой и дисковым кэшем.
 * Если сеть недоступна, возвращает устаревший кэш (с пометкой stale).
 */
async function fetchText(url, opts = {}) {
  const {
    maxAgeMs = 10 * 60 * 1000,
    retries = 2,
    timeoutMs = 10000,
    minGapMs = 120,
    headers = {},
    throttleKey = url,
  } = opts;

  const cached = readCache(url);
  if (cached && Date.now() - cached.ts <= maxAgeMs) {
    return { text: cached.body, finalUrl: cached.finalUrl || url, fromCache: true, stale: false };
  }

  let lastError = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      await throttle(minGapMs, throttleKey);
      const res = await fetch(url, {
        redirect: 'follow',
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          ...headers,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok || res.status === 202) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (!text || text.length < 100) throw new Error('Пустой ответ');
      writeCache(url, text, res.url);
      return { text, finalUrl: res.url, fromCache: false, stale: false };
    } catch (err) {
      lastError = err;
      if (err && err.message === 'HTTP 429') break;
      if (attempt < retries - 1) await sleep(1000 * (attempt + 1));
    }
  }

  if (cached) {
    return { text: cached.body, finalUrl: cached.finalUrl || url, fromCache: true, stale: true };
  }
  throw lastError || new Error('Не удалось загрузить ' + url);
}

function decodeEntities(s) {
  if (!s) return '';
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function stripTags(s) {
  return decodeEntities(String(s || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { fetchText, decodeEntities, stripTags, sleep, CACHE_DIR };
