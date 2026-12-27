'use strict';
const { fetchText, decodeEntities, stripTags } = require('./http');

const BASE = 'https://www.transfermarkt.com';
const SEARCH_TTL = 12 * 60 * 60 * 1000;
const SCHEDULE_TTL = 10 * 60 * 1000;
const INJURIES_TTL = 20 * 60 * 1000;

function getSeasonYear(date = new Date()) {
  const m = date.getMonth() + 1;
  return m >= 7 ? date.getFullYear() : date.getFullYear() - 1;
}

function looksLikeYouthOrReserve(name) {
  if (!name || !/[A-Za-z\u0400-\u04FF]/.test(name) || /^-+$/.test(name.trim())) return true;
  if (/^without club$/i.test(name.trim())) return true;
  return /(?:^|\s)(U1[5-9]|U2[0-3]|II|Juniors?|Youth|Women|Frauen|Ladies|Amateure|Academy|Reserve|B Team|Soccer School)(?:\s|$)/i.test(
    name
  ) || /\sB$/.test(name.trim());
}

function parseMarketValue(str) {
  if (!str) return 0;
  const m = String(str).match(/€\s*([\d.,]+)\s*(m|k|th|tsd|b|bn)?/i);
  if (!m) return 0;
  const num = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(num)) return 0;
  const unit = (m[2] || 'm').toLowerCase();
  if (unit === 'k' || unit === 'th' || unit === 'tsd') return num / 1000;
  if (unit === 'b' || unit === 'bn') return num * 1000;
  return num;
}

async function searchTeams(query) {
  const url = BASE + '/schnellsuche/ergebnis/schnellsuche?query=' + encodeURIComponent(query);
  const res = await fetchText(url, { maxAgeMs: SEARCH_TTL });
  const re = /href="(\/[^"]*\/startseite\/verein\/(\d+))"[^>]*>([^<]+)</g;
  const seen = new Map();
  let m;
  while ((m = re.exec(res.text))) {
    const href = m[1];
    const id = m[2];
    const name = stripTags(m[3]);
    if (!name || seen.has(id)) continue;
    if (looksLikeYouthOrReserve(name)) continue;
    const slug = href.split('/')[1];
    const badge = 'https://img.a.transfermarkt.technology/wappen/medium/' + id + '.png';
    seen.set(id, { id, slug, name, source: 'tm', badge });
    if (seen.size >= 12) break;
  }
  const q = String(query || '').trim().toLowerCase();
  const scored = [...seen.values()].map((t) => {
    const n = t.name.toLowerCase();
    let score = 0;
    if (n === q) score = 3;
    else if (n.indexOf(q) === 0) score = 2;
    else if (n.indexOf(q) >= 0) score = 1;
    return { t, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((x) => x.t);
}

function parseRank(text, teamId, seasonYear) {
  try {
    const needle = '/spielplan/verein/' + teamId + '/saison_id/' + seasonYear;
    let idx = -1;
    while ((idx = text.indexOf(needle, idx + 1)) >= 0) {
      const start = text.lastIndexOf('<tr', idx);
      const end = text.indexOf('</tr>', idx);
      if (start < 0 || end <= start) continue;
      const row = text.slice(start, end);
      // строка таблицы (в ней эмблема tiny), а не строка календаря и не JS-данные
      if (!row.includes('wappen/tiny')) continue;
      const m = row.match(/class="zentriert"[^>]*>\s*(\d+)\s*</);
      if (!m) continue;
      const n = Number(m[1]);
      if (n > 0 && n <= 30) return n;
    }
    return null;
  } catch {
    return null;
  }
}

function parseSchedulePage(text, teamId, seasonYear, now, stats) {
  const boxes = text.split(/<div class="box">/i);
  const matches = [];
  const competitions = [];
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  for (let i = 1; i < boxes.length; i++) {
    const box = boxes[i];
    const h2 = box.match(/<h2[\s\S]*?<\/h2>/i);
    const compLink = box.match(/href="\/([^"\/]+)\/startseite\/wettbewerb\/([A-Za-z0-9]+)\/saison_id\/\d+"/);
    if (!compLink) continue;
    const compName = (h2 ? stripTags(h2[0]) : '') || compLink[1];
    const comp = { name: compName, slug: compLink[1], code: compLink[2] };
    competitions.push(comp);

    const trs = [...box.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
    for (const row of trs) {
      if (!row.includes('/spielbericht/')) continue;
      const dm = row.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{2})\/(\d{2})\/(\d{4})/);
      if (!dm) continue;
      const day = Number(dm[1]);
      const month = Number(dm[2]);
      const year = Number(dm[3]);
      const ts = Date.UTC(year, month - 1, day);

      const venueM = row.match(/class="zentriert hauptlink">\s*([HA])\s*</);
      const venue = venueM ? venueM[1] : 'H';

      let opp = row.match(/title="([^"]+)"\s+href="\/[^"]*\/startseite\/verein\/(\d+)/);
      let opponent;
      if (opp) {
        opponent = { id: opp[2], name: decodeEntities(opp[1]) };
      } else {
        const alt = row.match(/href="\/[^"]*\/startseite\/verein\/(\d+)[^"]*"[^>]*>([^<]+)</);
        if (!alt) continue;
        opponent = { id: alt[1], name: stripTags(alt[2]) };
      }

      const anchorM = row.match(/<a[^>]*href="[^"]*spielbericht[^"]*"[^>]*>([\s\S]*?)<\/a>/);
      const anchorText = anchorM ? stripTags(anchorM[1]) : '';
      const sm = anchorText.match(/(\d+)\s*:\s*(\d+)/);
      const hasScore = Boolean(sm);
      const homeScore = hasScore ? Number(sm[1]) : null;
      const awayScore = hasScore ? Number(sm[2]) : null;
      const isFuture = ts >= todayUTC;
      if (!isFuture && !hasScore) continue;

      let teamGoals = null;
      let oppGoals = null;
      let result = null;
      if (hasScore) {
        teamGoals = venue === 'H' ? homeScore : awayScore;
        oppGoals = venue === 'H' ? awayScore : homeScore;
        result = teamGoals > oppGoals ? 'W' : teamGoals === oppGoals ? 'D' : 'L';
      }

      matches.push({
        date: String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0'),
        timestamp: ts,
        season: seasonYear,
        competition: comp.name,
        venue,
        opponent,
        homeScore,
        awayScore,
        teamGoals,
        oppGoals,
        result,
        isFuture,
      });
    }
  }

  const rank = parseRank(text, teamId, seasonYear);
  return { matches, competitions, rank };
}

