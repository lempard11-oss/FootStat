'use strict';

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function round(n, d = 2) {
  const k = Math.pow(10, d);
  return Math.round(n * k) / k;
}

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, ' ')
    .replace(/\b(fc|cf|sc|ac|afc|fk|sk|bk|if|club|football|the|calcio)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sameTeam(opponent, team) {
  if (!opponent || !team) return false;
  if (opponent.id && team.id && String(opponent.id) === String(team.id)) return true;
  const a = normalizeName(opponent.name);
  const b = normalizeName(team.name);
  return Boolean(a && b && a === b);
}

function computeTeamStats(matches, teamName) {
  const past = (matches || []).filter((m) => m && m.result && Number.isFinite(m.teamGoals));
  const played = past.length;
  const s = {
    played,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    btts: 0,
    over25: 0,
    cleanSheets: 0,
    failedToScore: 0,
    homePlayed: 0,
    homeWins: 0,
    homeDraws: 0,
    homeLosses: 0,
    homeGoalsFor: 0,
    homeGoalsAgainst: 0,
    awayPlayed: 0,
    awayWins: 0,
    awayDraws: 0,
    awayLosses: 0,
    awayGoalsFor: 0,
    awayGoalsAgainst: 0,
    form: '',
    weightedFormPoints: 0,
    pointsPerGame: 0,
    avgGoalsFor: 0,
    avgGoalsAgainst: 0,
    averageGoals: 0,
    bttsPct: 0,
    over25Pct: 0,
    cleanSheetPct: 0,
    failedToScorePct: 0,
    homeAvgGoalsFor: null,
    homeAvgGoalsAgainst: null,
    awayAvgGoalsFor: null,
    awayAvgGoalsAgainst: null,
    homePpg: null,
    awayPpg: null,
  };
  if (!played) return s;

  for (const m of past) {
    const gf = Number(m.teamGoals);
    const ga = Number(m.oppGoals);
    s.goalsFor += gf;
    s.goalsAgainst += ga;
    if (m.result === 'W') s.wins++;
    else if (m.result === 'D') s.draws++;
    else if (m.result === 'L') s.losses++;
    if (gf > 0 && ga > 0) s.btts++;
    if (gf + ga > 2.5) s.over25++;
    if (ga === 0) s.cleanSheets++;
    if (gf === 0) s.failedToScore++;
    if (m.venue === 'H') {
      s.homePlayed++;
      s.homeGoalsFor += gf;
      s.homeGoalsAgainst += ga;
      if (m.result === 'W') s.homeWins++;
      else if (m.result === 'D') s.homeDraws++;
      else s.homeLosses++;
    } else if (m.venue === 'A') {
      s.awayPlayed++;
      s.awayGoalsFor += gf;
      s.awayGoalsAgainst += ga;
      if (m.result === 'W') s.awayWins++;
      else if (m.result === 'D') s.awayDraws++;
      else s.awayLosses++;
    }
  }

  // форма: последние 5 матчей в хронологическом порядке (старые -> новые)
  const last5 = past.slice(0, 5).reverse();
  s.form = last5.map((m) => m.result).join('');

  // взвешенная форма: свежие матчи важнее
  const weights = [5, 4, 3, 2, 1];
  let wsum = 0;
  let acc = 0;
  const newestFirst = past.slice(0, 5);
  newestFirst.forEach((m, i) => {
    const w = weights[i];
    const pts = m.result === 'W' ? 3 : m.result === 'D' ? 1 : 0;
    acc += pts * w;
    wsum += w;
  });
  s.weightedFormPoints = wsum ? acc / wsum : 0;

  s.averageGoals = (s.goalsFor + s.goalsAgainst) / played;
  s.avgGoalsFor = s.goalsFor / played;
  s.avgGoalsAgainst = s.goalsAgainst / played;
  s.pointsPerGame = (s.wins * 3 + s.draws) / played;
  s.bttsPct = (s.btts / played) * 100;
  s.over25Pct = (s.over25 / played) * 100;
  s.cleanSheetPct = (s.cleanSheets / played) * 100;
  s.failedToScorePct = (s.failedToScore / played) * 100;

  if (s.homePlayed > 0) {
    s.homeAvgGoalsFor = s.homeGoalsFor / s.homePlayed;
    s.homeAvgGoalsAgainst = s.homeGoalsAgainst / s.homePlayed;
    s.homePpg = (s.homeWins * 3 + s.homeDraws) / s.homePlayed;
  }
  if (s.awayPlayed > 0) {
    s.awayAvgGoalsFor = s.awayGoalsFor / s.awayPlayed;
    s.awayAvgGoalsAgainst = s.awayGoalsAgainst / s.awayPlayed;
    s.awayPpg = (s.awayWins * 3 + s.awayDraws) / s.awayPlayed;
  }
  return s;
}

function poisson(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let fact = 1;
  for (let i = 2; i <= k; i++) fact *= i;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / fact;
}

function buildScoreMatrix(expHome, expAway, maxGoals = 8) {
  const m = [];
  let total = 0;
  for (let h = 0; h <= maxGoals; h++) {
    m.push([]);
    for (let a = 0; a <= maxGoals; a++) {
      const p = poisson(h, expHome) * poisson(a, expAway);
      m[h].push(p);
      total += p;
    }
  }
  if (total > 0) {
    for (let h = 0; h <= maxGoals; h++) {
      for (let a = 0; a <= maxGoals; a++) m[h][a] /= total;
    }
  }
  return m;
}

function expectedGoals(statsHome, statsAway) {
  const useSplits =
    statsHome.homePlayed >= 3 && statsAway.awayPlayed >= 3 && statsHome.awayPlayed >= 3 && statsAway.homePlayed >= 3;
  let expHome;
  let expAway;
  if (useSplits) {
    expHome = (statsHome.homeAvgGoalsFor + statsAway.awayAvgGoalsAgainst) / 2;
    expAway = (statsAway.awayAvgGoalsFor + statsHome.homeAvgGoalsAgainst) / 2;
  } else {
    const avg =
      (statsHome.avgGoalsFor +
        statsHome.avgGoalsAgainst +
        statsAway.avgGoalsFor +
        statsAway.avgGoalsAgainst) /
        4 || 1.35;
    const leagueAvg = avg > 0 ? avg : 1.35;
    expHome = statsHome.avgGoalsFor * (statsAway.avgGoalsAgainst / leagueAvg) * 1.08;
    expAway = statsAway.avgGoalsFor * (statsHome.avgGoalsAgainst / leagueAvg) * 0.92;
  }
  if (!Number.isFinite(expHome)) expHome = 1.35;
  if (!Number.isFinite(expAway)) expAway = 1.15;
  return { expHome: clamp(expHome, 0.2, 4.5), expAway: clamp(expAway, 0.2, 4.5), usedSplits: useSplits };
}

function injuryImpact(injuries) {
  const list = injuries || [];
  const keyCount = list.filter((p) => p && p.isKey).length;
  const all = list.length;
  return {
    keyCount,
    total: all,
    attackFactor: 1 - clamp(keyCount * 0.03 + Math.max(0, all - 5) * 0.01, 0, 0.12),
    defenseFactor: 1 + clamp(keyCount * 0.02, 0, 0.08),
  };
}

function pct(p) {
  return round(p * 100, 1);
}

function odds(p) {
  if (!Number.isFinite(p) || p <= 0.005) return null;
  return round(1 / p, 2);
}

function computePrediction(opts) {
  const {
    statsHome,
    statsAway,
    injuriesHome = [],
    injuriesAway = [],
    homeName = 'Хозяева',
    awayName = 'Гости',
    injuriesKnown = true,
  } = opts;

  const base = expectedGoals(statsHome, statsAway);
  const impH = injuryImpact(injuriesHome);
  const impA = injuryImpact(injuriesAway);

  // травмы хозяев бьют по их атаке и немного повышают шансы гостей; и наоборот
  let expHome = base.expHome * impH.attackFactor * impA.defenseFactor;
  let expAway = base.expAway * impA.attackFactor * impH.defenseFactor;
  expHome = clamp(expHome, 0.2, 4.5);
  expAway = clamp(expAway, 0.2, 4.5);

  const matrix = buildScoreMatrix(expHome, expAway);
  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;
  let over25 = 0;
  let btts = 0;
  const scores = [];
  for (let h = 0; h < matrix.length; h++) {
    for (let a = 0; a < matrix[h].length; a++) {
      const p = matrix[h][a];
      if (h > a) homeWin += p;
      else if (h === a) draw += p;
      else awayWin += p;
      if (h + a > 2.5) over25 += p;
      if (h > 0 && a > 0) btts += p;
      scores.push({ home: h, away: a, prob: p });
    }
  }
  scores.sort((x, y) => y.prob - x.prob);
  homeWin = clamp(homeWin, 0, 1);
  draw = clamp(draw, 0, 1);
  awayWin = clamp(awayWin, 0, 1);
  over25 = clamp(over25, 0, 1);
  btts = clamp(btts, 0, 1);

  const outcomes = {
    homeWin: { prob: homeWin, percent: pct(homeWin), odds: odds(homeWin), label: 'Победа ' + homeName },
    draw: { prob: draw, percent: pct(draw), odds: odds(draw), label: 'Ничья' },
    awayWin: { prob: awayWin, percent: pct(awayWin), odds: odds(awayWin), label: 'Победа ' + awayName },
  };
  const doubleChance = {
    homeOrDraw: { prob: homeWin + draw, percent: pct(homeWin + draw), odds: odds(homeWin + draw), label: '1X' },
    homeOrAway: { prob: homeWin + awayWin, percent: pct(homeWin + awayWin), odds: odds(homeWin + awayWin), label: '12' },
    drawOrAway: { prob: draw + awayWin, percent: pct(draw + awayWin), odds: odds(draw + awayWin), label: 'X2' },
  };
  const totals = {
    over25: { prob: over25, percent: pct(over25), odds: odds(over25), label: 'Тотал больше 2.5' },
    under25: { prob: 1 - over25, percent: pct(1 - over25), odds: odds(1 - over25), label: 'Тотал меньше 2.5' },
  };
  const bothToScore = {
    yes: { prob: btts, percent: pct(btts), odds: odds(btts), label: 'Обе забьют — да' },
    no: { prob: 1 - btts, percent: pct(1 - btts), odds: odds(1 - btts), label: 'Обе забьют — нет' },
  };

  const topScores = scores.slice(0, 3).map((s) => ({
    score: s.home + ':' + s.away,
    percent: pct(s.prob),
    odds: odds(s.prob),
  }));

  const minPlayed = Math.min(statsHome.played || 0, statsAway.played || 0);
  const dataScore = clamp(minPlayed / 10, 0, 1);
  const injScore = injuriesKnown ? 1 : 0.45;
  const maxProb = Math.max(homeWin, draw, awayWin);
  let confidenceScore = Math.round((dataScore * 45 + injScore * 20 + maxProb * 35));
  confidenceScore = clamp(confidenceScore, 25, 85);
  const confidenceLabel =
    confidenceScore >= 68 ? 'Высокая' : confidenceScore >= 52 ? 'Средняя' : 'Низкая';

  const favorite =
    homeWin >= draw && homeWin >= awayWin
      ? homeName
      : awayWin >= draw && awayWin >= homeWin
      ? awayName
      : null;

  const explanation = [];
  explanation.push(
    'Ожидаемые голы (модель Пуассона): ' +
      homeName +
      ' — ' +
      round(expHome, 2) +
      ', ' +
      awayName +
      ' — ' +
      round(expAway, 2) +
      '.'
  );
  if (base.usedSplits) {
    explanation.push('Учтены домашние показатели хозяев и гостевые показатели гостей. Домашнее преимущество заложено в статистику.');
  } else {
    explanation.push('Из-за небольшой выборки использованы общие средние с поправкой на домашнее преимущество (×1.08 / ×0.92).');
  }
  if (!injuriesKnown) {
    explanation.push('Данные о травмах недоступны для этого источника — поправка на потери состава не применялась.');
  } else {
    explanation.push(
      'Травмы: ' +
        homeName +
        ' — ' +
        impH.total +
        ' (ключевых: ' +
        impH.keyCount +
        '), ' +
        awayName +
        ' — ' +
        impA.total +
        ' (ключевых: ' +
        impA.keyCount +
        ').'
    );
  }
  if (favorite) explanation.push('По модели фаворит — ' + favorite + '.');

  return {
    homeName,
    awayName,
    expectedGoals: { home: round(expHome, 2), away: round(expAway, 2) },
    outcomes,
    doubleChance,
    totals,
    bothToScore,
    topScores,
    confidence: { score: confidenceScore, label: confidenceLabel },
    favorite,
    explanation,
  };
}

function summarizeInjuries(injuries) {
  const list = injuries || [];
  const totalValueM = list.reduce((acc, p) => acc + (Number(p.marketValueM) || 0), 0);
  return {
    count: list.length,
    keyCount: list.filter((p) => p.isKey).length,
    totalValueM: round(totalValueM, 1),
  };
}

function buildComparison(homeTeam, awayTeam, aIsHost = true) {
  const hs = homeTeam.stats;
  const as = awayTeam.stats;
  const hi = summarizeInjuries(homeTeam.injuries);
  const ai = summarizeInjuries(awayTeam.injuries);

  const num = (v, d = 2) => (v == null ? '—' : String(round(v, d)));
  const pctStr = (v) => (v == null ? '—' : round(v, 0) + '%');
  const higherBetter = (a, b, label, aText, bText) => {
    let better = 'equal';
    if (a != null && b != null) {
      if (a > b) better = 'home';
      else if (b > a) better = 'away';
    }
    return { label, home: aText, away: bText, better };
  };
  const lowerBetter = (a, b, label, aText, bText) => {
    let better = 'equal';
    if (a != null && b != null) {
      if (a < b) better = 'home';
      else if (b < a) better = 'away';
    }
    return { label, home: aText, away: bText, better };
  };
  const neutral = (label, aText, bText) => ({ label, home: aText, away: bText, better: null });

  const rows = [];
  rows.push(higherBetter(hs.weightedFormPoints, as.weightedFormPoints, 'Форма (последние 5)', hs.form || '—', as.form || '—'));
  rows.push(higherBetter(hs.pointsPerGame, as.pointsPerGame, 'Очки за игру', num(hs.pointsPerGame), num(as.pointsPerGame)));
  rows.push(neutral('Победы / ничьи / поражения', hs.wins + ' / ' + hs.draws + ' / ' + hs.losses, as.wins + ' / ' + as.draws + ' / ' + as.losses));
  rows.push(higherBetter(hs.avgGoalsFor, as.avgGoalsFor, 'Забито в среднем за матч', num(hs.avgGoalsFor), num(as.avgGoalsFor)));
  rows.push(lowerBetter(hs.avgGoalsAgainst, as.avgGoalsAgainst, 'Пропущено в среднем за матч', num(hs.avgGoalsAgainst), num(as.avgGoalsAgainst)));
  rows.push(higherBetter(hs.goalsFor - hs.goalsAgainst, as.goalsFor - as.goalsAgainst, 'Разница мячей', (hs.goalsFor - hs.goalsAgainst > 0 ? '+' : '') + (hs.goalsFor - hs.goalsAgainst), (as.goalsFor - as.goalsAgainst > 0 ? '+' : '') + (as.goalsFor - as.goalsAgainst)));
  rows.push(
    higherBetter(
      aIsHost ? hs.homePpg : hs.awayPpg,
      aIsHost ? as.awayPpg : as.homePpg,
      'Очки за игру в статусе матча (дома / в гостях)',
      num(aIsHost ? hs.homePpg : hs.awayPpg),
      num(aIsHost ? as.awayPpg : as.homePpg)
    )
  );
  rows.push(neutral('Обе забьют, % матчей', pctStr(hs.bttsPct), pctStr(as.bttsPct)));
  rows.push(neutral('Тотал больше 2.5, % матчей', pctStr(hs.over25Pct), pctStr(as.over25Pct)));
  rows.push(higherBetter(hs.cleanSheetPct, as.cleanSheetPct, 'Сухие матчи (оборона), %', pctStr(hs.cleanSheetPct), pctStr(as.cleanSheetPct)));
  rows.push(lowerBetter(hs.failedToScorePct, as.failedToScorePct, 'Матчи без голов (атака), %', pctStr(hs.failedToScorePct), pctStr(as.failedToScorePct)));
  rows.push(higherBetter(homeTeam.restDays, awayTeam.restDays, 'Дней отдыха перед матчем', homeTeam.restDays == null ? '—' : String(homeTeam.restDays), awayTeam.restDays == null ? '—' : String(awayTeam.restDays)));
  rows.push(lowerBetter(hi.count, ai.count, 'Травмы и дисквалификации, чел.', String(hi.count), String(ai.count)));
  rows.push(lowerBetter(hi.totalValueM, ai.totalValueM, 'Суммарная стоимость выбывших, млн €', hi.totalValueM ? String(hi.totalValueM) : '0', ai.totalValueM ? String(ai.totalValueM) : '0'));
  rows.push(lowerBetter(homeTeam.rank, awayTeam.rank, 'Место в таблице', homeTeam.rank == null ? '—' : String(homeTeam.rank), awayTeam.rank == null ? '—' : String(awayTeam.rank)));

  return rows;
}

module.exports = {
  computeTeamStats,
  poisson,
  buildScoreMatrix,
  expectedGoals,
  computePrediction,
  buildComparison,
  summarizeInjuries,
  injuryImpact,
  sameTeam,
  normalizeName,
  round,
  clamp,
};
