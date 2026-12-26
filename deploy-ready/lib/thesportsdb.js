'use strict';
const { fetchText, stripTags } = require('./http');

const KEY = '123';
const BASE = 'https://www.thesportsdb.com/api/v1/json/' + KEY;
const SEARCH_TTL = 12 * 60 * 60 * 1000;
const TEAM_TTL = 10 * 60 * 1000;
const PHOTO_TTL = 6 * 60 * 60 * 1000;

function looksLikeYouthOrReserve(name) {
  return /(?:^|\s)(U1[5-9]|U2[0-3]|II|Juniors?|Youth|Women|Frauen|Ladies|Amateure|Academy|Reserve|B Team)(?:\s|$)/i.test(
    name || ''
  );
}

async function fetchJson(url, maxAgeMs) {
  const res = await fetchText(url, { maxAgeMs, headers: { Accept: 'application/json' } });
  return JSON.parse(res.text);
}

async function searchTeams(query) {
  const url = BASE + '/searchteams.php?t=' + encodeURIComponent(query);
  const data = await fetchJson(url, SEARCH_TTL);
  const teams = Array.isArray(data.teams) ? data.teams : [];
  const out = [];
  const seen = new Set();
  for (const t of teams) {
    if (!t || !t.idTeam || !t.strTeam) continue;
    if (t.strSport && t.strSport !== 'Soccer' && t.strSport !== 'Football') continue;
    if (looksLikeYouthOrReserve(t.strTeam)) continue;
    if (seen.has(t.idTeam)) continue;
    seen.add(t.idTeam);
    out.push({
      id: t.idTeam,
      name: stripTags(t.strTeam),
      slug: null,
      source: 'tsdb',
      badge: t.strBadge || null,
      league: t.strLeague || null,
    });
    if (out.length >= 12) break;
  }
  return out;
}

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, ' ')
    .replace(/\b(fc|cf|sc|ac|afc|fk|sk|bk|if|club|football|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toMatch(ev, teamId, teamName, now) {
  if (!ev || !ev.strTimestamp) return null;
  const ts = Date.parse(ev.strTimestamp.endsWith('Z') ? ev.strTimestamp : ev.strTimestamp + 'Z');
  if (!Number.isFinite(ts)) return null;
  const home = ev.strHomeTeam || '';
  const away = ev.strAwayTeam || '';
  let venue;
  if (String(ev.idHomeTeam) === String(teamId)) venue = 'H';
  else if (String(ev.idAwayTeam) === String(teamId)) venue = 'A';
  else {
    const n = normalizeName(teamName);
    if (normalizeName(home) === n) venue = 'H';
    else if (normalizeName(away) === n) venue = 'A';
    else venue = 'H';
  }
  const opponent = venue === 'H' ? away : home;
  const hs = ev.intHomeScore === '' || ev.intHomeScore == null ? null : Number(ev.intHomeScore);
  const as = ev.intAwayScore === '' || ev.intAwayScore == null ? null : Number(ev.intAwayScore);
  const hasScore = Number.isFinite(hs) && Number.isFinite(as) && ev.strStatus !== 'Not Started';
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const tsDay = Math.floor(ts / 86400000) * 86400000;
  const isFuture = !hasScore || tsDay > todayUTC;
  let teamGoals = null;
  let oppGoals = null;
  let result = null;
  if (hasScore) {
    teamGoals = venue === 'H' ? hs : as;
    oppGoals = venue === 'H' ? as : hs;
    result = teamGoals > oppGoals ? 'W' : teamGoals === oppGoals ? 'D' : 'L';
  }
  const d = new Date(ts);
  const date =
    d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  return {
    id: ev.idEvent,
    date,
    timestamp: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    season: ev.strSeason || null,
    competition: ev.strLeague || '—',
    venue,
    opponent: { id: (venue === 'H' ? ev.idAwayTeam : ev.idHomeTeam) || null, name: opponent },
    homeScore: hasScore ? hs : null,
    awayScore: hasScore ? as : null,
    teamGoals,
    oppGoals,
    result,
    isFuture,
  };
}

async function getTeamData({ id, name }) {
  const now = new Date();
  const warnings = ['Резервный источник TheSportsDB: травмы недоступны, часть матчей может отсутствовать'];
  const matches = [];
  const seen = new Set();

  async function addEvents(url) {
    try {
      const data = await fetchJson(url, TEAM_TTL);
      const arr = data.results || data.events || [];
      for (const ev of arr) {
        if (!ev || !ev.idEvent || seen.has(ev.idEvent)) continue;
        const m = toMatch(ev, id, name, now);
        if (!m) continue;
        seen.add(ev.idEvent);
        matches.push(m);
      }
    } catch (e) {
      warnings.push('TheSportsDB: ' + e.message);
    }
  }

  await addEvents(BASE + '/eventslast.php?id=' + encodeURIComponent(id));
  await addEvents(BASE + '/eventsnext.php?id=' + encodeURIComponent(id));

  // Если прошлых матчей мало — пробуем взять сезон лиги
  let pastCount = matches.filter((m) => !m.isFuture).length;
  if (pastCount < 10) {
    try {
      const leagueId = await getLeagueId(id);
      if (leagueId) {
        const year = now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1;
        const seasons = [year + '-' + (year + 1), year - 1 + '-' + year];
        for (const s of seasons) {
          if (matches.filter((m) => !m.isFuture).length >= 10) break;
          await addEvents(BASE + '/eventsseason.php?id=' + encodeURIComponent(leagueId) + '&s=' + s);
        }
      }
    } catch {
      /* необязательно */
    }
  }

  matches.sort((a, b) => a.timestamp - b.timestamp);
  const past = matches.filter((m) => !m.isFuture).slice(-10).reverse();
  const future = matches.filter((m) => m.isFuture).sort((a, b) => a.timestamp - b.timestamp);

  return {
    id: String(id),
    slug: null,
    source: 'tsdb',
    seasonYear: null,
    league: null,
    rank: null,
    matches,
    lastMatches: past,
    nextMatch: future[0] || null,
    injuries: [],
    warnings,
    name,
  };
}

async function getLeagueId(teamId) {
  try {
    const data = await fetchJson(BASE + '/lookupteam.php?id=' + encodeURIComponent(teamId), TEAM_TTL);
    const team = Array.isArray(data.teams) ? data.teams[0] : null;
    return team && team.idLeague ? team.idLeague : null;
  } catch {
    return null;
  }
}

async function getTeamPhoto({ id = null, name = '' } = {}) {
  let tsdbId = id ? String(id) : null;
  let teamData = null;
  if (!tsdbId) {
    const simplified = String(name)
      .replace(/\b(FC|CF|SC|AC|AFC|FK|SK|BK|IF|Club)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const queries = [];
    if (name) queries.push(name);
    if (simplified && !queries.some((q) => q.toLowerCase() === simplified.toLowerCase())) queries.push(simplified);
    for (const q of queries) {
      try {
        const data = await fetchJson(BASE + '/searchteams.php?t=' + encodeURIComponent(q), PHOTO_TTL);
        const teams = Array.isArray(data.teams) ? data.teams : [];
        const n = normalizeName(q);
        const match =
          teams.find((t) => normalizeName(t.strTeam) === n) ||
          teams.find((t) => {
            const tn = normalizeName(t.strTeam);
            return tn && n && (tn.indexOf(n) >= 0 || n.indexOf(tn) >= 0);
          });
        if (match && match.idTeam) {
          tsdbId = String(match.idTeam);
          teamData = match;
          break;
        }
      } catch {
        /* пробуем следующий вариант */
      }
    }
  }
  if (!tsdbId) return null;

  // 1) реальное фото команды (фан-арт с матчей/тренировок) — приоритетнее
  if (!teamData) {
    try {
      const ld = await fetchJson(BASE + '/lookupteam.php?id=' + encodeURIComponent(tsdbId), PHOTO_TTL);
      teamData = Array.isArray(ld.teams) ? ld.teams[0] : null;
    } catch {
      /* игнорируем */
    }
  }
  if (teamData) {
    const fanart = [
      teamData.strFanart1,
      teamData.strFanart2,
      teamData.strFanart3,
      teamData.strFanart4,
      teamData.strBanner,
    ].filter(Boolean);
    if (fanart.length) {
      return { photo: fanart[0], photos: fanart, type: 'fanart', event: null, date: null, source: 'TheSportsDB' };
    }
  }

  // 2) фото/постер последнего матча (иногда это общий баннер лиги)
  try {
    const evData = await fetchJson(BASE + '/eventslast.php?id=' + encodeURIComponent(tsdbId), PHOTO_TTL);
    const evs = Array.isArray(evData.results) ? evData.results : [];
    for (const ev of evs) {
      const p = ev.strThumb || ev.strPoster || ev.strBanner;
      if (p) {
        return { photo: p, type: 'event', event: ev.strEvent || null, date: ev.dateEvent || null, source: 'TheSportsDB' };
      }
    }
  } catch {
    /* игнорируем */
  }
  return null;
}

module.exports = { searchTeams, getTeamData, getTeamPhoto, normalizeName };