async function getSchedulePage(id, slug, seasonYear) {
  const url = BASE + '/' + slug + '/spielplan/verein/' + id + '/saison_id/' + seasonYear;
  const res = await fetchText(url, { maxAgeMs: SCHEDULE_TTL });
  return res.text;
}

async function getInjuries(leagueSlug, leagueCode, teamId) {
  const url = BASE + '/' + leagueSlug + '/verletztespieler/wettbewerb/' + leagueCode;
  const res = await fetchText(url, { maxAgeMs: INJURIES_TTL });
  const chunks = res.text.split(/<tr class="(?:odd|even)">/i).slice(1);
  const injuries = [];
  for (const chunk of chunks) {
    const clubM = chunk.match(/title="([^"]+)"\s+href="[^"]*\/startseite\/verein\/(\d+)/);
    if (!clubM || clubM[2] !== String(teamId)) continue;
    const playerM = chunk.match(/title="([^"]+)"\s+href="[^"]*\/profil\/spieler\/(\d+)/);
    if (!playerM) continue;
    const posM = chunk.match(/<td>([^<]+)<\/td>\s*<\/tr>\s*<\/table>/);
    const injM = chunk.match(/<td class="links"[^>]*>([^<]*)<\/td>/);
    const dateM = chunk.match(/<td class="links"[^>]*>[^<]*<\/td>\s*<td class="zentriert">([^<]*)<\/td>/);
    const valM = chunk.match(/<td class="rechts">([^<]*)<\/td>/);
    const valueM = parseMarketValue(valM ? valM[1] : '');
    injuries.push({
      playerId: playerM[2],
      name: decodeEntities(playerM[1]),
      position: posM ? decodeEntities(posM[1]).trim() : '',
      injury: injM ? decodeEntities(injM[1]).trim() : '',
      returnDate: dateM ? dateM[1].trim() : '',
      marketValueM: valueM,
      isKey: valueM >= 15,
    });
  }
  injuries.sort((a, b) => b.marketValueM - a.marketValueM);
  return injuries;
}

