'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CACHE_DIR = path.join(__dirname, '..', '.cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let lastRequestAt = 0;
async function throttle(minGapMs) {
  const now = Date.now();
  const wait = Math.max(0, lastRequestAt + minGapMs - now);
  lastRequestAt = now + wait;
  if (wait > 0) await sleep(wait);
}

function cacheFile(url) {
  return path.join(CACHE_DIR, crypto.createHash('sha1').update(url).digest('hex') + '.json');
}

function readCache(url) {
  try {
    const f = cacheFile(url);
    if (!fs.existsSync(f)) return null;
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!data || typeof data.body !== 'string') return null;
    return data;
  } catch {
    return null;
  }
}

function writeCache(url, body, finalUrl) {
  try {
    fs.writeFileSync(cacheFile(url), JSON.stringify({ ts: Date.now(), finalUrl, body }));
  } catch {
    /* кэш не критичен */
  }
}

/**
 * Загружает текст страницы с повторами, вежливой задержкой и дисковым кэшем.
 * Если сеть недоступна, возвращает устаревший кэш (с пометкой stale).
 */
async function fetchText(url, opts = {}) {
  const {
    maxAgeMs = 10 * 60 * 1000,
    retries = 3,
    timeoutMs = 20000,
    minGapMs = 350,
    headers = {},
  } = opts;

  const cached = readCache(url);
  if (cached && Date.now() - cached.ts <= maxAgeMs) {
    return { text: cached.body, finalUrl: cached.finalUrl || url, fromCache: true, stale: false };
  }

  let lastError = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      await throttle(minGapMs);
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
      if (!res.ok) throw new Error('HTTP ' + res.status);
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
