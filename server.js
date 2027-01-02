'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { URL } = require('node:url');

const tm = require('./lib/transfermarkt');
const tsdb = require('./lib/thesportsdb');
const photos = require('./lib/photos');
const bets = require('./lib/bets');
const {
  computeTeamStats,
  computePrediction,
  buildComparison,
  sameTeam,
  round,
} = require('./lib/analysis');

const UA_IMG =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function proxyImage(res, urlStr) {
  if (!/^https?:\/\//i.test(String(urlStr || ''))) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Некорректный адрес');
    return;
  }
  const r = await fetch(urlStr, {
    redirect: 'follow',
    headers: { 'User-Agent': UA_IMG, Accept: 'image/*,*/*;q=0.8' },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ошибка загрузки изображения ' + r.status);
    return;
  }
  const ct = (r.headers.get('content-type') || 'image/jpeg').toLowerCase();
  if (ct.indexOf('image/') !== 0) {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Это не изображение');
    return;
  }
  const buf = Buffer.from(await r.arrayBuffer());
  res.writeHead(200, {
    'Content-Type': ct,
    'Content-Length': buf.length,
    'Cache-Control': 'public, max-age=21600',
  });
  res.end(buf);
}

function withTimeout(promise, ms, fallback = null) {
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function serveStatic(res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  rel = decodeURIComponent(rel);
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  const ext2 = path.extname(filePath).toLowerCase();
  const isBinary = ['.jpg', '.jpeg', '.png', '.webp', '.ico', '.gif'].indexOf(ext2) >= 0;
  fs.readFile(filePath, { encoding: isBinary ? undefined : 'utf8' }, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Не найдено');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

async function search(q) {
  const query = String(q || '').trim();
  if (!query) return { source: 'tm', teams: [], warnings: [] };
  try {
    const teams = await tm.searchTeams(query);
    if (teams.length) return { source: 'tm', teams, warnings: [] };
  } catch (e) {
    // пробуем резервный источник
  }
  try {
    const teams = await tsdb.searchTeams(query);
    return {
      source: 'tsdb',
      teams,
      warnings: ['Поиск выполнен через резервный источник TheSportsDB (Transfermarkt недоступен).'],
    };
  } catch (e) {
    throw new Error('Поиск не удался: ' + e.message);
  }
}

async function loadTeam(team, fast) {
  if (team.source === 'tsdb') {
    const data = await tsdb.getTeamData({ id: team.id, name: team.name });
    data.name = team.name;
    return data;
  }
  const data = await tm.getTeamData({ id: team.id, slug: team.slug, fast: Boolean(fast) });
  data.name = team.name;
  return data;
}

function todayUTC() {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function findFixture(teamA, teamB) {
  const pairs = [
    [teamA, teamB],
    [teamB, teamA],
  ];
  const today = todayUTC();
  // 1) последний завершённый очный матч за последние 7 дней (включая сегодняшний и вчерашний):
  //    «Информация» показывает сыгранный матч со счётом, а не следующий будущий.
  for (const [me, other] of pairs) {
    const played = (me.matches || [])
      .filter((m) => m.homeScore != null && m.awayScore != null && m.timestamp < today + 86400000 && sameTeam(m.opponent, other))
      .sort((a, b) => b.timestamp - a.timestamp);
    if (played.length && today - played[0].timestamp < 7 * 86400000) {
      const f = played[0];
      const meIsHost = f.venue === 'H';
      return {
        fixture: f,
        me,
        other,
        meIsHost,
        hostIsA: me === teamA ? meIsHost : !meIsHost,
        played: true,
      };
    }
  }
  // 2) ближайший матч сегодня или в будущем
  for (const [me, other] of pairs) {
    const fixtures = (me.matches || [])
      .filter((m) => m.timestamp >= today && sameTeam(m.opponent, other))
      .sort((a, b) => a.timestamp - b.timestamp);
    if (fixtures.length) {
      const f = fixtures[0];
      const meIsHost = f.venue === 'H';
      return {
        fixture: f,
        me,
        other,
        meIsHost,
        hostIsA: me === teamA ? meIsHost : !meIsHost,
        played: f.homeScore != null && f.awayScore != null,
      };
    }
  }
  return null;
}

function computeH2H(teamA, teamB) {
  const seen = new Set();
  let aWins = 0;
  let draws = 0;
  let bWins = 0;
  const list = [];
  const push = (m, resultA) => {
    const key = m.timestamp + '|' + m.homeScore + '-' + m.awayScore + '|' + (m.competition || '');
    if (seen.has(key)) return;
    seen.add(key);
    if (resultA === 'W') aWins++;
    else if (resultA === 'D') draws++;
    else if (resultA === 'L') bWins++;
    list.push({
      date: m.date,
      competition: m.competition,
      venueForA: m.venue,
      opponent: m.opponent,
      teamGoals: m.teamGoals,
      oppGoals: m.oppGoals,
      resultA,
      score: m.homeScore + ':' + m.awayScore,
    });
  };
  for (const m of teamA.lastMatches || []) {
    if (sameTeam(m.opponent, teamB)) push(m, m.result);
  }
  for (const m of teamB.lastMatches || []) {
    if (sameTeam(m.opponent, teamA)) push(m, m.result === 'W' ? 'L' : m.result === 'L' ? 'W' : 'D');
  }
  list.sort((x, y) => (x.date < y.date ? 1 : -1));
  return { played: list.length, aWins, draws, bWins, matches: list };
}

async function analyze(params) {
  const parseTeam = (prefix) => {
    const id = params.get(prefix + 'Id');
    const name = params.get(prefix + 'Name') || '';
    const slug = params.get(prefix + 'Slug') || '';
    const source = params.get(prefix + 'Source') || 'tm';
    if (!id) throw new Error('Не указана команда (' + prefix + ')');
    if (source === 'tm' && !slug) throw new Error('Не указан идентификатор команды');
    const badge =
      params.get(prefix + 'Badge') ||
      (source === 'tm' ? 'https://img.a.transfermarkt.technology/wappen/medium/' + id + '.png' : null);
    return { id, name, slug, source, badge };
  };
  const teamAReq = parseTeam('home');
  const teamBReq = parseTeam('away');
  if (teamAReq.id === teamBReq.id && teamAReq.source === teamBReq.source) {
    throw new Error('Выберите две разные команды');
  }

  const fast = params.get('fast') === '1';
  const [teamA, teamB] = await Promise.all([loadTeam(teamAReq, fast), loadTeam(teamBReq, fast)]);
  teamA.slug = teamA.slug || teamAReq.slug || '';
  teamB.slug = teamB.slug || teamBReq.slug || '';
  if (!teamA.name) teamA.name = teamAReq.name || 'Команда 1';
  if (!teamB.name) teamB.name = teamBReq.name || 'Команда 2';
  teamA.badge = teamAReq.badge || teamA.badge || null;
  teamB.badge = teamBReq.badge || teamB.badge || null;

  const warnings = [];
  teamA.warnings.forEach((w) => warnings.push(teamA.name + ': ' + w));
  teamB.warnings.forEach((w) => warnings.push(teamB.name + ': ' + w));

  const fixtureInfo = findFixture(teamA, teamB);
  const referenceTs = fixtureInfo ? fixtureInfo.fixture.timestamp : todayUTC();
  const hostIsA = fixtureInfo ? fixtureInfo.hostIsA : true;

  const computeRest = (team) => {
    // берём ближайший матч команды строго перед целевым матчем (прошлый или запланированный)
    const prior = (team.matches || [])
      .filter((m) => m.timestamp < referenceTs)
      .sort((a, b) => b.timestamp - a.timestamp);
    if (!prior.length) return null;
    return Math.max(0, Math.round((referenceTs - prior[0].timestamp) / 86400000));
  };

  teamA.restDays = computeRest(teamA);
  teamB.restDays = computeRest(teamB);
  teamA.stats = computeTeamStats(teamA.lastMatches, teamA.name);
  teamB.stats = computeTeamStats(teamB.lastMatches, teamB.name);

  if (!fixtureInfo) {
    warnings.push('Очный матч не найден в календаре команд. Прогноз рассчитан в предположении, что ' + teamA.name + ' играет дома.');
  }
  if (teamA.stats.played < 5 || teamB.stats.played < 5) {
    warnings.push('У одной из команд менее 5 сыгранных матчей в выборке — прогноз менее надёжен.');
  }

  const homeTeam = hostIsA ? teamA : teamB;
  const awayTeam = hostIsA ? teamB : teamA;

  const prediction = computePrediction({
    statsHome: homeTeam.stats,
    statsAway: awayTeam.stats,
    injuriesHome: homeTeam.injuries,
    injuriesAway: awayTeam.injuries,
    homeName: homeTeam.name,
    awayName: awayTeam.name,
    injuriesKnown: homeTeam.source === 'tm' && awayTeam.source === 'tm',
  });

  const comparison = buildComparison(teamA, teamB, hostIsA);
  const h2h = computeH2H(teamA, teamB);
  comparison.push({
    label: 'Очные встречи (в выборке)',
    home: h2h.played ? h2h.aWins + ' В / ' + h2h.draws + ' Н / ' + h2h.bWins + ' П' : '—',
    away: h2h.played ? h2h.bWins + ' В / ' + h2h.draws + ' Н / ' + h2h.aWins + ' П' : '—',
    better: h2h.played ? (h2h.aWins > h2h.bWins ? 'home' : h2h.bWins > h2h.aWins ? 'away' : 'equal') : null,
  });

  const matchInfo = fixtureInfo
    ? {
        found: true,
        date: fixtureInfo.fixture.date,
        timestamp: fixtureInfo.fixture.timestamp,
        competition: fixtureInfo.fixture.competition,
        homeName: hostIsA ? teamA.name : teamB.name,
        awayName: hostIsA ? teamB.name : teamA.name,
        homeId: hostIsA ? teamA.id : teamB.id,
        awayId: hostIsA ? teamB.id : teamA.id,
        homeSlug: hostIsA ? (teamA.slug || '') : (teamB.slug || ''),
        awaySlug: hostIsA ? (teamB.slug || '') : (teamA.slug || ''),
        homeBadge: hostIsA ? teamA.badge : teamB.badge,
        awayBadge: hostIsA ? teamB.badge : teamA.badge,
        played: Boolean(fixtureInfo.played),
        homeScore: fixtureInfo.fixture.homeScore,
        awayScore: fixtureInfo.fixture.awayScore,
        isToday: fixtureInfo.fixture.timestamp >= todayUTC() && fixtureInfo.fixture.timestamp < todayUTC() + 86400000,
      }
    : {
        found: false,
        date: null,
        competition: null,
        homeName: teamA.name,
        awayName: teamB.name,
        homeId: teamA.id,
        awayId: teamB.id,
        homeBadge: teamA.badge || null,
        awayBadge: teamB.badge || null,
      };

  const serializeTeam = (t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug || '',
    badge: t.badge || null,
    source: t.source,
    league: t.league,
    rank: t.rank,
    restDays: t.restDays,
    stats: t.stats,
    injuries: t.injuries,
    squad: t.squad || null,
    rumors: t.rumors || [],
    trophies: t.trophies || [],
    table: t.table || null,
    lastMatches: t.lastMatches.map((m) => ({
      date: m.date,
      competition: m.competition,
      venue: m.venue,
      opponent: m.opponent,
      teamGoals: m.teamGoals,
      oppGoals: m.oppGoals,
      result: m.result,
    })),
    nextMatches: (t.matches || [])
      .filter((m) => m.isFuture)
      .sort((a, b) => a.timestamp - b.timestamp)
      .slice(0, 5)
      .map((m) => ({
        date: m.date,
        competition: m.competition,
        venue: m.venue,
        opponent: m.opponent,
      })),
  });

  return {
    ok: true,
    meta: {
      generatedAt: new Date().toISOString(),
      sources: [
        ...new Set([
          teamA.source === 'tm' ? 'Transfermarkt' : 'TheSportsDB',
          teamB.source === 'tm' ? 'Transfermarkt' : 'TheSportsDB',
        ]),
      ],
      warnings,
    },
    match: matchInfo,
    teams: { a: serializeTeam(teamA), b: serializeTeam(teamB) },
    h2h,
    comparison,
    prediction,
  };
}

// ---------- Ежедневная «Аналитика ставок»: прогнозы на сегодня и завтра ----------

function moscowDateUTC(offsetDays = 0) {
  const now = new Date();
  const msk = new Date(now.getTime() + 2 * 3600 * 1000);
  return Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate() + offsetDays);
}

function moscowDateStr(offsetDays = 0) {
  const ts = moscowDateUTC(offsetDays);
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

function ddmmyyyyToISO(s) {
  const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return m[3] + '-' + m[2] + '-' + m[1];
}

// Строит прогноз для одного матча расписания (только быстрый режим).
async function predictFixture(f) {
  const homeId = f.home && f.home.id;
  const awayId = f.away && f.away.id;
  if (!homeId || !awayId) return null;
  const homeSlug = f.home.slug || (await resolveTeamSlug(homeId)) || '';
  const awaySlug = f.away.slug || (await resolveTeamSlug(awayId)) || '';
  const params = new URLSearchParams();
  params.set('homeId', homeId);
  params.set('homeName', f.home.name || '');
  params.set('homeSlug', homeSlug);
  params.set('homeSource', 'tm');
  params.set('awayId', awayId);
  params.set('awayName', f.away.name || '');
  params.set('awaySlug', awaySlug);
  params.set('awaySource', 'tm');
  params.set('fast', '1');
  const res = await analyze(params);
  const a = (res.teams && res.teams.a && res.teams.a.stats) || {};
  const b = (res.teams && res.teams.b && res.teams.b.stats) || {};
  const minPlayed = Math.min(a.played || 0, b.played || 0);
  if (minPlayed < 3) return null;
  const p = res.prediction || {};
  const dateISO = ddmmyyyyToISO(f.originalDate || f.date);
  if (!dateISO) return null;
  return {
    key: String(homeId) + '|' + String(awayId) + '|' + dateISO,
    date: dateISO,
    time: f.time || null,
    competition: f.competition || '',
    home: { id: String(homeId), slug: homeSlug, name: f.home.name || '' },
    away: { id: String(awayId), slug: awaySlug, name: f.away.name || '' },
    pred: {
      homeWin: p.outcomes && p.outcomes.homeWin ? p.outcomes.homeWin.percent : null,
      draw: p.outcomes && p.outcomes.draw ? p.outcomes.draw.percent : null,
      awayWin: p.outcomes && p.outcomes.awayWin ? p.outcomes.awayWin.percent : null,
      over25: p.totals && p.totals.over25 ? p.totals.over25.percent : null,
      btts: p.bothToScore && p.bothToScore.yes ? p.bothToScore.yes.percent : null,
      topScore: p.topScores && p.topScores[0] ? p.topScores[0].score : null,
      expectedGoals: p.expectedGoals && typeof p.expectedGoals === 'object' ? { home: p.expectedGoals.home, away: p.expectedGoals.away } : null,
    },
    savedAt: new Date().toISOString(),
    auto: true,
    result: null,
  };
}

// Догружает результаты для уже прошедших прогнозов (для «Аналитики ставок»).
async function refreshResults(dateStr) {
  const day = bets.getDay(dateStr) || [];
  const todayStr = moscowDateStr(0);
  if (dateStr > todayStr) return 0;
  let updated = 0;
  for (const p of day) {
    if (p.result && p.result.found) continue;
    try {
      const r = await tm.getMatchResult({
        id: p.home.id,
        slug: p.home.slug || '',
        opponentId: p.away.id,
        opponentName: p.away.name,
        date: p.date,
      });
      if (r) {
        const homeWin = r.homeScore > r.awayScore;
        const draw = r.homeScore === r.awayScore;
        const awayWin = r.awayScore > r.homeScore;
        bets.updateResult(p.date, p.key, {
          ok: true,
          found: true,
          date: r.date,
          homeScore: r.homeScore,
          awayScore: r.awayScore,
          outcome: homeWin ? 'home' : draw ? 'draw' : 'away',
          over25: r.homeScore + r.awayScore > 2.5,
          btts: r.homeScore > 0 && r.awayScore > 0,
        });
        updated++;
      }
    } catch {
      /* пропускаем */
    }
  }
  return updated;
}

// Прогнозы на произвольную дату (когда пользователь выбирает день в календаре)
async function ensurePredictionsForDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return 0;
  const existing = bets.getDay(dateStr) || [];
  const haveKeys = new Set(existing.map((x) => x.key));
  let fixtures = [];
  try {
    fixtures = await tm.getUpcomingFixtures({ limit: 200, includePast: true });
  } catch (e) {
    return 0;
  }
  const list = fixtures.filter((f) => ddmmyyyyToISO(f.originalDate || f.date) === dateStr);
  let created = 0;
  for (const f of list.slice(0, 20)) {
    const homeId = f.home && f.home.id;
    const awayId = f.away && f.away.id;
    if (!homeId || !awayId) continue;
    const key = String(homeId) + '|' + String(awayId) + '|' + dateStr;
    if (haveKeys.has(key)) continue;
    try {
      const p = await predictFixture(f);
      if (p) { bets.addPrediction(p); created++; }
    } catch (e) { /* пропускаем */ }
  }
  await refreshResults(dateStr).catch(() => {});
  return created;
}

// Автозагрузка: прогнозы на сегодня и завтра. Запускается раз в день (и при смене даты).
let lastAutoRun = null;
let autoRunning = false;

async function dailyAutoPredict(force = false) {
  const today = moscowDateStr(0);
  const tomorrow = moscowDateStr(1);
  if (!force && lastAutoRun && lastAutoRun.today === today && lastAutoRun.day === today) return;
  if (autoRunning) return;
  autoRunning = true;
  const run = { today, day: today, hasTomorrow: false };
  try {
    let fixtures = [];
    try {
      fixtures = await tm.getUpcomingFixtures({ limit: 200, includePast: true });
    } catch {
      fixtures = [];
    }
    // Группируем по дате: сегодня + завтра; если на завтра матчей нет — берём ближайшую дату с матчами.
    const allByDate = new Map();
    for (const f of fixtures) {
      const iso = ddmmyyyyToISO(f.originalDate || f.date);
      if (!iso) continue;
      if (!allByDate.has(iso)) allByDate.set(iso, []);
      allByDate.get(iso).push(f);
    }
    let nextIso = tomorrow;
    if (!allByDate.has(tomorrow)) {
      const future = [...allByDate.keys()].filter((d) => d > today).sort();
      if (future.length) nextIso = future[0];
    }
    const byDate = new Map();
    if (allByDate.has(today)) byDate.set(today, allByDate.get(today));
    if (nextIso && nextIso !== today && allByDate.has(nextIso)) byDate.set(nextIso, allByDate.get(nextIso));
    // Прогнозы на сегодня (и результате, если уже сыграно) и на завтра
    // Ограничиваем: не более 15 матчей на дату, чтобы не перегружать Transfermarkt.
    for (const [dateStr, list] of byDate) {
      const existing = bets.getDay(dateStr) || [];
      const haveKeys = new Set(existing.map((x) => x.key));
      const ranked = list.slice(0, 15);
      for (const f of ranked) {
        const homeId = f.home && f.home.id;
        const awayId = f.away && f.away.id;
        if (!homeId || !awayId) continue;
        const key = String(homeId) + '|' + String(awayId) + '|' + dateStr;
        if (haveKeys.has(key)) continue;
        try {
          const p = await predictFixture(f);
          if (p) bets.addPrediction(p);
        } catch {
          /* пропускаем матч */
        }
      }
      await refreshResults(dateStr);
    }
    run.hasTomorrow = byDate.has(nextIso);
    run.nextDate = nextIso;
    lastAutoRun = run;
  } catch (e) {
    lastAutoRun = run;
  } finally {
    autoRunning = false;
  }
}

// Планировщик: проверяем каждую минуту, не наступил ли новый день (Калининград 00:00)
let schedulerTimer = null;
function startScheduler() {
  if (schedulerTimer) return;
  const tick = () => {
    try {
      const today = moscowDateStr(0);
      if (!lastAutoRun || lastAutoRun.today !== today) dailyAutoPredict().catch(() => {});
    } catch {}
  };
  schedulerTimer = setInterval(tick, 60 * 1000);
  try {
    if (schedulerTimer.unref) schedulerTimer.unref();
  } catch {}
  tick();
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname === '/api/search') {
      const result = await search(u.searchParams.get('q'));
      return sendJson(res, 200, { ok: true, ...result });
    }
    if (u.pathname === '/api/image') {
      return await proxyImage(res, u.searchParams.get('url'));
    }
    if (u.pathname === '/api/team-photo') {
      const source = u.searchParams.get('source') || 'tm';
      const tmId = source === 'tm' ? u.searchParams.get('id') : null;
      const slug = u.searchParams.get('slug') || '';
      const tsdbId = source === 'tsdb' ? u.searchParams.get('id') : null;
      const name = u.searchParams.get('name') || '';

      let coach = null;
      if (source === 'tm' && tmId && slug) {
        try {
          coach = await withTimeout(tm.getTeamCoach({ id: tmId, slug }), 12000, null);
        } catch {
          /* нет данных о тренере */
        }
      }

      // 1) фото главного тренера: сначала Transfermarkt, потом поиск в интернете
      if (coach && coach.photo) {
        return sendJson(res, 200, {
          ok: true,
          photo: coach.photo,
          type: 'coach',
          coachName: coach.name || null,
          source: coach.source || 'Transfermarkt',
        });
      }
      if (coach && coach.name) {
        // 1b) Википедия
        try {
          const wiki = await withTimeout(photos.getWikipediaCoachPhoto({ coachName: coach.name }), 7000, null);
          if (wiki && wiki.photo) {
            return sendJson(res, 200, {
              ok: true,
              photo: wiki.photo,
              type: 'coach',
              coachName: coach.name,
              source: wiki.source || 'Wikipedia',
            });
          }
        } catch {
          /* пробуем дальше */
        }
        // 1c) поиск по картинкам в интернете
        try {
          const webCoach = await withTimeout(photos.getCoachPhoto({ coachName: coach.name, teamName: name }), 12000, null);
          if (webCoach && webCoach.photo) {
            return sendJson(res, 200, {
              ok: true,
              photo: webCoach.photo,
              type: 'coach',
              coachName: coach.name,
              source: webCoach.source || 'Интернет',
            });
          }
        } catch {
          /* пробуем дальше */
        }
      }

      // 2) фото тренировки команды
      let photo = null;
      try {
        photo = await withTimeout(photos.getTrainingPhoto({ name }), 12000, null);
      } catch {
        /* пробуем резервный источник */
      }
      if (!photo) {
        try {
          photo = await withTimeout(tsdb.getTeamPhoto({ id: tsdbId, name }), 8000, null);
        } catch {
          /* нет фото */
        }
      }
      return sendJson(res, 200, {
        ok: true,
        ...(photo || { photo: null }),
        coachName: coach && coach.name ? coach.name : null,
      });
    }
    if (u.pathname === '/api/analysis') {
      const result = await analyze(u.searchParams);
      return sendJson(res, 200, result);
    }
    if (u.pathname === '/api/league') {
      const code = String(u.searchParams.get('code') || 'GB1').toUpperCase();
      const LEAGUES = {
        GB1: { slug: 'premier-league', name: 'Premier League' },
        ES1: { slug: 'laliga', name: 'LaLiga' },
        L1: { slug: 'bundesliga', name: 'Bundesliga' },
        IT1: { slug: 'serie-a', name: 'Serie A' },
        FR1: { slug: 'ligue-1', name: 'Ligue 1' },
        CL: { slug: 'uefa-champions-league', name: 'Champions League' },
      };
      const lg = LEAGUES[code];
      if (!lg) return sendJson(res, 400, { ok: false, error: 'Неизвестная лига' });
      const seasonYear = tm.getSeasonYear();
      try {
        const [table, scorers] = await Promise.all([
          tm.getLeagueTable({ leagueSlug: lg.slug, leagueCode: code, seasonYear, leagueName: lg.name }),
          tm.getLeagueTopScorers({ leagueSlug: lg.slug, leagueCode: code, seasonYear, leagueName: lg.name, kind: 'goals' }).catch(() => ({ leagueName: lg.name, rows: [] })),
        ]);
        return sendJson(res, 200, {
          ok: true,
          code,
          league: { name: lg.name, slug: lg.slug, seasonYear },
          table: (table && table.rows) || [],
          scorers: (scorers && scorers.rows) || [],
        });
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: 'Не удалось загрузить лигу: ' + e.message });
      }
    }
    if (u.pathname === '/api/fixtures') {
      const limit = Math.max(1, Math.min(200, Number(u.searchParams.get('limit') || 30)));
      const includePast = u.searchParams.get('includePast') === '1';
      const scope = String(u.searchParams.get('scope') || 'domestic');
      try {
        const fixtures = await tm.getUpcomingFixtures({ limit, includePast, scope });
        return sendJson(res, 200, { ok: true, scope, fixtures });
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: 'Не удалось загрузить матчи: ' + e.message });
      }
    }
    if (u.pathname === '/api/bets') {
      const dateParam = u.searchParams.get('date') || '';
      const auto = u.searchParams.get('auto') !== '0';
      try {
        // при первом обращении/новом дне — догружаем прогнозы на сегодня+завтра
        if (auto) await dailyAutoPredict().catch(() => {});
        const dates = bets.listDates();
        if (dateParam) {
          // сгенерировать прогнозы на выбранную дату, если их ещё нет
          await ensurePredictionsForDate(dateParam).catch(() => {});
          // догружаем результаты для запрошенного дня (если он уже прошёл)
          await refreshResults(dateParam).catch(() => {});
          return sendJson(res, 200, {
            ok: true,
            date: dateParam,
            dates,
            predictions: bets.getDay(dateParam),
          });
        }
        return sendJson(res, 200, {
          ok: true,
          dates,
          predictions: bets.allPredictions(),
        });
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: e.message });
      }
    }
    if (u.pathname === '/api/result') {
      const id = u.searchParams.get('id');
      const slug = u.searchParams.get('slug') || '';
      const opponentId = u.searchParams.get('opponentId') || '';
      const opponentName = u.searchParams.get('opponentName') || '';
      const date = u.searchParams.get('date') || '';
      if (!id || !slug) return sendJson(res, 400, { ok: false, error: 'Не указана команда' });
      try {
        const result = await tm.getMatchResult({ id, slug, opponentId, opponentName, date });
        if (!result) return sendJson(res, 200, { ok: true, found: false });
        const homeWin = result.homeScore > result.awayScore;
        const draw = result.homeScore === result.awayScore;
        const awayWin = result.awayScore > result.homeScore;
        return sendJson(res, 200, {
          ok: true,
          found: true,
          date: result.date,
          homeScore: result.homeScore,
          awayScore: result.awayScore,
          outcome: homeWin ? 'home' : draw ? 'draw' : 'away',
          over25: result.homeScore + result.awayScore > 2.5,
          btts: result.homeScore > 0 && result.awayScore > 0,
        });
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: e.message });
      }
    }