/**
 * Собирает данные команды: матчи (прошлые + будущие), травмы, место в таблице.
 */
async function getTeamData({ id, slug, source = 'tm', fast = false }) {
  if (source !== 'tm' || !slug) {
    const err = new Error('Команда не из Transfermarkt');
    err.code = 'NOT_TM';
    throw err;
  }
  const now = new Date();
  const baseYear = getSeasonYear(now);
  const warnings = [];
  const seasons = [baseYear, baseYear - 1, baseYear - 2];

  let allMatches = [];
  let league = null;
  let rank = null;
  let mainScheduleLoaded = false;

  for (const year of seasons) {
    let text;
    let page;
    try {
      text = await getSchedulePage(id, slug, year);
      page = parseSchedulePage(text, id, year, now, null);
    } catch (e) {
      warnings.push('Не удалось загрузить календарь сезона ' + year + ': ' + e.message);
      continue;
    }
    const realComp = page.competitions.find((c) => !/^Record/i.test(c.name)) || page.competitions[0];
    if (realComp && !league) league = realComp;
    if (year === baseYear) {
      rank = page.rank;
      mainScheduleLoaded = page.matches.length > 0;
    }
    allMatches = allMatches.concat(page.matches);
    const pastCount = allMatches.filter((m) => !m.isFuture).length;
    if (pastCount >= 10) break;
  }

  const hasFutureFixtures = allMatches.some((m) => m.isFuture);
  if (!mainScheduleLoaded || !hasFutureFixtures) {
    // сезон ещё не начался или уже закончился (будущих матчей нет) —
    // пробуем календарь следующего сезона, если он уже опубликован
    try {
      const nextYear = baseYear + 1;
      const text = await getSchedulePage(id, slug, nextYear);
      const page = parseSchedulePage(text, id, nextYear, now, null);
      const realComp = page.competitions.find((c) => !/^Record/i.test(c.name)) || page.competitions[0];
      if (realComp && !league) league = realComp;
      allMatches = allMatches.concat(page.matches);
    } catch (e) {
      warnings.push('Не удалось загрузить календарь следующего сезона: ' + e.message);
    }
  }

  // дедупликация
  const map = new Map();
  for (const m of allMatches) {
    const key = m.timestamp + '|' + m.opponent.id + '|' + m.competition;
    if (!map.has(key)) map.set(key, m);
  }
  let matches = [...map.values()].sort((a, b) => a.timestamp - b.timestamp);

  // Независимые запросы (травмы) запускаем параллельно с календарями.
  const jobs = [];
  let injuries = [];
  const injuriesJob = league
    ? getInjuries(league.slug, league.code, id).then(
        (r) => {
          injuries = r;
        },
        (e) => warnings.push('Не удалось загрузить травмы: ' + e.message)
      )
    : Promise.resolve().then(() => {
        warnings.push('Не удалось определить лигу команды — травмы недоступны');
      });
  jobs.push(injuriesJob);

  const past = matches.filter((m) => !m.isFuture);
  const future = matches.filter((m) => m.isFuture).sort((a, b) => a.timestamp - b.timestamp);
  const lastMatches = past.slice(-10).reverse(); // новые сверху

  let squad = null;
  let rumors = [];
  let trophies = [];
  let table = null;

  // Быстрый режим: только календарь, статистика, травмы и место в таблице.
  // Тяжёлые блоки (состав, слухи, трофеи, таблица) — во втором, полном запросе.
  if (fast) {
    await Promise.all(jobs);
    return {
      id: String(id),
      slug,
      source: 'tm',
      seasonYear: baseYear,
      league,
      rank,
      matches,
      lastMatches,
      nextMatch: future[0] || null,
      injuries,
      squad: null,
      rumors: [],
      trophies: [],
      table: null,
      warnings,
    };
  }

  // Независимые запросы запускаем параллельно.
  jobs.push(
    getSquad({ id, slug, seasonYear: baseYear }).then(
      (r) => {
        squad = r;
      },
      (e) => warnings.push('Не удалось загрузить состав: ' + e.message)
    )
  );
  jobs.push(
    getRumors({ id, slug }).then(
      (r) => {
        rumors = r;
      },
      (e) => warnings.push('Не удалось загрузить трансферные слухи: ' + e.message)
    )
  );
  jobs.push(
    getTrophies({ id, slug }).then(
      (r) => {
        trophies = r;
      },
      (e) => warnings.push('Не удалось загрузить трофеи: ' + e.message)
    )
  );
  if (league) {
    jobs.push(
      getLeagueTable({
        leagueSlug: league.slug,
        leagueCode: league.code,
        seasonYear: baseYear,
        leagueName: league.name,
      }).then(
        (r) => {
          table = r;
        },
        (e) => warnings.push('Не удалось загрузить турнирную таблицу: ' + e.message)
      )
    );
  }
  await Promise.all(jobs);

  return {
    id: String(id),
    slug,
    source: 'tm',
    seasonYear: baseYear,
    league,
    rank,
    matches,
    lastMatches,
    nextMatch: future[0] || null,
    injuries,
    squad,
    rumors,
    trophies,
    table,
    warnings,
  };
}

function parseSquadPage(text, seasonYear) {
  const players = [];
  const chunks = text.split(/<tr class="(?:odd|even)"[^>]*>/i).slice(1);
  for (const chunk of chunks) {
    if (!chunk.includes('/profil/spieler/')) continue;
    const nameM = chunk.match(/<td class="hauptlink">\s*<a[^>]*>([\s\S]*?)<\/a>/);
    const idM = chunk.match(/href="\/[^"]*\/profil\/spieler\/(\d+)"/);
    if (!nameM || !idM) continue;
    const name = stripTags(nameM[1]);
    if (!name) continue;
    const posM = chunk.match(/<\/a>\s*<\/td>\s*<\/tr>\s*<tr>\s*<td>\s*([^<]+?)\s*<\/td>/);
    const ageM = chunk.match(/(\d{2})\/(\d{2})\/(\d{4})\s*\((\d+)\)/);
    const flagM = chunk.match(/flagge\/[^"]*"[^>]*title="([^"]+)"/);
    const heightM = chunk.match(/<td class="zentriert">\s*(\d,\d+m)\s*<\/td>/);
    const footM = chunk.match(/<td class="zentriert">\s*(right|left|both)\s*<\/td>/i);
    const dateCells = [...chunk.matchAll(/<td class="zentriert">\s*(\d{2}\/\d{2}\/\d{4})\s*<\/td>/g)].map((m) => m[1]);
    const joined = dateCells[0] || '';
    const contract = dateCells[1] || '';
    const fromM = chunk.match(/title="([^"]+)"\s+href="\/[^"]*\/startseite\/verein\/\d+/);
    const valM = chunk.match(/<td class="rechts hauptlink">[\s\S]*?<a[^>]*>\s*(€[^<]+?)\s*<\/a>/);
    const valueText = valM ? decodeEntities(valM[1]).trim() : '';
    const numberM = chunk.match(/class="rn_nummer">(\d+)</);
    let isNew = false;
    if (joined) {
      const parts = joined.split('/').map(Number);
      isNew = Date.UTC(parts[2], parts[1] - 1, parts[0]) >= Date.UTC(seasonYear, 6, 1);
    }
    players.push({
      id: idM[1],
      number: numberM ? numberM[1] : '',
      name,
      position: posM ? decodeEntities(posM[1]).trim() : '',
      birthDate: ageM ? ageM[1] + '/' + ageM[2] + '/' + ageM[3] : '',
      age: ageM ? Number(ageM[4]) : null,
      nationality: flagM ? decodeEntities(flagM[1]) : '',
      height: heightM ? heightM[1] : '',
      foot: footM ? footM[1] : '',
      joined,
      contract,
      signedFrom: fromM ? decodeEntities(fromM[1]).split(':')[0].trim() : '',
      marketValueText: valueText,
      marketValueM: parseMarketValue(valueText),
      isNew,
    });
  }
  let totalValueText = '';
  let totalValueM = 0;
  const idx = text.indexOf('data-header__market-value-wrapper');
  if (idx >= 0) {
    const seg = stripTags(text.slice(idx, idx + 500));
    const m = seg.match(/€\s*[\d.,]+\s*[BMK]?/i);
    if (m) {
      totalValueText = m[0].replace(/\s+/g, ' ').trim();
      totalValueM = parseMarketValue(totalValueText);
    }
  }
  if (!totalValueM) totalValueM = players.reduce((a, p) => a + (p.marketValueM || 0), 0);
  return { totalValueText, totalValueM, count: players.length, players };
}