const slugCache = new Map();
async function resolveTeamSlug(id) {
  if (!id) return null;
  if (slugCache.has(id)) return slugCache.get(id);
  try {
    const r = await fetch('https://www.transfermarkt.com/x/startseite/verein/' + encodeURIComponent(id), {
      redirect: 'follow',
      headers: { 'User-Agent': UA_IMG, 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(12000),
    });
    const m = String(r.url || '').match(/transfermarkt\.com\/([^/]+)\/startseite\/verein\//);
    const slug = m ? m[1] : null;
    if (slug) slugCache.set(id, slug);
    return slug;
  } catch (e) {
    return null;
  }
}
    if (u.pathname === '/api/predict') {
      const homeId = u.searchParams.get('homeId');
      const awayId = u.searchParams.get('awayId');
      const homeName = u.searchParams.get('homeName') || '';
      const awayName = u.searchParams.get('awayName') || '';
      const date = u.searchParams.get('date') || '';
      if (!homeId || !awayId) return sendJson(res, 400, { ok: false, error: 'Не указаны команды' });
      try {
        const [hSlug, aSlug] = await Promise.all([resolveTeamSlug(homeId), resolveTeamSlug(awayId)]);
        if (!hSlug || !aSlug) return sendJson(res, 200, { ok: false, error: 'Не удалось определить команды' });
        const params = new URLSearchParams();
        params.set('homeId', homeId); params.set('homeName', homeName); params.set('homeSlug', hSlug); params.set('homeSource', 'tm');
        params.set('awayId', awayId); params.set('awayName', awayName); params.set('awaySlug', aSlug); params.set('awaySource', 'tm');
        params.set('fast', '1');
        const result = await analyze(params);
        const minPlayed = Math.min(
          (result.teams && result.teams.a && result.teams.a.stats && result.teams.a.stats.played) || 0,
          (result.teams && result.teams.b && result.teams.b.stats && result.teams.b.stats.played) || 0
        );
        if (minPlayed < 3) return sendJson(res, 200, { ok: false, error: 'Недостаточно данных для прогноза' });
        const p = result.prediction || {};
        const found = result.match && result.match.found;
        return sendJson(res, 200, {
          ok: true,
          homeName: result.match ? result.match.homeName : homeName,
          awayName: result.match ? result.match.awayName : awayName,
          found: Boolean(found),
          date: result.match ? result.match.date : null,
          outcomes: p.outcomes,
          totals: p.totals,
          bothToScore: p.bothToScore,
          topScores: p.topScores,
          confidence: p.confidence,
        });
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: e.message });
      }
    }
    if (u.pathname === '/api/asset') {
      const name = String(u.searchParams.get('name') || '');
      const allowed = { 'styles.css': 'text/css; charset=utf-8', 'app.js': 'text/javascript; charset=utf-8', 'teams.js': 'text/javascript; charset=utf-8', 'err-handler.js': 'text/javascript; charset=utf-8', 'index.html': 'text/html; charset=utf-8' };
      if (!allowed[name]) return sendJson(res, 404, { ok: false, error: 'not found' });
      try {
        const body = fs.readFileSync(path.join(PUBLIC_DIR, name), 'utf8');
        res.writeHead(200, { 'Content-Type': allowed[name], 'Cache-Control': 'no-store' });
        res.end(body);
        return;
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: e.message });
      }
    }
    if (u.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }
    return serveStatic(res, u.pathname);
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err && err.message ? err.message : String(err) });
  }
});

function lanAddresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const it of ifaces[name] || []) {
      if (it.family === 'IPv4' && !it.internal) out.push(it.address);
    }
  }
  return out;
}

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log('Футбольный анализатор запущен.');
    console.log('  На этом компьютере:  http://localhost:' + PORT);
    for (const ip of lanAddresses()) {
      console.log('  В локальной сети:    http://' + ip + ':' + PORT);
    }
    console.log('Для доступа с телефона/планшета/другого ПК откройте адрес из локальной сети (устройства должны быть в одной Wi-Fi/сети).');
    startScheduler();
  });
}

module.exports = { server, analyze, search, computeH2H, findFixture };