async function getSquad({ id, slug, seasonYear }) {
  const url = BASE + '/' + slug + '/kader/verein/' + id + '/saison_id/' + seasonYear + '/plus/1';
  const res = await fetchText(url, { maxAgeMs: 30 * 60 * 1000 });
  return parseSquadPage(res.text, seasonYear);
}

function parseRumorsPage(text) {
  const out = [];
  const chunks = text.split(/<tr class="(?:odd|even)"[^>]*>/i).slice(1);
  for (const chunk of chunks) {
    if (!chunk.includes('/profil/spieler/')) continue;
    const playerM = chunk.match(/title="([^"]+)"\s+href="\/[^"]*\/profil\/spieler\/(\d+)/);
    if (!playerM) continue;
    const posM = chunk.match(/<\/a>\s*<\/td>\s*<\/tr>\s*<tr>\s*<td>\s*([^<]+?)\s*<\/td>/);
    const flagM = chunk.match(/flagge\/[^"]*"[^>]*title="([^"]+)"/);
    const ageM = chunk.match(/<td class="zentriert">\s*(\d{1,2})\s*<\/td>/);
    const clubM = chunk.match(/title="([^"]+)"\s+href="\/[^"]*\/geruechte\/verein\/(\d+)/);
    const valM = chunk.match(/<td class="rechts hauptlink">\s*<a[^>]*>\s*(€[^<]+?)\s*<\/a>/);
    const dateM = chunk.match(/>(\d{2}\/\d{2}\/\d{4})</);
    const assMatches = [...chunk.matchAll(/<td class="rechts hauptlink">([\s\S]*?)<\/td>/g)];
    const assessment = assMatches.length ? stripTags(assMatches[assMatches.length - 1][1]) : '';
    const valueText = valM ? decodeEntities(valM[1]).trim() : '';
    out.push({
      playerId: playerM[2],
      name: decodeEntities(playerM[1]),
      position: posM ? decodeEntities(posM[1]).trim() : '',
      nationality: flagM ? decodeEntities(flagM[1]) : '',
      age: ageM ? Number(ageM[1]) : null,
      club: clubM ? decodeEntities(clubM[1]) : '',
      clubId: clubM ? clubM[2] : null,
      marketValueText: valueText,
      marketValueM: parseMarketValue(valueText),
      date: dateM ? dateM[1] : '',
      assessment,
    });
  }
  return out.slice(0, 12);
}

async function getRumors({ id, slug }) {
  const url = BASE + '/' + slug + '/geruechte/verein/' + id;
  const res = await fetchText(url, { maxAgeMs: 15 * 60 * 1000 });
  return parseRumorsPage(res.text);
}

function seasonStartYear(season) {
  const parts = String(season || '').split('/');
  let y = Number(parts[0]);
  if (!Number.isFinite(y)) return 0;
  if (parts[0].length === 2) {
    const pivot = (new Date().getFullYear() % 100) + 1;
    y = y > pivot ? 1900 + y : 2000 + y;
  }
  return y;
}

function parseTrophiesPage(text) {
  const counts = new Map();
  const rows = [...text.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
  for (const row of rows) {
    if (!row.includes('<td')) continue;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
      .map((m) => stripTags(m[1]))
      .filter(Boolean);
    if (cells.length < 2) continue;
    const season = cells[0];
    const title = cells[cells.length - 1];
    if (!/^\d{2}\/\d{2}$/.test(season) && !/^\d{4}(?:\/\d{2})?$/.test(season)) continue;
    if (!/winner|champion/i.test(title)) continue;
    if (/runner[- ]?up|participant|2nd|relegat|promot|qualif/i.test(title)) continue;
    const clean = title.replace(/\s+/g, ' ').trim();
    const prev = counts.get(clean) || { title: clean, count: 0, latest: season };
    prev.count++;
    if (seasonStartYear(season) > seasonStartYear(prev.latest)) prev.latest = season;
    counts.set(clean, prev);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

async function getTrophies({ id, slug }) {
  const url = BASE + '/' + slug + '/erfolge/verein/' + id;
  const res = await fetchText(url, { maxAgeMs: 6 * 60 * 60 * 1000 });
  return parseTrophiesPage(res.text);
}

function parseLeagueTablePage(text, leagueName) {
  const tables = [...text.matchAll(/<table[^>]*class="[^"]*items[^"]*"[^>]*>[\s\S]*?<\/table>/gi)].map((m) => m[0]);
  const tbl = tables.find((t) => t.includes('/spielplan/verein/')) || tables[0];
  if (!tbl) return { leagueName, rows: [] };
  const rows = [...tbl.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).filter((r) => r.includes('/spielplan/verein/'));
  const out = [];
  for (const row of rows) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
      .map((m) => stripTags(m[1]))
      .filter(Boolean);
    const idM = row.match(/\/spielplan\/verein\/(\d+)\/saison_id\//);
    if (!idM || cells.length < 9) continue;
    const rank = parseInt(cells[0], 10);
    const points = parseInt(cells[cells.length - 1], 10);
    if (!Number.isFinite(rank) || !Number.isFinite(points)) continue;
    out.push({
      rank,
      team: cells[1],
      teamId: idM[1],
      played: parseInt(cells[2], 10),
      wins: parseInt(cells[3], 10),
      draws: parseInt(cells[4], 10),
      losses: parseInt(cells[5], 10),
      goals: cells[6],
      diff: cells[7],
      points,
    });
  }
  return { leagueName, rows: out };
}

async function getLeagueTable({ leagueSlug, leagueCode, seasonYear, leagueName }) {
  const url = BASE + '/' + leagueSlug + '/tabelle/wettbewerb/' + leagueCode + '/saison_id/' + seasonYear;
  const res = await fetchText(url, { maxAgeMs: 10 * 60 * 1000 });
  return parseLeagueTablePage(res.text, leagueName);
}

function parseCoachPage(text) {
  const link = text.match(/href="\/([^"]*)\/profil\/trainer\/(\d+)"[^>]*>([^<]+)</);
  if (!link) return null;
  const tid = link[2];
  const name = stripTags(link[3]);
  if (!tid || !name) return null;
  const imgRe = new RegExp(
    'https://img\\.a\\.transfermarkt\\.technology/portrait/(?:small|medium|profil|big)/' + tid + '-[^"\'?]+\\.jpg'
  );
  const img = text.match(imgRe);
  let photo = img
    ? img[0]
        .replace('/portrait/small/', '/portrait/big/')
        .replace('/portrait/medium/', '/portrait/big/')
        .replace('/portrait/profil/', '/portrait/big/')
    : null;
  return { id: tid, name, photo, source: 'Transfermarkt' };
}

/**
 * Ищет главного тренера команды на странице персонала Transfermarkt.
 */
async function getTeamCoach({ id, slug } = {}) {
  if (!id || !slug) return null;
  try {
    const res = await fetchText(BASE + '/' + slug + '/mitarbeiter/verein/' + id, {
      maxAgeMs: 6 * 60 * 60 * 1000,
      timeoutMs: 8000,
      retries: 2,
    });
    return parseCoachPage(res.text);
  } catch {
    return null;
  }
}


// Список ближайших матчей с расписанием: лиги Transfermarkt -> строки begegnungZeile.
const FIXTURE_LEAGUES = [
  { slug: 'premier-league', code: 'GB1', name: 'Premier League' },
  { slug: 'laliga', code: 'ES1', name: 'LaLiga' },
  { slug: 'bundesliga', code: 'L1', name: 'Bundesliga' },
  { slug: 'serie-a', code: 'IT1', name: 'Serie A' },
  { slug: 'ligue-1', code: 'FR1', name: 'Ligue 1' },
  { slug: 'uefa-champions-league', code: 'CL', name: 'Champions League' },
];


function parseFixtureTime(dateStr, timeStr) {
  const dm = String(dateStr || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!dm) return null;
  let hh = 0, mm = 0;
  if (timeStr) {
    const tm2 = String(timeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (tm2) {
      hh = Number(tm2[1]); mm = Number(tm2[2]);
      const ap = (tm2[3] || '').toUpperCase();
      if (ap === 'PM' && hh < 12) hh += 12;
      if (ap === 'AM' && hh === 12) hh = 0;
    }
  }
  const dmMs = Date.UTC(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1]), hh, mm);
  return { utcMs: dmMs, hasTime: Boolean(timeStr) };
}

function moscowParts(utcMs) {
  const d = new Date(utcMs + 3 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(),
    time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()),
  };
}

function parseLeagueFixtures(text, competition) {
  const out = [];
  const rows = [...text.matchAll(/<tr[^>]*class="[^"]*begegnungZeile[^"]*"[\s\S]*?<\/tr>/g)].map((m) => m[0]);
  let date = null;
  for (const row of rows) {
    const dm = row.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (dm) date = dm[1] + '/' + dm[2] + '/' + dm[3];
    if (!date) continue;
    const links = [...row.matchAll(/href="\/([^"\/]+)\/spielplan\/verein\/(\d+)[^"]*"[^>]*>([^<]+)</g)].map((x) => ({
      slug: x[1],
      id: x[2],
      name: stripTags(x[3]).trim(),
    }));
    if (links.length < 2) continue;
    const timeM = row.match(/<span class="matchresult[^"]*">([^<]+)<\/span>/);
    const timeVal = timeM ? timeM[1].trim() : null;
    const isScore = Boolean(timeVal && /^\d+\s*:\s*\d+$/.test(timeVal));
    const badgeLinks = [...row.matchAll(/<img[^>]+src="([^"]+)"[^>]+title="([^"]*)"/g)].map((x) => ({ src: x[1], title: x[2] }));
    const homeBadge = badgeLinks.find((b) => b.title === links[0].name) || badgeLinks[0] || null;
    const awayBadge = badgeLinks.find((b) => b.title === links[1].name) || badgeLinks[1] || null;
    const timeStr = isScore ? null : timeVal;
    const pt = parseFixtureTime(date, timeStr);
    const ms = pt ? moscowParts(pt.utcMs) : null;
    let homeScore = null, awayScore = null;
    if (isScore) {
      const sm = timeVal.match(/^(\d+)\s*:\s*(\d+)$/);
      if (sm) { homeScore = Number(sm[1]); awayScore = Number(sm[2]); }
    }
    out.push({
      date: ms ? ms.date : date,
      time: pt && pt.hasTime && ms ? ms.time : null,
      originalDate: date,
      originalTime: timeVal,
      played: isScore,
      homeScore,
      awayScore,
      competition,
      home: { id: links[0].id, slug: links[0].slug || '', name: links[0].name, badge: homeBadge ? homeBadge.src : null },
      away: { id: links[1].id, slug: links[1].slug || '', name: links[1].name, badge: awayBadge ? awayBadge.src : null },
    });
  }
  return out;
}

function tsFromDDMMYYYY(s) {
  const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return null;
  return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
}

function parseScorersPage(text, leagueName) {
  // Строки игроков содержат вложенную таблицу inline-table, поэтому режем по <tr class="odd|even">.
  const parts = text.split(/<tr[^>]*class="[^"]*(?:odd|even)[^"]*"[^>]*>/i);
  const out = [];
  for (let k = 1; k < parts.length; k++) {
    const row = parts[k].split(/<tr[^>]*class="[^"]*(?:odd|even)[^"]*"[^>]*>/i)[0];
    const playerM = row.match(/<a[^>]*title="([^"]+)"[^>]*href="\/([^"]+)\/profil\/spieler\/(\d+)"[^>]*>([^<]+)<\/a>/);
    if (!playerM) continue;
    const name = stripTags(playerM[4]);
    const slug = playerM[2];
    const id = playerM[3];
    const posM = row.match(/<td>([A-Z][A-Za-z\s\-]+)<\/td>/);
    const position = posM ? stripTags(posM[1]) : '';
    const clubM = row.match(/<a[^>]*title="([^"]+)"[^>]*href="[^"]*startseite\/verein\/(\d+)/);
    const club = clubM ? { id: clubM[2], name: decodeEntities(clubM[1]) } : null;
    const nums = [...row.matchAll(/<td[^>]*>\s*(?:<a[^>]*>)?(\d+)(?:<\/a>)?\s*<\/td>/g)].map((m) => Number(m[1]));
    const goals = nums.length ? nums[nums.length - 1] : null;
    const apps = nums.length > 1 ? nums[nums.length - 2] : null;
    if (goals == null) continue;
    out.push({ id, slug, name, position, club, appearances: apps, goals });
  }
  out.sort((a, b) => (b.goals || 0) - (a.goals || 0));
  return { leagueName, rows: out };
}

async function getLeagueTopScorers({ leagueSlug, leagueCode, seasonYear, leagueName = '', kind = 'goals' }) {
  const part = kind === 'assists' ? 'assistliste' : 'torschuetzenliste';
  const url = BASE + '/' + leagueSlug + '/' + part + '/wettbewerb/' + leagueCode + '/saison_id/' + seasonYear;
  const res = await fetchText(url, { maxAgeMs: 30 * 60 * 1000, timeoutMs: 15000, retries: 2 });
  let text = res.text;
  // страница-заглушка (consent) — обновляем принудительно
  if (text.indexOf('inline-table') < 0) {
    try {
      const res2 = await fetchText(url, { maxAgeMs: 0, timeoutMs: 15000, retries: 2 });
      if (res2.text.indexOf('inline-table') >= 0) text = res2.text;
    } catch (e) {}
  }
  return parseScorersPage(text, leagueName);
}

async function getUpcomingFixtures({ limit = 30, includePast = false } = {}) {
  const now = new Date();
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const all = [];
  await Promise.all(
    FIXTURE_LEAGUES.map(async (lg) => {
      try {
        const url = BASE + '/' + lg.slug + '/startseite/wettbewerb/' + lg.code;
        let res = await fetchText(url, { maxAgeMs: 10 * 60 * 1000, timeoutMs: 15000, retries: 2 });
        // Иногда Transfermarkt отдаёт страницу-заглушку (согласие на cookies) — тогда обновляем принудительно.
        if (res.text.indexOf('begegnungZeile') < 0) {
          try {
            res = await fetchText(url, { maxAgeMs: 0, timeoutMs: 15000, retries: 2 });
          } catch (e) { /* оставим как есть */ }
        }
        const rows = parseLeagueFixtures(res.text, lg.name);
        for (const r of rows) {
          const ts = tsFromDDMMYYYY(r.originalDate || r.date);
          if (ts == null) continue;
          const isPast = ts < todayUTC;
          if (isPast && (!includePast || ts < todayUTC - 7 * 86400000)) continue;
          all.push({ ...r, timestamp: ts });
        }
      } catch (e) {
        /* лига не загрузилась — пропускаем */
      }
    })
  );
  all.sort((a, b) => (a.timestamp - b.timestamp) || 0);
  return all.slice(0, limit);
}


// Найти результат матча команды по дате и сопернику (для «Аналитики ставок»).
async function getMatchResult({ id, slug, opponentId, opponentName, date }) {
  if (!id || !slug) return null;
  const now = new Date();
  const baseYear = getSeasonYear(now);
  const seasons = [baseYear, baseYear - 1, baseYear + 1];
  for (const year of seasons) {
    let page;
    try {
      const text = await getSchedulePage(id, slug, year);
      page = parseSchedulePage(text, id, year, now, null);
    } catch (e) {
      continue;
    }
    const match = (page.matches || []).find((m) => {
      if (date && m.date !== date) return false;
      if (opponentId && String(m.opponent && m.opponent.id) === String(opponentId)) return true;
      if (opponentName && m.opponent && m.opponent.name && m.opponent.name.toLowerCase() === String(opponentName).toLowerCase()) return true;
      return false;
    });
    if (match && match.homeScore != null && match.awayScore != null) {
      return {
        date: match.date,
        homeScore: match.homeScore,
        awayScore: match.awayScore,
        venueForAskedTeam: match.venue,
        opponent: match.opponent,
        competition: match.competition,
      };
    }
  }
  return null;
}
module.exports = {
  getMatchResult,
  getUpcomingFixtures,
  searchTeams,
  getTeamData,
  getInjuries,
  getTeamCoach,
  getSquad,
  getRumors,
  getTrophies,
  getLeagueTable,
  getLeagueTopScorers,
  parseScorersPage,
  parseSchedulePage,
  getSeasonYear,
  parseMarketValue,
};
