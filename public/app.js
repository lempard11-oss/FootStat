(function () {
  'use strict';
  // Диагностика: если скрипт выполняется, помечаем body классом js-ok.
  try { document.body.classList.add('js-ok'); } catch (e) {}
  try {
    var jsState = document.getElementById('js-state');
    if (jsState) jsState.textContent = 'поиск: локальный OK';
    console.log('[football] script loaded, localTeamSearch=' + (typeof window.localTeamSearch));
  } catch (e) {}
  var state = { a: null, b: null };
  var inputA = document.getElementById('input-a');
  var inputB = document.getElementById('input-b');
  var ddA = document.getElementById('dd-a');
  var ddB = document.getElementById('dd-b');
  var selA = document.getElementById('sel-a');
  var selB = document.getElementById('sel-b');
  var swapBtn = document.getElementById('swap');
  var analyzeBtn = document.getElementById('analyze');
  var resetBtn = document.getElementById('reset');
  var statusEl = document.getElementById('status');
  var resultsEl = document.getElementById('results');
  var sideLeft = document.getElementById('side-left');
  var sideRight = document.getElementById('side-right');

  // Русское название команды для подписи "English (Русский)".
  // Ищет по имени, slug и id в справочнике teams.js.
  function findTeamEntry(name, slug, id) {
    var list = window.SUGEEST_TEAMS || [];
    var q = String(name || '').trim().toLowerCase();
    var sl = String(slug || '').trim().toLowerCase();
    var idStr = String(id || '');
    var i, e;
    if (idStr) {
      for (i = 0; i < list.length; i++) { if (String(list[i].id) === idStr) return list[i]; }
    }
    if (sl) {
      for (i = 0; i < list.length; i++) { if (String(list[i].slug || '').toLowerCase() === sl) return list[i]; }
    }
    if (q) {
      for (i = 0; i < list.length; i++) {
        e = list[i];
        if (String(e.name || '').toLowerCase() === q) return e;
        for (var k = 0; k < (e.aliases || []).length; k++) {
          if (e.aliases[k] === q) return e;
        }
      }
      // частичное: сокращённое из фикстур vs полное в справочнике
      for (i = 0; i < list.length; i++) {
        e = list[i];
        var en = String(e.name || '').toLowerCase();
        var base = en.replace(/ fc$| cf$/, '');
        if (base === q || en.indexOf(q) === 0 || q.indexOf(base) === 0) return e;
      }
    }
    return null;
  }

  function teamRuName(eng, slug, id) {
    var name = String(eng || '').trim();
    if (!name) return name;
    var entry = findTeamEntry(name, slug, id);
    if (!entry) return name;
    var ru = null;
    for (var j = 0; j < (entry.aliases || []).length; j++) {
      if (/[а-яё]/i.test(entry.aliases[j])) { ru = entry.aliases[j]; break; }
    }
    if (!ru) return name;
    ru = ru.charAt(0).toUpperCase() + ru.slice(1);
    return name + ' (' + ru + ')';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;';
    });
  }

  function fmtDate(d) {
    if (!d) return '—';
    var m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(d);
    return m[3] + '.' + m[2] + '.' + m[1];
  }

  function fmtDateTime(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function sourceLabel(src) {
    return src === 'tsdb' ? 'TheSportsDB' : 'Transfermarkt';
  }

  function setStatus(html, type) {
    if (!html) {
      statusEl.innerHTML = '';
      return;
    }
    statusEl.innerHTML = '<div class="box ' + (type || '') + '">' + html + '</div>';
  }

  function safePhotoUrl(u) {
    return typeof u === 'string' && /^https?:\/\//i.test(u) ? u : '';
  }

  function renderSelected(slot) {
    var team = state[slot];
    var el = slot === 'a' ? selA : selB;
    var side = slot === 'a' ? sideLeft : sideRight;
    if (side) {
      var sidePhoto = team ? safePhotoUrl(team.photo) : '';
      if (sidePhoto) {
        side.style.backgroundImage = 'url("/api/image?url=' + encodeURIComponent(sidePhoto) + '")';
        side.classList.add('visible');
        side.innerHTML = '<span class="side-label">' + esc(team.name) + (team.coachName ? ' — ' + esc(team.coachName) : '') + '</span>';
      } else {
        side.style.backgroundImage = '';
        side.classList.remove('visible');
        side.innerHTML = '';
      }
    }
    if (!team) {
      el.innerHTML = '';
      return;
    }
    var logo = team.badge
      ? '<img class="team-logo-big" src="' + esc(team.badge) + '" alt="' + esc(team.name) + '">'
      : '<span class="team-logo-big logo-fallback">⚽</span>';
    var photoUrl = safePhotoUrl(team.photo);
    var cardStyle = photoUrl
      ? ' style="background-image:linear-gradient(rgba(7,15,26,.72),rgba(7,15,26,.72)),url(&quot;' + esc('/api/image?url=' + encodeURIComponent(photoUrl)) + '&quot;)"'
      : '';
    el.innerHTML =
      '<div class="selected-team' + (photoUrl ? ' has-photo' : '') + '"' + cardStyle + '>' + logo +
      '<div class="selected-info"><b>' + esc(team.name) + '</b>' +
      (team.coachName ? '<span class="coach-name">Главный тренер: ' + esc(team.coachName) + '</span>' : (team.photoLoading ? '<span class="coach-name">Ищу фото тренера…</span>' : '')) +
      '<span class="dd-source">' + esc(sourceLabel(team.source)) + '</span></div>' +
      '<button type="button" class="remove-team" data-remove="' + slot + '" aria-label="Убрать команду">×</button></div>';
  }

  function loadTeamPhoto(team, attempt) {
    attempt = attempt || 0;
    if (!team || !team.name) return;
    if (attempt === 0) {
      team.photoLoading = !team.photo && !team.coachName;
      if (state.a === team) renderSelected('a');
      if (state.b === team) renderSelected('b');
    }
    var src = team.source || 'tm';
    var url = '/api/team-photo?name=' + encodeURIComponent(team.name) +
      '&source=' + encodeURIComponent(src) +
      '&slug=' + encodeURIComponent(team.slug || '') +
      '&id=' + encodeURIComponent(team.id || '');
    fetchTimeout(url, 12000)
      .then(readJson)
      .then(function (res) {
        if (!res || !res.ok) throw new Error('no photo data');
        var changed = false;
        if (res.coachName) { team.coachName = res.coachName; changed = true; }
        if (res.photo && /^https?:\/\//i.test(res.photo)) { team.photo = res.photo; changed = true; }
        team.photoLoading = false;
        if (changed || attempt === 0) {
          if (state.a === team) renderSelected('a');
          if (state.b === team) renderSelected('b');
        }
        if (!res.photo && attempt < 1 && (state.a === team || state.b === team)) {
          setTimeout(function () {
            if (state.a === team || state.b === team) loadTeamPhoto(team, attempt + 1);
          }, 2500);
        }
      })
      .catch(function () {
        team.photoLoading = false;
        if (state.a === team) renderSelected('a');
        if (state.b === team) renderSelected('b');
        if (attempt < 1 && (state.a === team || state.b === team)) {
          setTimeout(function () {
            if (state.a === team || state.b === team) loadTeamPhoto(team, attempt + 1);
          }, 2500);
        }
      });
  }

  function closeDropdown(dd) {
    dd.classList.remove('open');
    dd.innerHTML = '';
  }

  function renderDropdown(dd, teams, onPick) {
    if (!teams || !teams.length) {
      dd.innerHTML = '<div class="dd-empty">Ничего не найдено. Попробуйте английское название или латиницу (Arsenal, Chelsea).</div>';
      dd.classList.add('open');
      return;
    }
    dd.innerHTML = '';
    teams.forEach(function (t) {
      var div = document.createElement('div');
      div.className = 'dd-item';
      div.setAttribute('role', 'option');
      var logo = t.badge
        ? '<img class="dd-logo" src="' + esc(t.badge) + '" alt="" loading="lazy">'
        : '<span class="dd-logo logo-fallback">⚽</span>';
      div.innerHTML = '<span class="dd-name">' + logo + '<span>' + esc(t.name) + '</span></span><span class="dd-source">' + esc(sourceLabel(t.source)) + '</span>';
      div.addEventListener('mousedown', function (e) {
        e.preventDefault();
        onPick(t);
      });
      dd.appendChild(div);
    });
    dd.classList.add('open');
  }

  // Таймаут для запросов: чтобы поиск и анализ не «висели» при плохой сети.
  function fetchTimeout(url, ms) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms);
    return fetch(url, { signal: ctrl.signal }).then(function (r) {
      clearTimeout(timer);
      return r;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function readJson(r) {
    if (!r.ok) throw new Error('Сервер вернул ' + r.status);
    return r.json().catch(function () { throw new Error('Некорректный ответ сервера'); });
  }

  // Запрос с повторами: на нестабильном канале соединение может оборваться (ERR_CONNECTION_RESET)
  // или подвиснуть — тогда повторяем с коротким таймаутом на попытку.
  function fetchRetry(url, opts) {
    opts = opts || {};
    var attempts = opts.attempts || 3;
    var timeoutMs = opts.timeoutMs || 12000;
    var n = 0;
    function attempt() {
      n++;
      return fetchTimeout(url, timeoutMs)
        .then(readJson)
        .catch(function (err) {
          if (n < attempts) return new Promise(function (res) { setTimeout(res, 800 * n); }).then(attempt);
          throw err;
        });
    }
    return attempt();
  }

  function setupPicker(slot, input, dd) {
    var timer = null;
    var seq = 0;

    function select(team) {
      state[slot] = team;
      renderSelected(slot);
      input.value = '';
      closeDropdown(dd);
      // Фото/тренер команды (Team-vs-team) — в фоне: не задерживаем ввод и анализ.
      setTimeout(function () {
        if (state[slot] === team) loadTeamPhoto(team);
      }, 600);
    }

    function fetchRemote(q, mySeq, local, attempt) {
      attempt = attempt || 0;
      // Сервер (Transfermarkt) — дополняет локальные подсказки. При ошибке/таймауте
      // остаются мгновенные локальные результаты, поэтому поиск не «висит».
      fetchTimeout('/api/search?q=' + encodeURIComponent(q), 5000)
        .then(readJson)
        .then(function (res) {
          if (mySeq !== seq) return;
          if (!res || !res.ok) return;
          if (input.value.trim() !== q) return;
          renderDropdown(dd, window.mergeTeams(local, res.teams || [], 12), select);
        })
        .catch(function () {
          if (mySeq !== seq) return;
          if (!local.length && attempt < 1) {
            setTimeout(function () {
              if (mySeq === seq) fetchRemote(q, mySeq, local, attempt + 1);
            }, 1200);
            return;
          }
          renderDropdown(dd, local, select);
        });
    }

    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (q.length < 2) {
        seq++;
        closeDropdown(dd);
        return;
      }
      // Мгновенные подсказки из локального справочника (без сети).
      var local = window.localTeamSearch ? window.localTeamSearch(q) : [];
      if (local.length) {
        renderDropdown(dd, local, select);
      } else if (!window.localTeamSearch) {
        dd.innerHTML = '<div class="dd-empty">Страница устарела — нажмите Ctrl+F5 (обновить страницу).</div>';
        dd.classList.add('open');
      } else {
        dd.innerHTML = '<div class="dd-empty">Ищу команду…</div>';
        dd.classList.add('open');
      }
      var mySeq = ++seq;
      timer = setTimeout(function () {
        fetchRemote(q, mySeq, local);
      }, local.length ? 180 : 250);
    });

    input.addEventListener('focus', function () {
      if (input.value.trim().length >= 2) input.dispatchEvent(new Event('input'));
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeDropdown(dd);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var first = dd.querySelector('.dd-item');
        if (first) first.dispatchEvent(new MouseEvent('mousedown'));
      }
    });
  }

  try { setupPicker('a', inputA, ddA); } catch (e) { console.error('picker a failed', e); }
  try { setupPicker('b', inputB, ddB); } catch (e) { console.error('picker b failed', e); }

  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!ddA.contains(target) && target !== inputA) closeDropdown(ddA);
    if (!ddB.contains(target) && target !== inputB) closeDropdown(ddB);
    if (target && target.getAttribute && target.getAttribute('data-remove')) {
      var slot = target.getAttribute('data-remove');
      state[slot] = null;
      renderSelected(slot);
    }
  });

  swapBtn.addEventListener('click', function () {
    var tmp = state.a;
    state.a = state.b;
    state.b = tmp;
    renderSelected('a');
    renderSelected('b');
  });

  resetBtn.addEventListener('click', function () {
    state.a = null;
    state.b = null;
    inputA.value = '';
    inputB.value = '';
    renderSelected('a');
    renderSelected('b');
    resultsEl.innerHTML = '';
    setStatus('');
    closeDropdown(ddA);
    closeDropdown(ddB);
  });

  function formBadges(form) {
    var s = String(form || '');
    if (!/^[WDL]+$/.test(s)) return esc(s || '—');
    var out = '<span class="form-badges">';
    for (var i = 0; i < s.length; i++) {
      out += '<span class="fb ' + s[i] + '">' + s[i] + '</span>';
    }
    return out + '</span>';
  }

  function renderInjuries(team, cls) {
    var list = team.injuries || [];
    var title = esc(team.name) + ' — травмы';
    if (!list.length) {
      var msg = team.source === 'tm' ? 'Травмированных и дисквалифицированных не найдено.' : 'Для резервного источника данные о травмах недоступны.';
      return '<div class="panel ' + cls + '"><h3>' + title + '</h3><p class="kv">' + msg + '</p></div>';
    }
    var items = list.map(function (p) {
      var left = '<span><b>' + esc(p.name) + '</b>' + (p.position ? ' <span class="meta">' + esc(p.position) + '</span>' : '') +
        '<br><span class="meta">' + esc(p.injury || 'травма') + (p.returnDate ? ' · возвращение: ' + esc(p.returnDate) : '') + '</span></span>';
      var right = '<span class="meta">' + (p.marketValueM ? '€' + p.marketValueM + ' млн' : '') + '</span>';
      return '<li>' + left + right + '</li>';
    }).join('');
    return '<div class="panel ' + cls + '"><h3>' + title + ' (' + list.length + ')</h3><ul class="list">' + items + '</ul></div>';
  }

  function renderMatches(team, cls) {
    var list = team.lastMatches || [];
    var title = esc(team.name) + ' — последние ' + list.length + ' матчей';
    if (!list.length) {
      return '<div class="panel ' + cls + '"><h3>' + title + '</h3><p class="kv">Нет данных о матчах.</p></div>';
    }
    var items = list.map(function (m) {
      var venue = m.venue === 'H' ? 'дома' : 'в гостях';
      return '<li class="match-list">' +
        '<div class="ml-main"><span class="ml-opp">' + venue + ' · ' + esc(m.opponent && m.opponent.name) + '</span>' +
        '<span class="ml-meta">' + fmtDate(m.date) + ' · ' + esc(m.competition || '') + '</span></div>' +
        '<div class="ml-side"><span class="score">' + esc(m.teamGoals) + ':' + esc(m.oppGoals) + '</span>' +
        '<span class="res-tag ' + esc(m.result) + '">' + esc(m.result) + '</span></div></li>';
    }).join('');
    return '<div class="panel ' + cls + '"><h3>' + title + '</h3><ul class="list">' + items + '</ul></div>';
  }

  // Топ игроков по стоимости состава
  function renderTopPlayers(a, b) {
    function panel(team, cls) {
      var sq = team.squad;
      if (!sq || !sq.players || !sq.players.length) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3><p class="kv">Нет данных о составе.</p></div>';
      }
      var players = sq.players.slice().sort(function (x, y) { return (y.marketValueM || 0) - (x.marketValueM || 0); }).slice(0, 5);
      var items = players.map(function (p, i) {
        return '<div class="squad-row"><span class="squad-num">' + (i + 1) + '</span><span>' + esc(p.name) +
          ' <span class="kv">' + esc(p.position || '') + '</span></span><span class="squad-val">' + esc(p.marketValueText || (p.marketValueM != null ? p.marketValueM + ' млн €' : '—')) + '</span></div>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3>' + items + '</div>';
    }
    return '<section class="result-section"><h2 class="section-title">Топ игроков (по стоимости)</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  // Сезонная статистика (дома/в гостях, голы за/против)
  function renderSeasonStats(a, b) {
    function panel(team, cls) {
      var s = team.stats || {};
      var rows = [
        ['Матчей', s.played],
        ['В / Н / П', (s.wins || 0) + ' / ' + (s.draws || 0) + ' / ' + (s.losses || 0)],
        ['Голы', (s.goalsFor || 0) + ' : ' + (s.goalsAgainst || 0)],
        ['Дома (очки за игру)', s.homePpg != null ? round1(s.homePpg) : '—'],
        ['В гостях (очки за игру)', s.awayPpg != null ? round1(s.awayPpg) : '—'],
        ['Обе забьют', s.bttsPct != null ? Math.round(s.bttsPct) + '%' : '—'],
        ['Тотал 2.5+', s.over25Pct != null ? Math.round(s.over25Pct) + '%' : '—'],
        ['Сухие матчи', s.cleanSheetPct != null ? Math.round(s.cleanSheetPct) + '%' : '—']
      ];
      var html = '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3>';
      rows.forEach(function (r) {
        html += '<div class="mini-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1] == null ? '—' : r[1]) + '</b></div>';
      });
      return html + '</div>';
    }
    return '<section class="result-section"><h2 class="section-title">Сезонная статистика</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  // Подробная H2H (последние очные матчи)
  function renderH2H(h2h, a, b) {
    var h = h2h || {};
    if (!h.played) return '';
    var rows = (h.matches || []).slice(0, 6).map(function (m) {
      return '<div class="mini-row"><span>' + esc(fmtDate(m.date)) + ' · ' + esc(m.competition || '') + '</span>' +
        '<b>' + esc(m.score || '') + '</b></div>';
    }).join('');
    return '<section class="result-section"><h2 class="section-title">Очные встречи</h2>' +
      '<div class="kv">' + esc(a.name) + ' ' + esc(h.aWins) + ' В · ' + esc(h.draws) + ' Н · ' + esc(h.bWins) + ' П (в выборке)</div>' +
      rows + '</section>';
  }

  // Ключевые игроки (травмы с влиянием)
  function renderKeyInjuries(a, b) {
    function panel(team, cls) {
      var list = team.injuries || [];
      var items = list.map(function (p) {
        return '<li class="match-list"><div class="ml-main"><span class="ml-opp">' + esc(p.name) + '</span>' +
          '<span class="ml-meta">' + esc(p.position || '') + ' · ' + esc(p.injury || 'травма') + '</span></div>' +
          '<div class="ml-side"><span class="meta">' + esc(p.marketValueText || (p.marketValueM != null ? p.marketValueM + ' млн €' : '')) + '</span></div></li>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — выбывшие</h3>' +
        (items ? '<ul class="list">' + items + '</ul>' : '<p class="kv">Никто не выбыл.</p>') + '</div>';
    }
    return '<section class="result-section"><h2 class="section-title">Ключевые игроки и травмы</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  function round1(x) { return Math.round(x * 10) / 10; }

  function renderPrediction(pred) {
    var o = pred.outcomes;
    var keys = ['homeWin', 'draw', 'awayWin'];
    var maxKey = keys.reduce(function (best, k) { return o[k].prob > o[best].prob ? k : best; }, keys[0]);

    var cards = keys.map(function (k) {
      var x = o[k];
      return '<div class="pred-card' + (k === maxKey ? ' fav' : '') + '">' +
        '<div class="pc-label">' + esc(x.label) + '</div>' +
        '<div class="pc-value">' + esc(x.percent) + '%</div>' +
        '<div class="pc-odds">коэф. <b>' + (x.odds != null ? esc(x.odds) : '—') + '</b></div></div>';
    }).join('');

    var dc = pred.doubleChance;
    var dcRows =
      miniRow(dc.homeOrDraw.label + ' (хозяева или ничья)', dc.homeOrDraw) +
      miniRow(dc.homeOrAway.label + ' (без ничьей)', dc.homeOrAway) +
      miniRow(dc.drawOrAway.label + ' (ничья или гости)', dc.drawOrAway);

    var t = pred.totals;
    var bt = pred.bothToScore;
    var totalsRows = miniRow(t.over25.label, t.over25) + miniRow(t.under25.label, t.under25) +
      miniRow(bt.yes.label, bt.yes) + miniRow(bt.no.label, bt.no);

    var scoresRows = (pred.topScores || []).map(function (s) {
      return '<div class="mini-row"><span class="pct">' + esc(s.score) + '</span><span class="od">' + esc(s.percent) + '% · ' + (s.odds != null ? esc(s.odds) : '—') + '</span></div>';
    }).join('');

    var confClass = pred.confidence.score >= 68 ? 'conf-high' : pred.confidence.score >= 52 ? 'conf-mid' : 'conf-low';
    var explain = (pred.explanation || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');

    return '<section class="result-section">' +
      '<h2 class="section-title">Прогноз на матч</h2>' +
      '<div class="card" style="padding:16px">' +
      '<div class="pred-head"><div><b>' + esc(pred.homeName) + '</b> (дома) — <b>' + esc(pred.awayName) + '</b> (в гостях)</div>' +
      '<div class="confidence ' + confClass + '">Уверенность прогноза: <b>' + esc(pred.confidence.label) + '</b> (' + esc(pred.confidence.score) + '/100)</div></div>' +
      '<div class="pred-grid">' + cards + '</div>' +
      '<div class="subpred">' +
      '<div class="mini-card"><h4>Двойной шанс</h4>' + dcRows + '</div>' +
      '<div class="mini-card"><h4>Тотал и «обе забьют»</h4>' + totalsRows + '</div>' +
      '<div class="mini-card"><h4>Наиболее вероятный счёт</h4>' + scoresRows + '</div>' +
      '<div class="mini-card"><h4>Ожидаемые голы</h4>' +
      '<div class="mini-row"><span>' + esc(pred.homeName) + '</span><span class="pct">' + esc(pred.expectedGoals.home) + '</span></div>' +
      '<div class="mini-row"><span>' + esc(pred.awayName) + '</span><span class="pct">' + esc(pred.expectedGoals.away) + '</span></div>' +
      '</div></div>' +
      '<ul class="explain">' + explain + '</ul>' +
      '<p class="disclaimer">Коэффициенты — «честные» (1 / вероятность), без букмекерской маржи. Прогноз вероятностный и не гарантирует результат.</p>' +
      '</div></section>';
  }

  function miniRow(label, x) {
    return '<div class="mini-row"><span>' + esc(label) + '</span>' +
      '<span><span class="pct">' + esc(x.percent) + '%</span> <span class="od">· ' + (x.odds != null ? esc(x.odds) : '—') + '</span></span></div>';
  }

  function formatMoneyM(v) {
    if (v == null || !isFinite(v) || v <= 0) return '—';
    if (v >= 1000) return '€' + String(Math.round(v / 10) / 100).replace('.', ',') + ' млрд';
    if (v >= 1) return '€' + String(Math.round(v * 10) / 10).replace('.', ',') + ' млн';
    return '€' + Math.round(v * 1000) + ' тыс.';
  }

  var TROPHY_RU = {
    'English Champion': 'Чемпион Англии',
    'FA Cup Winner': 'Обладатель Кубка Англии',
    'English Supercup Winner': 'Суперкубок Англии',
    'English League Cup Winner': 'Кубок английской лиги',
    'Champions League Winner': 'Победитель Лиги чемпионов',
    'Europa League Winner': 'Победитель Лиги Европы',
    'Conference League Winner': 'Победитель Лиги конференций',
    'UEFA Super Cup Winner': 'Суперкубок УЕФА',
    'Club World Cup Winner': 'Клубный чемпионат мира'
  };

  function trophyRu(title) {
    if (TROPHY_RU[title]) return TROPHY_RU[title];
    return String(title || '').replace(/ Winner$/i, '').replace(/^English /i, 'Англия: ');
  }

  function renderSquadValue(a, b) {
    function panel(team, cls) {
      var sq = team.squad;
      if (!sq || !sq.count) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3><p class="kv">Нет данных о составе.</p></div>';
      }
      var players = (sq.players || []).slice().sort(function (x, y) { return (y.marketValueM || 0) - (x.marketValueM || 0); });
      var top = players[0];
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3>' +
        '<div class="value-big">' + formatMoneyM(sq.totalValueM) + '</div>' +
        '<div class="kv">Игроков в заявке: ' + esc(sq.count) + '</div>' +
        (top ? '<div class="kv">Самый дорогой: ' + esc(top.name) + (top.marketValueText ? ' — ' + esc(top.marketValueText) : '') + '</div>' : '') +
        '</div>';
    }
    return '<section class="result-section"><h2 class="section-title">Стоимость состава</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  function renderTrophies(a, b) {
    function panel(team, cls) {
      var list = team.trophies || [];
      if (!list.length) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3><p class="kv">Трофеи не найдены или данные недоступны.</p></div>';
      }
      var items = list.slice(0, 12).map(function (t) {
        return '<li><span>' + esc(trophyRu(t.title)) + '</span><span class="meta">×' + esc(t.count) +
          (t.latest ? ' · посл. ' + esc(t.latest) : '') + '</span></li>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3><ul class="list">' + items + '</ul></div>';
    }
    return '<section class="result-section"><h2 class="section-title">Выигранные трофеи</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  function renderRumors(a, b) {
    function panel(team, cls) {
      var list = team.rumors || [];
      if (!list.length) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3><p class="kv">Свежих слухов нет или данные недоступны.</p></div>';
      }
      var items = list.map(function (r) {
        var meta = [];
        if (r.club) meta.push('клуб: ' + r.club);
        if (r.age != null) meta.push('возраст: ' + r.age);
        if (r.date) meta.push(r.date);
        if (r.assessment && r.assessment !== '-') meta.push('оценка: ' + r.assessment);
        return '<li class="match-list"><div class="ml-main"><span class="ml-opp">' + esc(r.name) + '</span>' +
          '<span class="ml-meta">' + esc((r.position ? r.position + ' · ' : '') + meta.join(' · ')) + '</span></div>' +
          '<div class="ml-side"><span class="score">' + esc(r.marketValueText || '') + '</span></div></li>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — слухи (' + list.length + ')</h3>' +
        '<div class="scroll-box scroll-sm"><ul class="list">' + items + '</ul></div></div>';
    }
    return '<section class="result-section"><h2 class="section-title">Свежие слухи</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  function renderSquad(a, b) {
    function panel(team, cls) {
      var sq = team.squad;
      if (!sq || !sq.players || !sq.players.length) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — состав</h3><p class="kv">Нет данных о составе.</p></div>';
      }
      var items = sq.players.map(function (p) {
        var meta = [];
        if (p.position) meta.push(p.position);
        if (p.age != null) meta.push(p.age + ' лет');
        if (p.nationality) meta.push(p.nationality);
        if (p.joined) meta.push('в команде с ' + p.joined);
        if (p.signedFrom) meta.push('из ' + p.signedFrom);
        return '<li class="squad-row"><span class="squad-num">' + esc(p.number || '') + '</span>' +
          '<div class="ml-main"><span class="ml-opp">' + esc(p.name) + (p.isNew ? ' <span class="new-badge">новичок</span>' : '') + '</span>' +
          '<span class="ml-meta">' + esc(meta.join(' · ')) + '</span></div>' +
          '<span class="squad-val">' + esc(p.marketValueText || '—') + '</span></li>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — состав (' + esc(sq.count) + ')' +
        (sq.totalValueText ? ' · ' + esc(sq.totalValueText) : '') + '</h3>' +
        '<div class="scroll-box"><ul class="list">' + items + '</ul></div></div>';
    }
    return '<section class="result-section"><h2 class="section-title">Состав команды</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  function renderNextMatches(a, b) {
    function panel(team, cls) {
      var list = team.nextMatches || [];
      if (!list.length) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + '</h3><p class="kv">Нет запланированных матчей.</p></div>';
      }
      var items = list.map(function (m) {
        return '<li class="match-list"><div class="ml-main"><span class="ml-opp">' +
          (m.venue === 'H' ? 'дома' : 'в гостях') + ' · ' + esc(m.opponent && m.opponent.name) + '</span>' +
          '<span class="ml-meta">' + fmtDate(m.date) + ' · ' + esc(m.competition || '') + '</span></div></li>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — следующие матчи</h3><ul class="list">' + items + '</ul></div>';
    }
    return '<section class="result-section"><h2 class="section-title">Следующие 5 матчей</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  function renderLeagueTable(a, b) {
    function panel(team, cls) {
      var tb = team.table;
      if (!tb || !tb.rows || !tb.rows.length) {
        return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — турнирная таблица</h3><p class="kv">Нет данных о турнирной таблице.</p></div>';
      }
      var rows = tb.rows.map(function (r) {
        var mine = String(r.teamId) === String(team.id);
        return '<tr class="' + (mine ? 'me' : '') + '"><td>' + esc(r.rank) + '</td><td class="tl">' + esc(teamRuName(r.team, '', r.teamId)) + '</td>' +
          '<td>' + esc(r.played) + '</td><td>' + esc(r.wins) + '</td><td>' + esc(r.draws) + '</td><td>' + esc(r.losses) + '</td>' +
          '<td>' + esc(r.goals) + '</td><td>' + esc(r.diff) + '</td><td><b>' + esc(r.points) + '</b></td></tr>';
      }).join('');
      return '<div class="panel ' + cls + '"><h3>' + esc(team.name) + ' — ' + esc(tb.leagueName || 'Турнирная таблица') + '</h3>' +
        '<div class="table-wrap league-wrap"><table class="league-table"><thead><tr>' +
        '<th>#</th><th class="tl">Команда</th><th>И</th><th>В</th><th>Н</th><th>П</th><th>Голы</th><th>±</th><th>О</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
    }
    return '<section class="result-section"><h2 class="section-title">Турнирная таблица</h2>' +
      '<div class="two-col">' + panel(a, 'team-a') + panel(b, 'team-b') + '</div></section>';
  }

  // Быстрый предварительный прогноз: показывается сразу, до загрузки полных данных.
  function renderFast(resultsEl, data) {
    var m = data.match;
    var a = data.teams.a;
    var b = data.teams.b;
    var html = '<div class="result-section match-banner">' +
      '<div class="mb-main"><div class="mb-teams"><div class="mb-team"><span class="mb-logo-wrap">' + (m.homeBadge ? '<img class="mb-logo" src="' + esc(m.homeBadge) + '" alt="">' : '<span class="mb-logo logo-fallback">⚽</span>') + '</span><span class="mb-name">' + esc(teamRuName(m.homeName)) + '</span></div>' +
      '<span class="mb-vs">VS</span>' +
      '<div class="mb-team"><span class="mb-logo-wrap">' + (m.awayBadge ? '<img class="mb-logo" src="' + esc(m.awayBadge) + '" alt="">' : '<span class="mb-logo logo-fallback">⚽</span>') + '</span><span class="mb-name">' + esc(m.awayName) + '</span></div></div>' +
      '<div class="m-meta">' + (m.found ? fmtDate(m.date) + (m.competition ? ' · ' + esc(m.competition) : '') : 'Матч в календаре не найден — прогноз условный') + '</div></div>' +
      '<span class="badge">' + (m.found ? 'Ближайший матч' : 'Календарь не найден') + '</span></div>';
    var pred = data.prediction;
    if (pred) {
      html += '<section class="result-section"><h2 class="section-title">Быстрый прогноз (развёрнутые данные загружаются…)</h2>' +
        '<div class="card" style="padding:16px">' +
        '<div class="pred-grid">';
      ['homeWin', 'draw', 'awayWin'].forEach(function (k) {
        var x = pred.outcomes[k];
        html += '<div class="pred-card"><div class="pc-label">' + esc(x.label) + '</div><div class="pc-value">' + esc(x.percent) + '%</div><div class="pc-odds">коэф. <b>' + (x.odds != null ? esc(x.odds) : '—') + '</b></div></div>';
      });
      html += '</div><p class="disclaimer">Предварительный расчёт по последним матчам и травмам. Полный анализ (составы, трофеи, слухи, таблицы) загружается дальше.</p></div></section>';
    }
    resultsEl.innerHTML = html;
  }

  function renderResults(data) {
    var a = data.teams.a;
    var b = data.teams.b;
    var m = data.match;

    var html = '';

    var homeLogo = m.homeBadge
      ? '<img class="mb-logo" src="' + esc(m.homeBadge) + '" alt="' + esc(m.homeName) + '">'
      : '<span class="mb-logo logo-fallback">⚽</span>';
    var awayLogo = m.awayBadge
      ? '<img class="mb-logo" src="' + esc(m.awayBadge) + '" alt="' + esc(m.awayName) + '">'
      : '<span class="mb-logo logo-fallback">⚽</span>';
    var hasScore = m.found && m.played && m.homeScore != null && m.awayScore != null;
    var teamsRow = '<div class="mb-teams">' +
      '<div class="mb-team"><span class="mb-logo-wrap">' + homeLogo + '</span><span class="mb-name">' + esc(m.homeName) + '</span></div>' +
      '<span class="mb-vs">' + (hasScore ? esc(m.homeScore) + ':' + esc(m.awayScore) : 'VS') + '</span>' +
      '<div class="mb-team"><span class="mb-logo-wrap">' + awayLogo + '</span><span class="mb-name">' + esc(teamRuName(m.awayName)) + '</span></div>' +
      '</div>';
    var metaText = m.found
      ? fmtDate(m.date) + (m.competition ? ' · ' + esc(m.competition) : '') + (hasScore ? ' · матч сыгран' : '')
      : 'Очный матч не найден в календаре. Прогноз построен при условии, что ' + esc(m.homeName) + ' играет дома.';
    var badgeText = !m.found ? 'Календарь не найден' : (hasScore ? 'Сыгран' : (m.isToday ? 'Сегодня' : 'Ближайший матч'));
    html += '<div class="result-section match-banner">' +
      '<div class="mb-main">' + teamsRow + '<div class="m-meta">' + metaText + '</div></div>' +
      '<span class="badge">' + badgeText + '</span></div>';

    html += renderSquadValue(a, b);
    html += renderTrophies(a, b);

    html += '<section class="result-section">' +
      '<h2 class="section-title">Сравнительная таблица</h2>' +
      '<div class="table-wrap"><table class="compare"><thead><tr>' +
      '<th>Показатель</th><th class="team-col">' + esc(a.name) + '</th><th class="team-col">' + esc(b.name) + '</th>' +
      '</tr></thead><tbody>';

    (data.comparison || []).forEach(function (row) {
      var isForm = String(row.label || '').indexOf('Форма') === 0;
      var homeHtml = isForm ? formBadges(row.home) : esc(row.home);
      var awayHtml = isForm ? formBadges(row.away) : esc(row.away);
      var clsA = row.better === 'home' ? 'adv' : '';
      var clsB = row.better === 'away' ? 'adv-away' : '';
      html += '<tr><td>' + esc(row.label) + '</td><td class="' + clsA + '">' + homeHtml + '</td><td class="' + clsB + '">' + awayHtml + '</td></tr>';
    });

    html += '</tbody></table></div></section>';

    html += '<section class="result-section">' +
      '<h2 class="section-title">Травмы и дисквалификации</h2>' +
      '<div class="two-col">' + renderInjuries(a, 'team-a') + renderInjuries(b, 'team-b') + '</div></section>';

    html += renderPrediction(data.prediction);

    html += renderRumors(a, b);
    html += renderSquad(a, b);

    html += '<section class="result-section">' +
      '<h2 class="section-title">Последние матчи</h2>' +
      '<div class="two-col">' + renderMatches(a, 'team-a') + renderMatches(b, 'team-b') + '</div></section>';

    html += renderNextMatches(a, b);
    html += renderLeagueTable(a, b);
    html += renderH2H(data.h2h, a, b);
    html += renderSeasonStats(a, b);
    html += renderTopPlayers(a, b);
    html += renderKeyInjuries(a, b);

    var warnings = (data.meta && data.meta.warnings) || [];
    if (warnings.length) {
      html += '<div class="warn-list"><b>Примечания к данным:</b><ul>' +
        warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>';
    }

    html += '<p class="disclaimer" style="margin-top:12px">Обновлено: ' + esc(fmtDateTime(data.meta.generatedAt)) +
      '. Источники: ' + esc((data.meta.sources || []).join(', ')) + '.</p>';

    resultsEl.innerHTML = html;
  }

  analyzeBtn.addEventListener('click', function () {
    if (!state.a || !state.b) {
      setStatus('Выберите две команды из списка (начните вводить название — например, «Арсенал»).', 'error');
      return;
    }
    analyzeBtn.disabled = true;
    setStatus('<span class="spinner"></span>Загружаю данные…', '');
    resultsEl.innerHTML = '';

    var slowTimer = setTimeout(function () {
      if (analyzeBtn.disabled) {
        setStatus('<span class="spinner"></span>Всё ещё загружаю данные с Transfermarkt… Если долго нет ответа, проверьте интернет и попробуйте ещё раз.', '');
      }
    }, 15000);

    var params = new URLSearchParams();
    var prefixes = ['home', 'away'];
    var slots = ['a', 'b'];
    for (var i = 0; i < 2; i++) {
      var t = state[slots[i]];
      var p = prefixes[i];
      params.set(p + 'Id', t.id);
      params.set(p + 'Name', t.name);
      params.set(p + 'Slug', t.slug || '');
      params.set(p + 'Source', t.source || 'tm');
      params.set(p + 'Badge', t.badge || '');
    }
    var qs = params.toString();

    // Этап 1: быстрый предварительный прогноз — показываем сразу.
    fetchRetry('/api/analysis?' + qs + '&fast=1', { attempts: 2, timeoutMs: 12000 })
      .then(function (res) {
        if (res && res.ok) {
          renderFast(resultsEl, res);
          resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setStatus('<span class="spinner"></span>Предварительный прогноз готов. Загружаю составы, трофеи, слухи и таблицы… Если долго нет ответа — проверьте интернет.', '');
        }
      })
      .catch(function () { /* переходим к полному запросу */ })
      .then(function () {
        // Этап 2: полный анализ.
        return fetchRetry('/api/analysis?' + qs, { attempts: 3, timeoutMs: 15000 })
          .then(function (res) {
            if (!res.ok) throw new Error(res.error || 'Ошибка анализа');
            setStatus('');
            renderResults(res);
            resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            try { savePrediction(res); } catch (e) {}
          });
      })
      .catch(function (err) {
        var msg = String((err && err.message) || err || '');
        if (/abort|timeout|Failed to fetch|NetworkError|network/i.test(msg) || err.name === 'AbortError') {
          msg = 'сеть не ответила или запрос прервался. Проверьте интернет и попробуйте ещё раз';
        }
        setStatus('Не удалось выполнить анализ: ' + esc(msg) + '. Попробуйте ещё раз — источники иногда ограничивают частые запросы.', 'error');
      })
      .finally(function () {
        clearTimeout(slowTimer);
        analyzeBtn.disabled = false;
      });
  });


  // Вкладка «Аналитика ставок»: собственные прогнозы против реальных результатов
  var BETS_KEY = 'football_predictions_v1';

  function loadPredictions() {
    try { var raw = localStorage.getItem(BETS_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
  }
  function storePredictions(list) {
    try { localStorage.setItem(BETS_KEY, JSON.stringify(list.slice(-200))); } catch (e) {}
  }
  function savePrediction(res) {
    if (!res || !res.match || !res.teams || !res.prediction) return;
    var m = res.match;
    var p = res.prediction;
    if (!m.found || !m.date) return; // без даты матча не проверить результат
    var key = String(m.homeId) + '|' + String(m.awayId) + '|' + m.date;
    var list = loadPredictions();
    for (var i = 0; i < list.length; i++) { if (list[i].key === key) { list.splice(i, 1); break; } }
    list.push({
      key: key,
      date: m.date,
      competition: m.competition || '',
      home: { id: String(m.homeId), slug: (res.teams && (String(res.teams.a.id) === String(m.homeId) ? res.teams.a.slug : res.teams.b.slug)) || m.homeSlug || '', name: m.homeName },
      away: { id: String(m.awayId), slug: (res.teams && (String(res.teams.a.id) === String(m.awayId) ? res.teams.a.slug : res.teams.b.slug)) || m.awaySlug || '', name: m.awayName },
      pred: {
        homeWin: p.outcomes && p.outcomes.homeWin ? p.outcomes.homeWin.percent : null,
        draw: p.outcomes && p.outcomes.draw ? p.outcomes.draw.percent : null,
        awayWin: p.outcomes && p.outcomes.awayWin ? p.outcomes.awayWin.percent : null,
        over25: p.totals && p.totals.over25 ? p.totals.over25.percent : null,
        btts: p.bothToScore && p.bothToScore.yes ? p.bothToScore.yes.percent : null,
        topScore: p.topScores && p.topScores[0] ? p.topScores[0].score : null,
        expectedGoals: p.expectedGoals ? p.expectedGoals : null
      },
      savedAt: new Date().toISOString(),
      result: null
    });
    storePredictions(list);
  }

  function moscowTodayStr() {
    var now = new Date();
    var msk = new Date(now.getTime() + 2 * 3600 * 1000);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return msk.getUTCFullYear() + '-' + pad(msk.getUTCMonth() + 1) + '-' + pad(msk.getUTCDate());
  }

  function predictionHits(p) {
    var pred = p.pred || {};
    var res = p.result || {};
    var hits = [];
    // исход: выбираем максимальную вероятность
    var outcomes = { home: pred.homeWin, draw: pred.draw, away: pred.awayWin };
    var best = 'home', bestV = -1;
    ['home', 'draw', 'away'].forEach(function (k) { if (outcomes[k] > bestV) { bestV = outcomes[k]; best = k; } });
    var prob = outcomes[best] || 0;
    var hit = res.outcome === best;
    hits.push({ name: 'Исход', pick: best === 'home' ? 'Победа ' + p.home.name : best === 'away' ? 'Победа ' + p.away.name : 'Ничья', prob: prob, hit: hit });
    // тотал
    if (pred.over25 != null) {
      var overHit = pred.over25 >= 50 ? res.over25 : !res.over25;
      hits.push({ name: 'Тотал 2.5', pick: pred.over25 >= 50 ? 'ТБ 2.5' : 'ТМ 2.5', prob: Math.max(pred.over25, 100 - pred.over25), hit: overHit });
    }
    // обе забьют
    if (pred.btts != null) {
      var bttsHit = pred.btts >= 50 ? res.btts : !res.btts;
      hits.push({ name: 'Обе забьют', pick: pred.btts >= 50 ? 'Да' : 'Нет', prob: Math.max(pred.btts, 100 - pred.btts), hit: bttsHit });
    }
    return hits;
  }

﻿  // ---------- «Аналитика ставок»: ежедневные прогнозы сайта + выпадающий список дат ----------
  var betsState = { dates: [], date: '', serverList: [], allPredictions: [], loading: false, loadedOnce: false };

  // Локальная история прогнозов (переживает перезапуски/деплои сервера)
  var BETS_CACHE_KEY = 'football_bets_cache_v1';

  function loadBetsCache() {
    try { var raw = localStorage.getItem(BETS_CACHE_KEY); return raw ? JSON.parse(raw) : {}; } catch (e) { return {}; }
  }
  function saveBetsCache(map) {
    try { localStorage.setItem(BETS_CACHE_KEY, JSON.stringify(map)); } catch (e) {}
  }
  function cacheBetsPredictions(list) {
    if (!list || !list.length) return;
    var cache = loadBetsCache();
    list.forEach(function (p) {
      if (!p || !p.key) return;
      cache[p.key] = p;
    });
    // ограничим размер (последние 500)
    var keys = Object.keys(cache);
    if (keys.length > 500) {
      keys.sort();
      var drop = keys.slice(0, keys.length - 500);
      drop.forEach(function (k) { delete cache[k]; });
    }
    saveBetsCache(cache);
  }
  function cachedPredictionsForDate(dateStr) {
    var cache = loadBetsCache();
    var out = [];
    Object.keys(cache).forEach(function (k) {
      var p = cache[k];
      if (p && p.date === dateStr) out.push(p);
    });
    return out;
  }
  function cachedDates() {
    var cache = loadBetsCache();
    var set = {};
    Object.keys(cache).forEach(function (k) { if (cache[k] && cache[k].date) set[cache[k].date] = 1; });
    return Object.keys(set).sort().reverse();
  }

  function loadServerBets(dateStr, cb) {
    var url = '/api/bets' + (dateStr ? ('?date=' + encodeURIComponent(dateStr)) : '');
    fetchTimeout(url, 30000).then(readJson).then(function (r) {
      if (r && r.ok) {
        betsState.dates = r.dates || [];
        if (r.date) {
          betsState.date = r.date;
          // если сервер не дал прогнозов на эту дату — берём из локального кэша
          if (!betsState.serverList.length) {
            var cached = cachedPredictionsForDate(r.date);
            if (cached.length) betsState.serverList = cached;
          }
        } else if (!betsState.date) {
          var td = moscowTodayStr();
          betsState.date = betsState.dates.indexOf(td) >= 0 ? td : (betsState.dates[0] || td);
        }
        betsState.serverList = r.predictions || [];
        cacheBetsPredictions(r.predictions || []);
        // allPredictions храним только из запроса без date (все даты)
        if (!r.date) betsState.allPredictions = r.predictions || [];
        // объединяем с локальным кэшем (не теряем прошлые даты)
        betsState.dates = (betsState.dates || []).concat(cachedDates()).filter(function (d, i, arr) { return arr.indexOf(d) === i; }).sort().reverse();
        if (!r.date) {
          try {
            var td = moscowTodayStr();
            var todayList = (r.predictions || []).filter(function (x) { return x.date === td; });
            if (todayList.length && typeof notifyPredictionsReady === 'function') notifyPredictionsReady(todayList);
          } catch (e) {}
        }
        if (cb) cb(true);
      } else if (cb) cb(false);
    }).catch(function () { if (cb) cb(false); });
  }

  // Статистика по всем датам (для таблицы точности)
  function betsPerDateStats(list) {
    var byDate = {};
    (list || []).forEach(function (p) {
      if (!p || !p.date) return;
      var d = byDate[p.date] || (byDate[p.date] = { date: p.date, total: 0, resolved: 0, outcomeHit: 0, overHit: 0, overTotal: 0, bttsHit: 0, bttsTotal: 0, allHit: 0, allTotal: 0 });
      d.total++;
      if (p.result && p.result.found) {
        d.resolved++;
        var hits = predictionHits(p);
        hits.forEach(function (h) {
          if (h.name === 'Исход') { if (h.hit) d.outcomeHit++; }
          if (h.name === 'Тотал 2.5') { d.overTotal++; if (h.hit) d.overHit++; }
          if (h.name === 'Обе забьют') { d.bttsTotal++; if (h.hit) d.bttsHit++; }
          d.allTotal++; if (h.hit) d.allHit++;
        });
      }
    });
    return Object.keys(byDate).sort().reverse().map(function (k) { return byDate[k]; });
  }

  // «Прогноз дня» — самый уверенный матч (по наибольшей вероятности исхода) среди будущих/сегодняшних
  function bestOfDay(list) {
    var best = null;
    (list || []).forEach(function (p) {
      if (!p || !p.pred || (p.result && p.result.found)) return;
      var pr = p.pred;
      var vals = [pr.homeWin, pr.draw, pr.awayWin].filter(function (x) { return x != null; });
      if (!vals.length) return;
      var maxV = Math.max.apply(null, vals);
      if (!best || maxV > best.maxV) best = { p: p, maxV: maxV, pick: maxV === pr.homeWin ? 'П1' : (maxV === pr.awayWin ? 'П2' : 'Н') };
    });
    return best;
  }

  // «Лучшие совпадения» — прогнозы с результатом и попаданием по исходу
  function topHits(list, n) {
    var arr = [];
    (list || []).forEach(function (p) {
      if (!p || !p.result || !p.result.found) return;
      var hits = predictionHits(p);
      var out = hits.filter(function (h) { return h.name === 'Исход'; })[0];
      if (out && out.hit) arr.push({ p: p, prob: out.prob || 0 });
    });
    arr.sort(function (a, b) { return b.prob - a.prob; });
    return arr.slice(0, n || 3);
  }

  function buildBetsInsights(list, sel) {
    var html = '';
    // «Прогноз дня» — по будущим/сегодняшним из выбранной даты
    var b = bestOfDay((list || []).filter(function (p) { return p.date === sel; }));
    if (b) {
      var p = b.p, pr = p.pred || {};
      html += '<div class="bets-insight">' +
        '<span class="bi-title">Прогноз дня</span> — <b>' + esc(p.home.name) + ' vs ' + esc(p.away.name) + '</b>' +
        ' · ' + esc(fmtDateShort(p.date)) + ' · ' + esc(b.pick) + ' <b>' + esc(b.maxV) + '%</b>' +
        '<span class="bi-sub">П1 ' + esc(pr.homeWin) + '% / Н ' + esc(pr.draw) + '% / П2 ' + esc(pr.awayWin) + '%</span>' +
        '</div>';
    }
    // «Лучшие совпадения» — по всей истории (из всех дат, переданных list)
    var top = topHits(list, 3);
    if (top.length) {
      html += '<div class="bets-insight">' +
        '<span class="bi-title">Лучшие совпадения</span>';
      top.forEach(function (x) {
        var q = x.p;
        html += '<div class="bi-row">' + esc(fmtDateShort(q.date)) + ' — ' + esc(q.home.name) + ' vs ' + esc(q.away.name) +
          ' · прогноз ' + esc(x.prob) + '% · <b>' + esc(q.result.homeScore) + ':' + esc(q.result.awayScore) + '</b></div>';
      });
      html += '</div>';
    }
    return html;
  }

  function buildBetsAccuracyByLeague(list) {
    var byLeague = {};
    (list || []).forEach(function (p) {
      if (!p || !p.date) return;
      var lg = p.competition || 'Другое';
      var d = byLeague[lg] || (byLeague[lg] = { league: lg, resolved: 0, outcomeHit: 0, overTotal: 0, overHit: 0, bttsTotal: 0, bttsHit: 0 });
      if (p.result && p.result.found) {
        d.resolved++;
        var hits = predictionHits(p);
        hits.forEach(function (h) {
          if (h.name === 'Исход') { if (h.hit) d.outcomeHit++; }
          if (h.name === 'Тотал 2.5') { d.overTotal++; if (h.hit) d.overHit++; }
          if (h.name === 'Обе забьют') { d.bttsTotal++; if (h.hit) d.bttsHit++; }
        });
      }
    });
    var rows = Object.keys(byLeague).map(function (k) { return byLeague[k]; })
      .filter(function (d) { return d.resolved > 0; })
      .sort(function (x, y) { return y.resolved - x.resolved; });
    if (!rows.length) return '';
    var html = '<div class="bets-history"><h3 class="section-title">Точность по лигам</h3><div class="table-wrap"><table class="compare"><thead><tr>' +
      '<th>Лига</th><th>С рез.</th><th>Исход</th><th>ТБ2.5</th><th>ОЗ</th></tr></thead><tbody>';
    rows.forEach(function (d) {
      html += '<tr><td class="tl">' + esc(d.league) + '</td><td>' + esc(d.resolved) + '</td>' +
        '<td>' + (d.resolved ? Math.round((d.outcomeHit / d.resolved) * 100) + '%' : '—') + '</td>' +
        '<td>' + (d.overTotal ? Math.round((d.overHit / d.overTotal) * 100) + '%' : '—') + '</td>' +
        '<td>' + (d.bttsTotal ? Math.round((d.bttsHit / d.bttsTotal) * 100) + '%' : '—') + '</td></tr>';
    });
    html += '</tbody></table></div></div>';
    return html;
  }

  function buildBetsHistory(currentSel) {
    var all = mergeBetsLists(loadPredictions(), fixturesStatsSource()).concat();
    var stats = betsPerDateStats(all);
    if (!stats.length) return '';
    var hasResolved = stats.some(function (s) { return s.resolved > 0; });
    if (!hasResolved) return '';
    var rows = '';
    stats.forEach(function (s) {
      if (!s.resolved) return;
      rows += '<tr' + (s.date === currentSel ? ' class="cur"' : '') + '>' +
        '<td>' + esc(fmtDateShort(s.date)) + '</td>' +
        '<td>' + esc(s.total) + '</td>' +
        '<td>' + esc(s.resolved) + '</td>' +
        '<td>' + (s.resolved ? Math.round((s.outcomeHit / s.resolved) * 100) + '%' : '—') + '</td>' +
        '<td>' + (s.overTotal ? Math.round((s.overHit / s.overTotal) * 100) + '%' : '—') + '</td>' +
        '<td>' + (s.bttsTotal ? Math.round((s.bttsHit / s.bttsTotal) * 100) + '%' : '—') + '</td>' +
        '<td>' + (s.allTotal ? Math.round((s.allHit / s.allTotal) * 100) + '%' : '—') + '</td>' +
        '</tr>';
    });
    return '<div class="bets-history"><h3 class="section-title">Точность по дням</h3>' +
      '<div class="table-wrap"><table class="compare"><thead><tr>' +
      '<th>Дата</th><th>Прогнозов</th><th>С рез.</th><th>Исход</th><th>ТБ2.5</th><th>ОЗ</th><th>Все</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  // Все прогнозы (с сервера + локальные) для истории
  function fixturesStatsSource() {
    return betsState.allPredictions || [];
  }

  // Раскрытие 10 прогнозов в строке «Аналитики ставок»
  function toggleBetPredictions(btn) {
    var row = btn.closest('.bet-row');
    if (!row) return;
    var existing = row.querySelector('.bet-pred-panel');
    if (existing) {
      existing.parentNode.removeChild(existing);
      btn.setAttribute('aria-expanded', 'false');
      return;
    }
    var key = btn.getAttribute('data-bet-key');
    var p = null;
    var list = (betsState.currentList || []).concat(mergeBetsLists(loadPredictions(), betsState.allPredictions || []));
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].key === key) { p = list[i]; break; } }
    if (!p) return;
    var items = buildTenPredictions(p.pred);
    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'bet-pred-panel';
      empty.innerHTML = '<div class="fx-pred-item"><span>Прогноз недоступен</span></div>';
      row.appendChild(empty);
      btn.setAttribute('aria-expanded', 'true');
      return;
    }
    var panel = document.createElement('div');
    panel.className = 'bet-pred-panel';
    var html = '';
    items.forEach(function (it) {
      html += '<div class="fx-pred-item"><span>' + esc(it.label) + '</span><b>' + esc(it.val) + '</b></div>';
    });
    panel.innerHTML = html;
    row.appendChild(panel);
    btn.setAttribute('aria-expanded', 'true');
  }

  // ---------- Свой календарь для выбора даты (даты с матчами — красные) ----------
  var betsCalendarMonth = null;   // { y, m } (m 0-11)
  var betsDatesWithMatches = null; // Set ISO-дат, где есть матчи

  function ensureDatesWithMatches(cb) {
    if (betsDatesWithMatches) { if (cb) cb(); return; }
    fetchTimeout('/api/fixtures?limit=200&includePast=1', 25000).then(readJson).then(function (r) {
      var set = {};
      if (r && r.ok && r.fixtures) {
        r.fixtures.forEach(function (f) {
          var iso = ddmmyyyyToISOStore(f.originalDate || f.date);
          if (iso) set[iso] = 1;
        });
      }
      // добавим также даты из кэша прогнозов
      (cachedDates() || []).forEach(function (d) { set[d] = 1; });
      (betsState.dates || []).forEach(function (d) { set[d] = 1; });
      betsDatesWithMatches = set;
      if (cb) cb();
    }).catch(function () {
      var set = {};
      (cachedDates() || []).forEach(function (d) { set[d] = 1; });
      (betsState.dates || []).forEach(function (d) { set[d] = 1; });
      betsDatesWithMatches = set;
      if (cb) cb();
    });
  }

  function openBetsCalendar(host, goDate) {
    var existing = host.querySelector('.bets-cal');
    if (existing) { existing.parentNode.removeChild(existing); return; }
    ensureDatesWithMatches(function () {
      var sel = betsState.date || moscowTodayStr();
      var parts = String(sel).split('-');
      if (!betsCalendarMonth) betsCalendarMonth = { y: Number(parts[0]) || 2027, m: (Number(parts[1]) || 1) - 1 };
      renderBetsCalendar(host, goDate);
    });
  }

  function renderBetsCalendar(host, goDate) {
    var old = host.querySelector('.bets-cal');
    if (old) old.parentNode.removeChild(old);
    var y = betsCalendarMonth.y, m = betsCalendarMonth.m;
    var first = new Date(Date.UTC(y, m, 1));
    var startDow = (first.getUTCDay() + 6) % 7; // пн=0
    var daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var todayIso = moscowTodayStr();
    var sel = betsState.date || todayIso;
    var monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    var dow = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

    var html = '<div class="bets-cal">' +
      '<div class="bc-head"><button type="button" class="bc-nav" data-dir="-1">‹</button>' +
      '<span class="bc-title">' + monthNames[m] + ' ' + y + '</span>' +
      '<button type="button" class="bc-nav" data-dir="1">›</button></div>' +
      '<div class="bc-grid bc-dow">' + dow.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="bc-grid">';
    for (var i = 0; i < startDow; i++) html += '<span class="bc-empty"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      var cls = 'bc-day';
      if (iso === todayIso) cls += ' today';
      if (iso === sel) cls += ' selected';
      var hasMatch = betsDatesWithMatches && betsDatesWithMatches[iso];
      if (hasMatch) cls += ' has-match';
      html += '<button type="button" class="' + cls + '" data-iso="' + iso + '">' + d + '</button>';
    }
    html += '</div></div>';

    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    var cal = wrap.firstChild;
    var btn = host.querySelector('#bets-date-btn');
    if (btn && btn.parentNode) btn.parentNode.insertBefore(cal, btn.nextSibling);
    else host.appendChild(cal);

    cal.querySelectorAll('.bc-nav').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var dir = Number(this.getAttribute('data-dir'));
        var nm = betsCalendarMonth.m + dir;
        var ny = betsCalendarMonth.y;
        if (nm < 0) { nm = 11; ny--; } else if (nm > 11) { nm = 0; ny++; }
        betsCalendarMonth = { y: ny, m: nm };
        renderBetsCalendar(host, goDate);
      });
    });
    cal.querySelectorAll('.bc-day').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var iso = this.getAttribute('data-iso');
        cal.parentNode.removeChild(cal);
        goDate(iso);
      });
    });
  }

  function closeBetsCalendar(host) {
    var old = host && host.querySelector('.bets-cal');
    if (old) old.parentNode.removeChild(old);
  }

  function renderBets() {
    var host = document.getElementById('panel-bets');
    if (!host) return;
    var today = moscowTodayStr();
    var sel = betsState.date || (betsState.dates[0] || today);

    function build(list) {
      list = (list || []).filter(function (p) { return p && p.date === sel; });
      list.sort(function (a, b) { return (a.date < b.date ? 1 : a.date > b.date ? -1 : 0); });
      var summary = { total: 0, resolved: 0, outcomeHit: 0, overHit: 0, overTotal: 0, bttsHit: 0, bttsTotal: 0, allHit: 0, allTotal: 0 };
      var rows = '';
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        summary.total++;
        var isPast = p.date < today;
        var pred = p.pred || {};
        var predText = (pred.homeWin != null ? (p.home.name + ' ' + pred.homeWin + '% / Н ' + pred.draw + '% / ' + p.away.name + ' ' + pred.awayWin + '%') : '') +
          (pred.over25 != null ? ' · ТБ2.5 ' + pred.over25 + '%' : '') +
          (pred.btts != null ? ' · ОЗ ' + pred.btts + '%' : '');
        var resText = '';
        var hitsHtml = '';
        if (p.result && p.result.found) {
          resText = p.result.homeScore + ':' + p.result.awayScore;
          var hits = predictionHits(p);
          summary.resolved++;
          hits.forEach(function (h) {
            if (h.name === 'Исход') { if (h.hit) summary.outcomeHit++; }
            if (h.name === 'Тотал 2.5') { summary.overTotal++; if (h.hit) summary.overHit++; }
            if (h.name === 'Обе забьют') { summary.bttsTotal++; if (h.hit) summary.bttsHit++; }
            summary.allTotal++; if (h.hit) summary.allHit++;
            hitsHtml += '<span class="hit-chip ' + (h.hit ? 'hit' : 'miss') + '">' + esc(h.name) + ': ' + esc(h.pick) + ' — ' + (h.hit ? '✓' : '✗') + ' (' + esc(h.prob) + '%)</span>';
          });
        } else if (isPast) {
          resText = 'нет результата';
        } else {
          resText = 'ожидает';
        }
        rows += '<div class="bet-row">' +
          '<div class="bet-head"><b>' + esc(p.date) + '</b> — ' + esc(teamRuName(p.home.name, p.home.slug, p.home.id)) + ' vs ' + esc(teamRuName(p.away.name, p.away.slug, p.away.id)) + (p.competition ? ' · ' + esc(p.competition) : '') + ' <span class="badge bet-res">' + esc(resText) + '</span>' +
          ' <button type="button" class="bet-pred-toggle" data-bet-key="' + esc(p.key) + '" aria-expanded="false" title="Показать 10 прогнозов">▼</button></div>' +
          '<div class="bet-pred">Прогноз: ' + esc(predText) + '</div>' +
          (hitsHtml ? '<div class="bet-hits">' + hitsHtml + '</div>' : '') +
          '</div>';
      }
      function pctStr(n, d) { return d ? Math.round((n / d) * 100) + '%' : '—'; }

      // быстрые даты-подсказки (дни с прогнозами)
      var chips = '';
      var dd = betsState.dates.slice();
      dd.forEach(function (d) {
        chips += '<button type="button" class="bets-date-chip' + (d === sel ? ' active' : '') + '" data-date="' + esc(d) + '">' + esc(fmtDateShort(d)) + '</button>';
      });

      var card = '<section class="card empty-panel">' +
        '<h2 class="section-title">Аналитика ставок</h2>' +
        '<p class="kv">Прогнозы на каждый день создаются автоматически (сегодня и завтра). Прошедшие матчи сохраняются с результатами и статистикой попаданий.</p>' +
        '<div class="fx-filters">' +
        '<label class="kv" for="bets-date">Дата:</label>' +
        '<button type="button" id="bets-date-btn" class="fx-input bets-date-btn" title="Выбрать дату">' + esc(fmtDateShort(sel)) + ' ▾</button>' +
        '<button type="button" class="bets-date-today" id="bets-date-today">Сегодня</button>' +
        (chips ? '<span class="bets-date-chips">' + chips + '</span>' : '') +
        '</div>' +
        '<div class="bets-summary">' +
        '<span>Всего прогнозов: <b>' + summary.total + '</b></span>' +
        '<span>С результатом: <b>' + summary.resolved + '</b></span>' +
        '<span>Исход: <b>' + pctStr(summary.outcomeHit, summary.resolved) + '</b></span>' +
        '<span>Тотал 2.5: <b>' + pctStr(summary.overHit, summary.overTotal) + '</b></span>' +
        '<span>Обе забьют: <b>' + pctStr(summary.bttsHit, summary.bttsTotal) + '</b></span>' +
        '<span>Все попадания: <b>' + pctStr(summary.allHit, summary.allTotal) + '</b></span>' +
        '</div>' +
        buildBetsInsights(list, sel) +
        (rows || '<p class="kv">На эту дату прогнозов пока нет. Выберите другую дату или откройте вкладку «Информация».</p>') +
        buildBetsHistory(sel) +
        buildBetsAccuracyByLeague(list) +
        '</section>';
      host.innerHTML = card;

      function goDate(d) {
        if (!d) return;
        betsState.date = d;
        loadServerBets(d, function () {
          try { renderBets(); } catch (e) {}
        });
      }
      var dateBtn = host.querySelector('#bets-date-btn');
      if (dateBtn) dateBtn.addEventListener('click', function () { openBetsCalendar(host, goDate); });
      var todayBtn = host.querySelector('#bets-date-today');
      if (todayBtn) todayBtn.addEventListener('click', function () { goDate(moscowTodayStr()); });
      var chipsEl = host.querySelectorAll('.bets-date-chip');
      for (var ci = 0; ci < chipsEl.length; ci++) {
        chipsEl[ci].addEventListener('click', function () { goDate(this.getAttribute('data-date')); });
      }

      host.querySelectorAll('.bet-pred-toggle').forEach(function (btn) {
        btn.addEventListener('click', function () { toggleBetPredictions(btn); });
      });
      // сохраним текущий список для раскрытия
      betsState.currentList = list;

      // показать локальные (сделанные вручную) прогнозы, которых нет в серверном списке
      // сервер отвечает за автопрогнозы; локальные объединены в list до вызова build()
    }

    function renderBetsFromServer(serverList) {
      var merged = mergeBetsLists(loadPredictions(), serverList);
      build(merged);
      fetchMissingResults(merged);
    }

    if (!betsState.loadedOnce) {
      betsState.loadedOnce = true;
      // первый раз — полный список (все даты) для истории точности
      loadServerBets('', function () {
        var merged = mergeBetsLists(loadPredictions(), betsState.allPredictions);
        build(merged);
        fetchMissingResults(merged);
      });
    } else {
      var merged = mergeBetsLists(loadPredictions(), betsState.serverList);
      build(merged);
    }
  }

  function mergeBetsLists(localList, serverList) {
    var byKey = {};
    var out = [];
    (localList || []).forEach(function (p) { if (p && p.key) { byKey[p.key] = p; out.push(p); } });
    (serverList || []).forEach(function (p) {
      if (!p || !p.key) return;
      if (byKey[p.key]) {
        // сервер может дать результат, локально результат мог отсутствовать
        if (p.result && p.result.found && !(byKey[p.key].result && byKey[p.key].result.found)) byKey[p.key].result = p.result;
      } else {
        byKey[p.key] = p; out.push(p);
      }
    });
    return out;
  }

  function fetchMissingResults(list) {
    var today = moscowTodayStr();
    var changed = false;
    list.forEach(function (p, i) {
      if (!p || !p.date || !p.home || !p.away) return;
      if (p.result && p.result.found) return;
      if (p.date >= today) return;
      var url = '/api/result?id=' + encodeURIComponent(p.home.id) + '&slug=' + encodeURIComponent(p.home.slug || '') +
        '&opponentId=' + encodeURIComponent(p.away.id) + '&opponentName=' + encodeURIComponent(p.away.name) + '&date=' + encodeURIComponent(p.date);
      fetchTimeout(url, 15000).then(readJson).then(function (r) {
        if (r && r.ok && r.found) {
          p.result = r;
          if (!p._local) {
            var all = loadPredictions();
            for (var k = 0; k < all.length; k++) { if (all[k].key === p.key) { all[k].result = r; break; } }
            storePredictions(all);
          }
          if (!renderBets._busy) { renderBets._busy = true; setTimeout(function () { renderBets._busy = false; try { renderBets(); } catch (e) {} }, 50); }
        }
      }).catch(function () {});
    });
  }

  function fmtDateShort(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    return m[3] + '.' + m[2] + '.' + m[1];
  }


  // Вкладка «Футбольные матчи»: ближайшие матчи с расписанием + фильтры
  var fixturesAll = null;
  var fixturesFilter = { period: 'week', league: '', team: '', confident: false, date: '' };
  var fixturesPreds = null;      // key -> pred, из /api/bets
  var fixturesPredsLoading = false;

  // Состояние вкладки «Футбольные матчи (еврокубки)»
  var fixturesAllEuro = null;
  var fixturesAllNational = null;
  var fixturesFilterEuro = { period: 'week', league: '', team: '', confident: false, date: '' };
  var fixturesFilterNational = { period: 'week', league: '', team: '', confident: false, date: '' };
  var fixturesPredsEuro = null;
  var fixturesPredsNational = null;
  var fixturesPredsEuroLoading = false;
  var fixturesPredsNationalLoading = false;

  function parseDDMMYYYY(s) {
    var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;
    return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  }
  function moscowTodayUTC() {
    var now = new Date();
    var msk = new Date(now.getTime() + 2 * 3600 * 1000);
    return Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate());
  }
  function normText(s) {
    return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-z0-9а-я]+/g, ' ').trim();
  }
  function fixtureMatchesFilters(f, todayUTC) {
    var ts = parseDDMMYYYY(f.originalDate || f.date);
    if (ts == null) return false;
    var isPlayed = Boolean(f.played);
    if (fixturesFilter.date) {
      var isoD = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (isoD !== fixturesFilter.date) return false;
    } else {
      if (fixturesFilter.period === 'today' && (ts !== todayUTC)) return false;
      if (fixturesFilter.period === 'tomorrow' && ts !== todayUTC + 86400000) return false;
      if (fixturesFilter.period === 'week' && (ts < todayUTC || ts > todayUTC + 6 * 86400000)) return false;
      if (fixturesFilter.period === 'past' && (!isPlayed || ts > todayUTC || ts < todayUTC - 7 * 86400000)) return false;
    }
    if (fixturesFilter.confident) {
      var isoC = ddmmyyyyToISOStore(f.originalDate || f.date);
      var keyC = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoC;
      var predC = fixturesPreds && fixturesPreds[keyC];
      if (!predC) return false;
      var maxC = Math.max(predC.homeWin || 0, predC.draw || 0, predC.awayWin || 0);
      if (maxC < 60) return false;
    }
    if (fixturesFilter.league && (f.competition || '') !== fixturesFilter.league) return false;
    if (fixturesFilter.team) {
      var raw = String(fixturesFilter.team).trim();
      var q = normText(raw);
      if (q) {
        var h = normText(f.home && f.home.name) + ' ' + normText(f.away && f.away.name);
        var matched = h.indexOf(q) >= 0;
        if (!matched && window.localTeamSearch) {
          var found = window.localTeamSearch(raw) || [];
          for (var fi = 0; fi < found.length; fi++) {
            var fid = String(found[fi].id);
            if (fid === String(f.home && f.home.id) || fid === String(f.away && f.away.id)) { matched = true; break; }
          }
        }
        if (!matched) return false;
      }
    }
    return true;
  }

  function renderFixtures() {
    var list = document.getElementById('fixtures-list');
    var status = document.getElementById('fixtures-status');
    if (!list) return;
    if (!fixturesAll) return;
    var todayUTC = moscowTodayUTC();
    var fixtures = fixturesAll.filter(function (f) { return fixtureMatchesFilters(f, todayUTC); });
    if (!fixtures.length) { list.innerHTML = ''; if (status) status.textContent = 'Матчей по выбранному фильтру нет.'; return; }
    if (status) status.textContent = '';
    var html = '';
    var lastDate = '';
    if (fixturesFilter.date) {
      html += '<div class="fixture-date">' + esc(fmtDateShort(fixturesFilter.date)) + ' · все матчи (' + fixtures.length + ')</div>';
      lastDate = fixturesFilter.date;
    }
    fixtures.forEach(function (f) {
      if (!fixturesFilter.date && f.date !== lastDate) {
        lastDate = f.date;
        html += '<div class="fixture-date">' + esc(f.date) + '</div>';
      }
      var fid = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + f.date;
      var midText = f.played ? (esc(f.homeScore) + ':' + esc(f.awayScore)) : (f.time ? esc(f.time) : '');
      var predCell;
      if (f.played) {
        predCell = '<span class="fx-pred-val fx-played">завершён</span>';
      } else {
        var isoDate = ddmmyyyyToISOStore(f.originalDate || f.date);
        var autoKey = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoDate;
        var autoPred = fixturesPreds && fixturesPreds[autoKey];
        if (autoPred && autoPred.homeWin != null) {
          predCell = '<button type="button" class="fx-pred-toggle" data-fid="' + esc(fid) + '" aria-expanded="false" title="Показать 10 прогнозов">▼</button>';
        } else {
          predCell = '<button type="button" class="fx-pred-btn" data-fid="' + esc(fid) + '">Прогноз</button>';
        }
      }
      html += '<div class="fixture-row' + (f.played ? ' played' : '') + '" data-fid="' + esc(fid) + '">' +
        '<span class="fx-team fx-home">' + esc(teamRuName(f.home && f.home.name, f.home && f.home.slug, f.home && f.home.id)) + '</span>' +
        '<span class="fx-mid">' + midText + '<span class="fx-comp">' + esc(f.competition || '') + '</span></span>' +
        '<span class="fx-team fx-away">' + esc(teamRuName(f.away && f.away.name, f.away && f.away.slug, f.away && f.away.id)) + '</span>' +
        '<span class="fx-pred">' + predCell + '</span>' +
        '</div>';
    });
    list.innerHTML = html;
    if (!list._fxBound) {
      list._fxBound = true;
      list.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest) {
          var tog = ev.target.closest('.fx-pred-toggle');
          if (tog) { toggleFixturePredictions(tog); return; }
          var btn = ev.target.closest('.fx-pred-btn');
          if (btn) { showFixturePrediction(btn); return; }
        }
      });
    }
  }

  // 10 прогнозов по матчу: 3 исхода + 3 двойных шанса + 2 тотала + 2 обе забьют
  // 15 прогнозов по матчу
  // 10 прогнозов по матчу (исходы, двойной шанс, тоталы, обе забьют)
  function buildTenPredictions(pred) {
    if (!pred) return [];
    var hw = pred.homeWin, dr = pred.draw, aw = pred.awayWin;
    var over = pred.over25, btts = pred.btts;
    function r(x) { return Math.round(x * 10) / 10; }
    var out = [];
    if (hw != null) out.push({ label: '1. П1 (победа хозяев)', val: hw + '%' });
    if (dr != null) out.push({ label: '2. Ничья', val: dr + '%' });
    if (aw != null) out.push({ label: '3. П2 (победа гостей)', val: aw + '%' });
    if (hw != null && dr != null) out.push({ label: '4. 1X (хозяева или ничья)', val: r(hw + dr) + '%' });
    if (hw != null && aw != null) out.push({ label: '5. 12 (без ничьей)', val: r(hw + aw) + '%' });
    if (dr != null && aw != null) out.push({ label: '6. X2 (ничья или гости)', val: r(dr + aw) + '%' });
    if (over != null) out.push({ label: '7. ТБ 2.5', val: over + '%' });
    if (over != null) out.push({ label: '8. ТМ 2.5', val: r(100 - over) + '%' });
    if (btts != null) out.push({ label: '9. Обе забьют — да', val: btts + '%' });
    if (btts != null) out.push({ label: '10. Обе забьют — нет', val: r(100 - btts) + '%' });
    return out;
  }

  function toggleFixturePredictions(tog) {
    var fid = tog.getAttribute('data-fid');
    var row = tog.closest('.fixture-row');
    if (!row) return;
    var existing = row.querySelector('.fx-pred-panel');
    if (existing) {
      existing.parentNode.removeChild(existing);
      tog.setAttribute('aria-expanded', 'false');
      return;
    }
    var f = null;
    (fixturesAll || []).forEach(function (x) {
      if (String(x.home && x.home.id) + '|' + String(x.away && x.away.id) + '|' + x.date === fid) f = x;
    });
    if (!f) return;
    var isoDate = ddmmyyyyToISOStore(f.originalDate || f.date);
    var key = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoDate;
    var pred = fixturesPreds && fixturesPreds[key];
    var items = buildTenPredictions(pred);
    if (!items.length) {
      var err = document.createElement('div');
      err.className = 'fx-pred-panel';
      err.innerHTML = '<div class="fx-pred-item"><span>Прогноз недоступен</span></div>';
      row.appendChild(err);
      return;
    }
    var panel = document.createElement('div');
    panel.className = 'fx-pred-panel';
    var html = '';
    items.forEach(function (it) {
      html += '<div class="fx-pred-item"><span>' + esc(it.label) + '</span><b>' + esc(it.val) + '</b></div>';
    });
    panel.innerHTML = html;
    row.appendChild(panel);
    tog.setAttribute('aria-expanded', 'true');
  }

  function showFixturePrediction(btn) {
    var fid = btn.getAttribute('data-fid');
    var f = null;
    (fixturesAll || []).forEach(function (x) {
      if (String(x.home && x.home.id) + '|' + String(x.away && x.away.id) + '|' + x.date === fid) f = x;
    });
    if (!f) return;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = '…';
    var url = '/api/predict?homeId=' + encodeURIComponent(f.home.id) + '&awayId=' + encodeURIComponent(f.away.id) +
      '&homeName=' + encodeURIComponent(f.home.name) + '&awayName=' + encodeURIComponent(f.away.name) + '&date=' + encodeURIComponent(f.date);
    fetchTimeout(url, 40000).then(readJson).then(function (res) {
      var cell = btn.parentNode;
      if (!res || !res.ok) {
        btn.disabled = false;
        btn.textContent = 'Прогноз';
        cell.innerHTML = '<span class="fx-pred-err">' + esc((res && res.error) || 'Нет прогноза') + '</span>';
        return;
      }
      var o = res.outcomes || {};
      var hw = o.homeWin ? o.homeWin.percent : null;
      var dr = o.draw ? o.draw.percent : null;
      var aw = o.awayWin ? o.awayWin.percent : null;
      var ov = res.totals && res.totals.over25 ? res.totals.over25.percent : null;
      var bt = res.bothToScore && res.bothToScore.yes ? res.bothToScore.yes.percent : null;
      cell.innerHTML = '<span class="fx-pred-val" title="П1 / Н / П2">' + esc(hw) + '% / ' + esc(dr) + '% / ' + esc(aw) + '%</span>' +
        '<span class="fx-pred-sub">ТБ2.5 ' + esc(ov) + '% · ОЗ ' + esc(bt) + '%</span>';
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = 'Прогноз';
      var cell = btn.parentNode;
      cell.innerHTML = '<span class="fx-pred-err">Ошибка прогноза</span>';
    });
  }

  function buildFixturesUi(host) {
    host.innerHTML = '<section class="card empty-panel">' +
      '<h2 class="section-title">Футбольные матчи</h2>' +
      '<p class="kv">Ближайшие матчи. Время указано калининградское (UTC+2).</p>' +
      '<div class="fx-filters">' +
      '<button type="button" id="fx-date-btn" class="fx-input fx-date-btn" title="Выбрать дату">Дата ▾</button>' +
      '<button type="button" data-period="today" class="fx-today-btn">Сегодня</button>' +
      '<label class="fx-conf-label"><input type="checkbox" id="fx-confident"> Только уверенные (60%+)</label>' +
      '<input type="search" id="fx-team" class="fx-input" placeholder="Команда (например: Арсенал)" autocomplete="off">' +
      '<select id="fx-league" class="fx-input fx-select"><option value="">Все лиги</option></select>' +
      '</div>' +
      '<div id="fixtures-status" class="kv">Загружаю ближайшие матчи…</div>' +
      '<div id="fixtures-list"></div>' +
      '</section>';

    var todayBtn = host.querySelector('.fx-today-btn');
    if (todayBtn) todayBtn.addEventListener('click', function () { fixturesFilter.date = moscowTodayStr(); renderFixtures(); updateFxDateBtn(); });
    var fxDateBtn = host.querySelector('#fx-date-btn');
    if (fxDateBtn) fxDateBtn.addEventListener('click', function () { openFxCalendar(host); });
    var confInput = host.querySelector('#fx-confident');
    if (confInput) confInput.addEventListener('change', function () { fixturesFilter.confident = this.checked; renderFixtures(); });
    var teamInput = host.querySelector('#fx-team');
    if (teamInput) teamInput.addEventListener('input', function () { fixturesFilter.team = this.value; renderFixtures(); });
    var leagueSel = host.querySelector('#fx-league');
    if (leagueSel) leagueSel.addEventListener('change', function () { fixturesFilter.league = this.value; renderFixtures(); });
  }


  function fixtureMatchesFiltersEuro(f, todayUTC) {
    var ts = parseDDMMYYYY(f.originalDate || f.date);
    if (ts == null) return false;
    var isPlayed = Boolean(f.played);
    if (fixturesFilterEuro.date) {
      var isoD = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (isoD !== fixturesFilterEuro.date) return false;
    } else {
      if (fixturesFilterEuro.period === 'today' && (ts !== todayUTC)) return false;
      if (fixturesFilterEuro.period === 'tomorrow' && ts !== todayUTC + 86400000) return false;
      if (fixturesFilterEuro.period === 'week' && (ts < todayUTC || ts > todayUTC + 6 * 86400000)) return false;
      if (fixturesFilterEuro.period === 'past' && (!isPlayed || ts > todayUTC || ts < todayUTC - 7 * 86400000)) return false;
    }
    if (fixturesFilterEuro.confident) {
      var isoC = ddmmyyyyToISOStore(f.originalDate || f.date);
      var keyC = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoC;
      var predC = fixturesPredsEuro && fixturesPredsEuro[keyC];
      if (!predC) return false;
      var maxC = Math.max(predC.homeWin || 0, predC.draw || 0, predC.awayWin || 0);
      if (maxC < 60) return false;
    }
    if (fixturesFilterEuro.league && (f.competition || '') !== fixturesFilterEuro.league) return false;
    if (fixturesFilterEuro.team) {
      var raw = String(fixturesFilterEuro.team).trim();
      var q = normText(raw);
      if (q) {
        var h = normText(f.home && f.home.name) + ' ' + normText(f.away && f.away.name);
        var matched = h.indexOf(q) >= 0;
        if (!matched && window.localTeamSearch) {
          var found = window.localTeamSearch(raw) || [];
          for (var fi = 0; fi < found.length; fi++) {
            var fid = String(found[fi].id);
            if (fid === String(f.home && f.home.id) || fid === String(f.away && f.away.id)) { matched = true; break; }
          }
        }
        if (!matched) return false;
      }
    }
    return true;
  }

  function renderFixturesEuro() {
    var list = document.getElementById('fixtures-list-euro');
    var status = document.getElementById('fixtures-status-euro');
    if (!list) return;
    if (!fixturesAllEuro) return;
    var todayUTC = moscowTodayUTC();
    var fixtures = fixturesAllEuro.filter(function (f) { return fixtureMatchesFiltersEuro(f, todayUTC); });
    if (!fixtures.length) { list.innerHTML = ''; if (status) status.textContent = 'Матчей по выбранному фильтру нет.'; return; }
    if (status) status.textContent = '';
    var html = '';
    var lastDate = '';
    if (fixturesFilterEuro.date) {
      html += '<div class="fixture-date">' + esc(fmtDateShort(fixturesFilterEuro.date)) + ' · все матчи (' + fixtures.length + ')</div>';
      lastDate = fixturesFilterEuro.date;
    }
    fixtures.forEach(function (f) {
      if (!fixturesFilterEuro.date && f.date !== lastDate) {
        lastDate = f.date;
        html += '<div class="fixture-date">' + esc(f.date) + '</div>';
      }
      var fid = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + f.date;
      var midText = f.played ? (esc(f.homeScore) + ':' + esc(f.awayScore)) : (f.time ? esc(f.time) : '');
      var predCell;
      if (f.played) {
        predCell = '<span class="fx-pred-val fx-played">завершён</span>';
      } else {
        var isoDate = ddmmyyyyToISOStore(f.originalDate || f.date);
        var autoKey = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoDate;
        var autoPred = fixturesPredsEuro && fixturesPredsEuro[autoKey];
        if (autoPred && autoPred.homeWin != null) {
          predCell = '<button type="button" class="fx-pred-toggle" data-fid="' + esc(fid) + '" aria-expanded="false" title="Показать 10 прогнозов">▼</button>';
        } else {
          predCell = '<button type="button" class="fx-pred-btn" data-fid="' + esc(fid) + '">Прогноз</button>';
        }
      }
      html += '<div class="fixture-row' + (f.played ? ' played' : '') + '" data-fid="' + esc(fid) + '">' +
        '<span class="fe-team fx-home">' + esc(teamRuName(f.home && f.home.name, f.home && f.home.slug, f.home && f.home.id)) + '</span>' +
        '<span class="fx-mid">' + midText + '<span class="fx-comp">' + esc(f.competition || '') + '</span></span>' +
        '<span class="fe-team fx-away">' + esc(teamRuName(f.away && f.away.name, f.away && f.away.slug, f.away && f.away.id)) + '</span>' +
        '<span class="fx-pred">' + predCell + '</span>' +
        '</div>';
    });
    list.innerHTML = html;
    if (!list._fxBound) {
      list._fxBound = true;
      list.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest) {
          var tog = ev.target.closest('.fx-pred-toggle');
          if (tog) { toggleFixturePredictionsEuro(tog); return; }
          var btn = ev.target.closest('.fx-pred-btn');
          if (btn) { showFixturePredictionEuro(btn); return; }
        }
      });
    }
  }

  // 10 прогнозов по матчу: 3 исхода + 3 двойных шанса + 2 тотала + 2 обе забьют
  // 15 прогнозов по матчу
  // 10 прогнозов по матчу (исходы, двойной шанс, тоталы, обе забьют)
  function buildTenPredictions(pred) {
    if (!pred) return [];
    var hw = pred.homeWin, dr = pred.draw, aw = pred.awayWin;
    var over = pred.over25, btts = pred.btts;
    function r(x) { return Math.round(x * 10) / 10; }
    var out = [];
    if (hw != null) out.push({ label: '1. П1 (победа хозяев)', val: hw + '%' });
    if (dr != null) out.push({ label: '2. Ничья', val: dr + '%' });
    if (aw != null) out.push({ label: '3. П2 (победа гостей)', val: aw + '%' });
    if (hw != null && dr != null) out.push({ label: '4. 1X (хозяева или ничья)', val: r(hw + dr) + '%' });
    if (hw != null && aw != null) out.push({ label: '5. 12 (без ничьей)', val: r(hw + aw) + '%' });
    if (dr != null && aw != null) out.push({ label: '6. X2 (ничья или гости)', val: r(dr + aw) + '%' });
    if (over != null) out.push({ label: '7. ТБ 2.5', val: over + '%' });
    if (over != null) out.push({ label: '8. ТМ 2.5', val: r(100 - over) + '%' });
    if (btts != null) out.push({ label: '9. Обе забьют — да', val: btts + '%' });
    if (btts != null) out.push({ label: '10. Обе забьют — нет', val: r(100 - btts) + '%' });
    return out;
  }

  function toggleFixturePredictionsEuro(tog) {
    var fid = tog.getAttribute('data-fid');
    var row = tog.closest('.fixture-row');
    if (!row) return;
    var existing = row.querySelector('.fx-pred-panel');
    if (existing) {
      existing.parentNode.removeChild(existing);
      tog.setAttribute('aria-expanded', 'false');
      return;
    }
    var f = null;
    (fixturesAllEuro || []).forEach(function (x) {
      if (String(x.home && x.home.id) + '|' + String(x.away && x.away.id) + '|' + x.date === fid) f = x;
    });
    if (!f) return;
    var isoDate = ddmmyyyyToISOStore(f.originalDate || f.date);
    var key = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoDate;
    var pred = fixturesPredsEuro && fixturesPredsEuro[key];
    var items = buildTenPredictions(pred);
    if (!items.length) {
      var err = document.createElement('div');
      err.className = 'fx-pred-panel';
      err.innerHTML = '<div class="fx-pred-item"><span>Прогноз недоступен</span></div>';
      row.appendChild(err);
      return;
    }
    var panel = document.createElement('div');
    panel.className = 'fx-pred-panel';
    var html = '';
    items.forEach(function (it) {
      html += '<div class="fx-pred-item"><span>' + esc(it.label) + '</span><b>' + esc(it.val) + '</b></div>';
    });
    panel.innerHTML = html;
    row.appendChild(panel);
    tog.setAttribute('aria-expanded', 'true');
  }

  function showFixturePredictionEuro(btn) {
    var fid = btn.getAttribute('data-fid');
    var f = null;
    (fixturesAllEuro || []).forEach(function (x) {
      if (String(x.home && x.home.id) + '|' + String(x.away && x.away.id) + '|' + x.date === fid) f = x;
    });
    if (!f) return;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = '…';
    var url = '/api/predict?homeId=' + encodeURIComponent(f.home.id) + '&awayId=' + encodeURIComponent(f.away.id) +
      '&homeName=' + encodeURIComponent(f.home.name) + '&awayName=' + encodeURIComponent(f.away.name) + '&date=' + encodeURIComponent(f.date);
    fetchTimeout(url, 40000).then(readJson).then(function (res) {
      var cell = btn.parentNode;
      if (!res || !res.ok) {
        btn.disabled = false;
        btn.textContent = 'Прогноз';
        cell.innerHTML = '<span class="fx-pred-err">' + esc((res && res.error) || 'Нет прогноза') + '</span>';
        return;
      }
      var o = res.outcomes || {};
      var hw = o.homeWin ? o.homeWin.percent : null;
      var dr = o.draw ? o.draw.percent : null;
      var aw = o.awayWin ? o.awayWin.percent : null;
      var ov = res.totals && res.totals.over25 ? res.totals.over25.percent : null;
      var bt = res.bothToScore && res.bothToScore.yes ? res.bothToScore.yes.percent : null;
      cell.innerHTML = '<span class="fx-pred-val" title="П1 / Н / П2">' + esc(hw) + '% / ' + esc(dr) + '% / ' + esc(aw) + '%</span>' +
        '<span class="fx-pred-sub">ТБ2.5 ' + esc(ov) + '% · ОЗ ' + esc(bt) + '%</span>';
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = 'Прогноз';
      var cell = btn.parentNode;
      cell.innerHTML = '<span class="fx-pred-err">Ошибка прогноза</span>';
    });
  }

  function buildFixturesUiEuro(host) {
    host.innerHTML = '<section class="card empty-panel">' +
      '<h2 class="section-title">Футбольные матчи (еврокубки)</h2>' +
      '<p class="kv">Ближайшие матчи. Время указано калининградское (UTC+2).</p>' +
      '<div class="fx-filters">' +
      '<button type="button" id="fe-date-btn" class="fx-input fe-date-btn" title="Выбрать дату">Дата ▾</button>' +
      '<button type="button" data-period="today" class="fe-today-btn">Сегодня</button>' +
      '<label class="fx-conf-label"><input type="checkbox" id="fe-confident"> Только уверенные (60%+)</label>' +
      '<input type="search" id="fe-team" class="fx-input" placeholder="Команда (например: Арсенал)" autocomplete="off">' +
      '<select id="fe-league" class="fx-input fx-select"><option value="">Все лиги</option></select>' +
      '</div>' +
      '<div id="fixtures-status-euro" class="kv">Загружаю ближайшие матчи…</div>' +
      '<div id="fixtures-list-euro"></div>' +
      '</section>';

    var todayBtn = host.querySelector('.fe-today-btn');
    if (todayBtn) todayBtn.addEventListener('click', function () { fixturesFilterEuro.date = moscowTodayStr(); renderFixturesEuro(); updateFxDateBtnEuro(); });
    var fxDateBtn = host.querySelector('#fe-date-btn');
    if (fxDateBtn) fxDateBtn.addEventListener('click', function () { openFxCalendarEuro(host); });
    var confInput = host.querySelector('#fe-confident');
    if (confInput) confInput.addEventListener('change', function () { fixturesFilterEuro.confident = this.checked; renderFixturesEuro(); });
    var teamInput = host.querySelector('#fe-team');
    if (teamInput) teamInput.addEventListener('input', function () { fixturesFilterEuro.team = this.value; renderFixturesEuro(); });
    var leagueSel = host.querySelector('#fe-league');
    if (leagueSel) leagueSel.addEventListener('change', function () { fixturesFilterEuro.league = this.value; renderFixturesEuro(); });
  }


  function fixtureMatchesFiltersNational(f, todayUTC) {
    var ts = parseDDMMYYYY(f.originalDate || f.date);
    if (ts == null) return false;
    var isPlayed = Boolean(f.played);
    if (fixturesFilterNational.date) {
      var isoD = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (isoD !== fixturesFilterNational.date) return false;
    } else {
      if (fixturesFilterNational.period === 'today' && (ts !== todayUTC)) return false;
      if (fixturesFilterNational.period === 'tomorrow' && ts !== todayUTC + 86400000) return false;
      if (fixturesFilterNational.period === 'week' && (ts < todayUTC || ts > todayUTC + 6 * 86400000)) return false;
      if (fixturesFilterNational.period === 'past' && (!isPlayed || ts > todayUTC || ts < todayUTC - 7 * 86400000)) return false;
    }
    if (fixturesFilterNational.confident) {
      var isoC = ddmmyyyyToISOStore(f.originalDate || f.date);
      var keyC = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoC;
      var predC = fixturesPredsNational && fixturesPredsNational[keyC];
      if (!predC) return false;
      var maxC = Math.max(predC.homeWin || 0, predC.draw || 0, predC.awayWin || 0);
      if (maxC < 60) return false;
    }
    if (fixturesFilterNational.league && (f.competition || '') !== fixturesFilterNational.league) return false;
    if (fixturesFilterNational.team) {
      var raw = String(fixturesFilterNational.team).trim();
      var q = normText(raw);
      if (q) {
        var h = normText(f.home && f.home.name) + ' ' + normText(f.away && f.away.name);
        var matched = h.indexOf(q) >= 0;
        if (!matched && window.localTeamSearch) {
          var found = window.localTeamSearch(raw) || [];
          for (var fi = 0; fi < found.length; fi++) {
            var fid = String(found[fi].id);
            if (fid === String(f.home && f.home.id) || fid === String(f.away && f.away.id)) { matched = true; break; }
          }
        }
        if (!matched) return false;
      }
    }
    return true;
  }

  function renderFixturesNational() {
    var list = document.getElementById('fixtures-list-national');
    var status = document.getElementById('fixtures-status-national');
    if (!list) return;
    if (!fixturesAllNational) return;
    var todayUTC = moscowTodayUTC();
    var fixtures = fixturesAllNational.filter(function (f) { return fixtureMatchesFiltersNational(f, todayUTC); });
    if (!fixtures.length) { list.innerHTML = ''; if (status) status.textContent = 'Матчей по выбранному фильтру нет.'; return; }
    if (status) status.textContent = '';
    var html = '';
    var lastDate = '';
    if (fixturesFilterNational.date) {
      html += '<div class="fixture-date">' + esc(fmtDateShort(fixturesFilterNational.date)) + ' · все матчи (' + fixtures.length + ')</div>';
      lastDate = fixturesFilterNational.date;
    }
    fixtures.forEach(function (f) {
      if (!fixturesFilterNational.date && f.date !== lastDate) {
        lastDate = f.date;
        html += '<div class="fixture-date">' + esc(f.date) + '</div>';
      }
      var fid = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + f.date;
      var midText = f.played ? (esc(f.homeScore) + ':' + esc(f.awayScore)) : (f.time ? esc(f.time) : '');
      var predCell;
      if (f.played) {
        predCell = '<span class="fx-pred-val fx-played">завершён</span>';
      } else {
        var isoDate = ddmmyyyyToISOStore(f.originalDate || f.date);
        var autoKey = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoDate;
        var autoPred = fixturesPredsNational && fixturesPredsNational[autoKey];
        if (autoPred && autoPred.homeWin != null) {
          predCell = '<button type="button" class="fx-pred-toggle" data-fid="' + esc(fid) + '" aria-expanded="false" title="Показать 10 прогнозов">▼</button>';
        } else {
          predCell = '<button type="button" class="fx-pred-btn" data-fid="' + esc(fid) + '">Прогноз</button>';
        }
      }
      html += '<div class="fixture-row' + (f.played ? ' played' : '') + '" data-fid="' + esc(fid) + '">' +
        '<span class="fn-team fx-home">' + esc(teamRuName(f.home && f.home.name, f.home && f.home.slug, f.home && f.home.id)) + '</span>' +
        '<span class="fx-mid">' + midText + '<span class="fx-comp">' + esc(f.competition || '') + '</span></span>' +
        '<span class="fn-team fx-away">' + esc(teamRuName(f.away && f.away.name, f.away && f.away.slug, f.away && f.away.id)) + '</span>' +
        '<span class="fx-pred">' + predCell + '</span>' +
        '</div>';
    });
    list.innerHTML = html;
    if (!list._fxBound) {
      list._fxBound = true;
      list.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest) {
          var tog = ev.target.closest('.fx-pred-toggle');
          if (tog) { toggleFixturePredictionsNational(tog); return; }
          var btn = ev.target.closest('.fx-pred-btn');
          if (btn) { showFixturePredictionNational(btn); return; }
        }
      });
    }
  }

  // 10 прогнозов по матчу: 3 исхода + 3 двойных шанса + 2 тотала + 2 обе забьют
  // 15 прогнозов по матчу
  // 10 прогнозов по матчу (исходы, двойной шанс, тоталы, обе забьют)
  function buildTenPredictions(pred) {
    if (!pred) return [];
    var hw = pred.homeWin, dr = pred.draw, aw = pred.awayWin;
    var over = pred.over25, btts = pred.btts;
    function r(x) { return Math.round(x * 10) / 10; }
    var out = [];
    if (hw != null) out.push({ label: '1. П1 (победа хозяев)', val: hw + '%' });
    if (dr != null) out.push({ label: '2. Ничья', val: dr + '%' });
    if (aw != null) out.push({ label: '3. П2 (победа гостей)', val: aw + '%' });
    if (hw != null && dr != null) out.push({ label: '4. 1X (хозяева или ничья)', val: r(hw + dr) + '%' });
    if (hw != null && aw != null) out.push({ label: '5. 12 (без ничьей)', val: r(hw + aw) + '%' });
    if (dr != null && aw != null) out.push({ label: '6. X2 (ничья или гости)', val: r(dr + aw) + '%' });
    if (over != null) out.push({ label: '7. ТБ 2.5', val: over + '%' });
    if (over != null) out.push({ label: '8. ТМ 2.5', val: r(100 - over) + '%' });
    if (btts != null) out.push({ label: '9. Обе забьют — да', val: btts + '%' });
    if (btts != null) out.push({ label: '10. Обе забьют — нет', val: r(100 - btts) + '%' });
    return out;
  }

  function toggleFixturePredictionsNational(tog) {
    var fid = tog.getAttribute('data-fid');
    var row = tog.closest('.fixture-row');
    if (!row) return;
    var existing = row.querySelector('.fx-pred-panel');
    if (existing) {
      existing.parentNode.removeChild(existing);
      tog.setAttribute('aria-expanded', 'false');
      return;
    }
    var f = null;
    (fixturesAllNational || []).forEach(function (x) {
      if (String(x.home && x.home.id) + '|' + String(x.away && x.away.id) + '|' + x.date === fid) f = x;
    });
    if (!f) return;
    var isoDate = ddmmyyyyToISOStore(f.originalDate || f.date);
    var key = String(f.home && f.home.id) + '|' + String(f.away && f.away.id) + '|' + isoDate;
    var pred = fixturesPredsNational && fixturesPredsNational[key];
    var items = buildTenPredictions(pred);
    if (!items.length) {
      var err = document.createElement('div');
      err.className = 'fx-pred-panel';
      err.innerHTML = '<div class="fx-pred-item"><span>Прогноз недоступен</span></div>';
      row.appendChild(err);
      return;
    }
    var panel = document.createElement('div');
    panel.className = 'fx-pred-panel';
    var html = '';
    items.forEach(function (it) {
      html += '<div class="fx-pred-item"><span>' + esc(it.label) + '</span><b>' + esc(it.val) + '</b></div>';
    });
    panel.innerHTML = html;
    row.appendChild(panel);
    tog.setAttribute('aria-expanded', 'true');
  }

  function showFixturePredictionNational(btn) {
    var fid = btn.getAttribute('data-fid');
    var f = null;
    (fixturesAllNational || []).forEach(function (x) {
      if (String(x.home && x.home.id) + '|' + String(x.away && x.away.id) + '|' + x.date === fid) f = x;
    });
    if (!f) return;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = '…';
    var url = '/api/predict?homeId=' + encodeURIComponent(f.home.id) + '&awayId=' + encodeURIComponent(f.away.id) +
      '&homeName=' + encodeURIComponent(f.home.name) + '&awayName=' + encodeURIComponent(f.away.name) + '&date=' + encodeURIComponent(f.date);
    fetchTimeout(url, 40000).then(readJson).then(function (res) {
      var cell = btn.parentNode;
      if (!res || !res.ok) {
        btn.disabled = false;
        btn.textContent = 'Прогноз';
        cell.innerHTML = '<span class="fx-pred-err">' + esc((res && res.error) || 'Нет прогноза') + '</span>';
        return;
      }
      var o = res.outcomes || {};
      var hw = o.homeWin ? o.homeWin.percent : null;
      var dr = o.draw ? o.draw.percent : null;
      var aw = o.awayWin ? o.awayWin.percent : null;
      var ov = res.totals && res.totals.over25 ? res.totals.over25.percent : null;
      var bt = res.bothToScore && res.bothToScore.yes ? res.bothToScore.yes.percent : null;
      cell.innerHTML = '<span class="fx-pred-val" title="П1 / Н / П2">' + esc(hw) + '% / ' + esc(dr) + '% / ' + esc(aw) + '%</span>' +
        '<span class="fx-pred-sub">ТБ2.5 ' + esc(ov) + '% · ОЗ ' + esc(bt) + '%</span>';
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = 'Прогноз';
      var cell = btn.parentNode;
      cell.innerHTML = '<span class="fx-pred-err">Ошибка прогноза</span>';
    });
  }

  function buildFixturesUiNational(host) {
    host.innerHTML = '<section class="card empty-panel">' +
      '<h2 class="section-title">Футбольные матчи (сборные)</h2>' +
      '<p class="kv">Ближайшие матчи. Время указано калининградское (UTC+2).</p>' +
      '<div class="fx-filters">' +
      '<button type="button" id="fn-date-btn" class="fx-input fn-date-btn" title="Выбрать дату">Дата ▾</button>' +
      '<button type="button" data-period="today" class="fn-today-btn">Сегодня</button>' +
      '<label class="fx-conf-label"><input type="checkbox" id="fn-confident"> Только уверенные (60%+)</label>' +
      '<input type="search" id="fn-team" class="fx-input" placeholder="Команда (например: Арсенал)" autocomplete="off">' +
      '<select id="fn-league" class="fx-input fx-select"><option value="">Все лиги</option></select>' +
      '</div>' +
      '<div id="fixtures-status-national" class="kv">Загружаю ближайшие матчи…</div>' +
      '<div id="fixtures-list-national"></div>' +
      '</section>';

    var todayBtn = host.querySelector('.fn-today-btn');
    if (todayBtn) todayBtn.addEventListener('click', function () { fixturesFilterNational.date = moscowTodayStr(); renderFixturesNational(); updateFxDateBtnNational(); });
    var fxDateBtn = host.querySelector('#fn-date-btn');
    if (fxDateBtn) fxDateBtn.addEventListener('click', function () { openFxCalendarNational(host); });
    var confInput = host.querySelector('#fn-confident');
    if (confInput) confInput.addEventListener('change', function () { fixturesFilterNational.confident = this.checked; renderFixturesNational(); });
    var teamInput = host.querySelector('#fn-team');
    if (teamInput) teamInput.addEventListener('input', function () { fixturesFilterNational.team = this.value; renderFixturesNational(); });
    var leagueSel = host.querySelector('#fn-league');
    if (leagueSel) leagueSel.addEventListener('change', function () { fixturesFilterNational.league = this.value; renderFixturesNational(); });
  }


  function ddmmyyyyToISOStore(s) {
    var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;
    return m[3] + '-' + m[2] + '-' + m[1];
  }

  function loadFixturesPreds() {
    if (fixturesPreds || fixturesPredsLoading) return;
    fixturesPredsLoading = true;
    fetchTimeout('/api/bets', 30000).then(readJson).then(function (res) {
      fixturesPredsLoading = false;
      if (!res || !res.ok || !res.predictions) { fixturesPreds = {}; return; }
      var map = {};
      (res.predictions || []).forEach(function (p) {
        if (!p || !p.key || !p.pred) return;
        map[p.key] = p.pred;
      });
      fixturesPreds = map;
      try { renderFixtures(); } catch (e) {}
    }).catch(function () { fixturesPredsLoading = false; });
  }

  // ---------- Календарь для «Футбольных матчей» ----------
  var fxCalendarMonth = null;

  function updateFxDateBtn() {
    var btn = document.getElementById('fx-date-btn');
    if (!btn) return;
    btn.textContent = fixturesFilter.date ? (fmtDateShort(fixturesFilter.date) + ' ▾') : 'Дата ▾';
  }

  function fxDatesWithMatches() {
    var set = {};
    (fixturesAll || []).forEach(function (f) {
      var iso = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (iso) set[iso] = 1;
    });
    return set;
  }

  function openFxCalendar(host) {
    var existing = host.querySelector('.fx-cal');
    if (existing) { existing.parentNode.removeChild(existing); return; }
    var sel = fixturesFilter.date || moscowTodayStr();
    var parts = String(sel).split('-');
    if (!fxCalendarMonth) fxCalendarMonth = { y: Number(parts[0]) || 2027, m: (Number(parts[1]) || 1) - 1 };
    renderFxCalendar(host);
  }

  function renderFxCalendar(host) {
    var old = host.querySelector('.fx-cal');
    if (old) old.parentNode.removeChild(old);
    var y = fxCalendarMonth.y, m = fxCalendarMonth.m;
    var first = new Date(Date.UTC(y, m, 1));
    var startDow = (first.getUTCDay() + 6) % 7;
    var daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var todayIso = moscowTodayStr();
    var sel = fixturesFilter.date || todayIso;
    var monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    var dow = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    var withMatches = fxDatesWithMatches();

    var html = '<div class="fx-cal bets-cal">' +
      '<div class="bc-head"><button type="button" class="bc-nav" data-dir="-1">‹</button>' +
      '<span class="bc-title">' + monthNames[m] + ' ' + y + '</span>' +
      '<button type="button" class="bc-nav" data-dir="1">›</button></div>' +
      '<div class="bc-grid bc-dow">' + dow.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="bc-grid">';
    for (var i = 0; i < startDow; i++) html += '<span class="bc-empty"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      var cls = 'bc-day';
      if (iso === todayIso) cls += ' today';
      if (iso === sel) cls += ' selected';
      if (withMatches[iso]) cls += ' has-match';
      html += '<button type="button" class="' + cls + '" data-iso="' + iso + '">' + d + '</button>';
    }
    html += '</div></div>';

    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    var cal = wrap.firstChild;
    var btn = host.querySelector('#fx-date-btn');
    if (btn && btn.parentNode) btn.parentNode.insertBefore(cal, btn.nextSibling);
    else host.appendChild(cal);

    cal.querySelectorAll('.bc-nav').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var dir = Number(this.getAttribute('data-dir'));
        var nm = fxCalendarMonth.m + dir, ny = fxCalendarMonth.y;
        if (nm < 0) { nm = 11; ny--; } else if (nm > 11) { nm = 0; ny++; }
        fxCalendarMonth = { y: ny, m: nm };
        renderFxCalendar(host);
      });
    });
    cal.querySelectorAll('.bc-day').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        fixturesFilter.date = this.getAttribute('data-iso');
        cal.parentNode.removeChild(cal);
        updateFxDateBtn();
        renderFixtures();
      });
    });
  }

  function loadFixtures() {
    var host = document.getElementById('panel-matches');
    if (!host) return;
    if (!document.getElementById('fixtures-list')) buildFixturesUi(host);
    var status = document.getElementById('fixtures-status');
    if (fixturesAll) { renderFixtures(); return; }
    fetchRetry('/api/fixtures?limit=200&includePast=1', { attempts: 3, timeoutMs: 20000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'Ошибка загрузки матчей');
        fixturesAll = res.fixtures || [];
        // populate leagues select
        var sel = document.getElementById('fx-league');
        if (sel) {
          var leagues = [];
          fixturesAll.forEach(function (f) { if (f.competition && leagues.indexOf(f.competition) < 0) leagues.push(f.competition); });
          leagues.sort();
          for (var i = 0; i < leagues.length; i++) {
            var o = document.createElement('option');
            o.value = leagues[i]; o.textContent = leagues[i];
            sel.appendChild(o);
          }
        }
        if (!fixturesFilter.date) {
          var td = moscowTodayStr();
          var set = fxDatesWithMatches();
          var pick = set[td] ? td : (betsState.dates || []).filter(function (x) { return x >= td; })[0] || td;
          fixturesFilter.date = pick;
        }
        updateFxDateBtn();
        renderFixtures();
        loadFixturesPreds();
      })
      .catch(function (err) {
        if (status) status.textContent = 'Не удалось загрузить матчи: ' + esc(err.message);
      });
  }

  function loadFixturesPredsEuro() {
    if (fixturesPredsEuro || fixturesPredsEuroLoading) return;
    fixturesPredsEuroLoading = true;
    fetchTimeout('/api/bets', 30000).then(readJson).then(function (res) {
      fixturesPredsEuroLoading = false;
      if (!res || !res.ok || !res.predictions) { fixturesPredsEuro = {}; return; }
      var map = {};
      (res.predictions || []).forEach(function (p) {
        if (!p || !p.key || !p.pred) return;
        map[p.key] = p.pred;
      });
      fixturesPredsEuro = map;
      try { renderFixturesEuro(); } catch (e) {}
    }).catch(function () { fixturesPredsEuroLoading = false; });
  }

  // ---------- Календарь для «Футбольных матчей» ----------
  var fxCalendarMonthEuro = null;
  var fxCalendarMonthNational = null;

  function updateFxDateBtnEuro() {
    var btn = document.getElementById('fe-date-btn');
    if (!btn) return;
    btn.textContent = fixturesFilterEuro.date ? (fmtDateShort(fixturesFilterEuro.date) + ' ▾') : 'Дата ▾';
  }

  function fxDatesWithMatchesEuro() {
    var set = {};
    (fixturesAllEuro || []).forEach(function (f) {
      var iso = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (iso) set[iso] = 1;
    });
    return set;
  }

  function openFxCalendarEuro(host) {
    var existing = host.querySelector('.fe-cal');
    if (existing) { existing.parentNode.removeChild(existing); return; }
    var sel = fixturesFilterEuro.date || moscowTodayStr();
    var parts = String(sel).split('-');
    if (!fxCalendarMonthEuro) fxCalendarMonthEuro = { y: Number(parts[0]) || 2027, m: (Number(parts[1]) || 1) - 1 };
    renderFxCalendarEuro(host);
  }

  function renderFxCalendarEuro(host) {
    var old = host.querySelector('.fe-cal');
    if (old) old.parentNode.removeChild(old);
    var y = fxCalendarMonthEuro.y, m = fxCalendarMonthEuro.m;
    var first = new Date(Date.UTC(y, m, 1));
    var startDow = (first.getUTCDay() + 6) % 7;
    var daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var todayIso = moscowTodayStr();
    var sel = fixturesFilterEuro.date || todayIso;
    var monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    var dow = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    var withMatches = fxDatesWithMatchesEuro();

    var html = '<div class="fe-cal bets-cal">' +
      '<div class="bc-head"><button type="button" class="bc-nav" data-dir="-1">‹</button>' +
      '<span class="bc-title">' + monthNames[m] + ' ' + y + '</span>' +
      '<button type="button" class="bc-nav" data-dir="1">›</button></div>' +
      '<div class="bc-grid bc-dow">' + dow.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="bc-grid">';
    for (var i = 0; i < startDow; i++) html += '<span class="bc-empty"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      var cls = 'bc-day';
      if (iso === todayIso) cls += ' today';
      if (iso === sel) cls += ' selected';
      if (withMatches[iso]) cls += ' has-match';
      html += '<button type="button" class="' + cls + '" data-iso="' + iso + '">' + d + '</button>';
    }
    html += '</div></div>';

    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    var cal = wrap.firstChild;
    var btn = host.querySelector('#fe-date-btn');
    if (btn && btn.parentNode) btn.parentNode.insertBefore(cal, btn.nextSibling);
    else host.appendChild(cal);

    cal.querySelectorAll('.bc-nav').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var dir = Number(this.getAttribute('data-dir'));
        var nm = fxCalendarMonthEuro.m + dir, ny = fxCalendarMonthEuro.y;
        if (nm < 0) { nm = 11; ny--; } else if (nm > 11) { nm = 0; ny++; }
        fxCalendarMonthEuro = { y: ny, m: nm };
        renderFxCalendarEuro(host);
      });
    });
    cal.querySelectorAll('.bc-day').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        fixturesFilterEuro.date = this.getAttribute('data-iso');
        cal.parentNode.removeChild(cal);
        updateFxDateBtnEuro();
        renderFixturesEuro();
      });
    });
  }

  function loadFixturesEuro() {
    var host = document.getElementById('panel-euro');
    if (!host) return;
    if (!document.getElementById('fixtures-list-euro')) buildFixturesUiEuro(host);
    var status = document.getElementById('fixtures-status-euro');
    if (fixturesAllEuro) { renderFixturesEuro(); return; }
    fetchRetry('/api/fixtures?limit=200&includePast=1&scope=euro', { attempts: 3, timeoutMs: 20000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'Ошибка загрузки матчей');
        fixturesAllEuro = res.fixtures || [];
        // populate leagues select
        var sel = document.getElementById('fe-league');
        if (sel) {
          var leagues = [];
          fixturesAllEuro.forEach(function (f) { if (f.competition && leagues.indexOf(f.competition) < 0) leagues.push(f.competition); });
          leagues.sort();
          for (var i = 0; i < leagues.length; i++) {
            var o = document.createElement('option');
            o.value = leagues[i]; o.textContent = leagues[i];
            sel.appendChild(o);
          }
        }
        if (!fixturesFilterEuro.date) {
          var td = moscowTodayStr();
          var set = fxDatesWithMatchesEuro();
          var pick = set[td] ? td : (betsState.dates || []).filter(function (x) { return x >= td; })[0] || td;
          fixturesFilterEuro.date = pick;
        }
        updateFxDateBtnEuro();
        renderFixturesEuro();
        loadFixturesPredsEuro();
      })
      .catch(function (err) {
        if (status) status.textContent = 'Не удалось загрузить матчи: ' + esc(err.message);
      });
  }

  function loadFixturesPredsNational() {
    if (fixturesPredsNational || fixturesPredsNationalLoading) return;
    fixturesPredsNationalLoading = true;
    fetchTimeout('/api/bets', 30000).then(readJson).then(function (res) {
      fixturesPredsNationalLoading = false;
      if (!res || !res.ok || !res.predictions) { fixturesPredsNational = {}; return; }
      var map = {};
      (res.predictions || []).forEach(function (p) {
        if (!p || !p.key || !p.pred) return;
        map[p.key] = p.pred;
      });
      fixturesPredsNational = map;
      try { renderFixturesNational(); } catch (e) {}
    }).catch(function () { fixturesPredsNationalLoading = false; });
  }

  // ---------- Календарь для «Футбольных матчей» ----------
  var fxCalendarMonthNational = null;

  function updateFxDateBtnNational() {
    var btn = document.getElementById('fn-date-btn');
    if (!btn) return;
    btn.textContent = fixturesFilterNational.date ? (fmtDateShort(fixturesFilterNational.date) + ' ▾') : 'Дата ▾';
  }

  function fxDatesWithMatchesNational() {
    var set = {};
    (fixturesAllNational || []).forEach(function (f) {
      var iso = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (iso) set[iso] = 1;
    });
    return set;
  }

  function openFxCalendarNational(host) {
    var existing = host.querySelector('.fn-cal');
    if (existing) { existing.parentNode.removeChild(existing); return; }
    var sel = fixturesFilterNational.date || moscowTodayStr();
    var parts = String(sel).split('-');
    if (!fxCalendarMonthNational) fxCalendarMonthNational = { y: Number(parts[0]) || 2027, m: (Number(parts[1]) || 1) - 1 };
    renderFxCalendarNational(host);
  }

  function renderFxCalendarNational(host) {
    var old = host.querySelector('.fn-cal');
    if (old) old.parentNode.removeChild(old);
    var y = fxCalendarMonthNational.y, m = fxCalendarMonthNational.m;
    var first = new Date(Date.UTC(y, m, 1));
    var startDow = (first.getUTCDay() + 6) % 7;
    var daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var todayIso = moscowTodayStr();
    var sel = fixturesFilterNational.date || todayIso;
    var monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    var dow = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    var withMatches = fxDatesWithMatchesNational();

    var html = '<div class="fn-cal bets-cal">' +
      '<div class="bc-head"><button type="button" class="bc-nav" data-dir="-1">‹</button>' +
      '<span class="bc-title">' + monthNames[m] + ' ' + y + '</span>' +
      '<button type="button" class="bc-nav" data-dir="1">›</button></div>' +
      '<div class="bc-grid bc-dow">' + dow.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="bc-grid">';
    for (var i = 0; i < startDow; i++) html += '<span class="bc-empty"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      var cls = 'bc-day';
      if (iso === todayIso) cls += ' today';
      if (iso === sel) cls += ' selected';
      if (withMatches[iso]) cls += ' has-match';
      html += '<button type="button" class="' + cls + '" data-iso="' + iso + '">' + d + '</button>';
    }
    html += '</div></div>';

    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    var cal = wrap.firstChild;
    var btn = host.querySelector('#fn-date-btn');
    if (btn && btn.parentNode) btn.parentNode.insertBefore(cal, btn.nextSibling);
    else host.appendChild(cal);

    cal.querySelectorAll('.bc-nav').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var dir = Number(this.getAttribute('data-dir'));
        var nm = fxCalendarMonthNational.m + dir, ny = fxCalendarMonthNational.y;
        if (nm < 0) { nm = 11; ny--; } else if (nm > 11) { nm = 0; ny++; }
        fxCalendarMonthNational = { y: ny, m: nm };
        renderFxCalendarNational(host);
      });
    });
    cal.querySelectorAll('.bc-day').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        fixturesFilterNational.date = this.getAttribute('data-iso');
        cal.parentNode.removeChild(cal);
        updateFxDateBtnNational();
        renderFixturesNational();
      });
    });
  }

  function loadFixturesNational() {
    var host = document.getElementById('panel-national');
    if (!host) return;
    if (!document.getElementById('fixtures-list-national')) buildFixturesUiNational(host);
    var status = document.getElementById('fixtures-status-national');
    if (fixturesAllNational) { renderFixturesNational(); return; }
    fetchRetry('/api/fixtures?limit=200&includePast=1&scope=national', { attempts: 3, timeoutMs: 20000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'Ошибка загрузки матчей');
        fixturesAllNational = res.fixtures || [];
        // populate leagues select
        var sel = document.getElementById('fn-league');
        if (sel) {
          var leagues = [];
          fixturesAllNational.forEach(function (f) { if (f.competition && leagues.indexOf(f.competition) < 0) leagues.push(f.competition); });
          leagues.sort();
          for (var i = 0; i < leagues.length; i++) {
            var o = document.createElement('option');
            o.value = leagues[i]; o.textContent = leagues[i];
            sel.appendChild(o);
          }
        }
        if (!fixturesFilterNational.date) {
          var td = moscowTodayStr();
          var set = fxDatesWithMatchesNational();
          var pick = set[td] ? td : (betsState.dates || []).filter(function (x) { return x >= td; })[0] || td;
          fixturesFilterNational.date = pick;
        }
        updateFxDateBtnNational();
        renderFixturesNational();
        loadFixturesPredsNational();
      })
      .catch(function (err) {
        if (status) status.textContent = 'Не удалось загрузить матчи: ' + esc(err.message);
      });
  }

  // ---------- «Топ-3 матча дня» на вкладке «Информация» ----------
  function renderTopOfDay() {
    var host = document.getElementById('top-day');
    if (!host) return;
    if (host._loaded) return;
    host._loaded = true;
    var td = moscowTodayStr();
    fetchTimeout('/api/bets', 30000).then(readJson).then(function (r) {
      if (!r || !r.ok) throw new Error('нет данных');
      var list = (r.predictions || []).filter(function (p) { return p.date === td && p.pred; });
      if (!list.length) { host.innerHTML = '<p class="kv">На сегодня прогнозов пока нет.</p>'; return; }
      // сортируем по уверенности (максимальная вероятность исхода)
      list.forEach(function (p) {
        var pr = p.pred || {};
        p._conf = Math.max(pr.homeWin || 0, pr.draw || 0, pr.awayWin || 0);
      });
      list.sort(function (x, y) { return y._conf - x._conf; });
      var top = list.slice(0, 3);
      var html = '<div class="top-day-title">Топ-3 матча дня</div>';
      top.forEach(function (p) {
        var pr = p.pred || {};
        html += '<div class="top-day-row"><span class="td-time">' + esc(p.time || '') + '</span>' +
          '<span class="td-match"><b>' + esc(teamRuName(p.home.name, p.home.slug, p.home.id)) + '</b> vs <b>' + esc(teamRuName(p.away.name, p.away.slug, p.away.id)) + '</b>' +
          ' <span class="kv">' + esc(p.competition || '') + '</span></span>' +
          '<span class="td-pred">П1 ' + esc(pr.homeWin) + '% / Н ' + esc(pr.draw) + '% / П2 ' + esc(pr.awayWin) + '%</span></div>';
      });
      host.innerHTML = html;
    }).catch(function () {
      host.innerHTML = '<p class="kv">Не удалось загрузить прогнозы на день.</p>';
    });
  }

  // ---------- Уведомления: за 15 минут до матча + о готовности прогнозов ----------
  var NOTIFY_KEY = 'football_notify_v1';
  var notifyTimer = null;

  function notifyState() {
    try { return JSON.parse(localStorage.getItem(NOTIFY_KEY) || '{}'); } catch (e) { return {}; }
  }
  function notifyStore(st) {
    try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function notifSupported() {
    return typeof window.Notification !== 'undefined' && typeof Notification.requestPermission === 'function';
  }

  function ensureNotifyUi() {
    var host = document.getElementById('panel-info');
    if (!host || document.getElementById('notify-row')) return;
    var row = document.createElement('div');
    row.className = 'notify-row';
    row.id = 'notify-row';
    row.innerHTML = '<button type="button" class="notify-btn" id="notify-enable">Включить уведомления о матчах</button>' +
      '<span class="notify-note">За 15 минут до начала матчей из расписания и о готовности прогнозов на день.</span>';
    var anchor = host.querySelector('.picker') || host.firstChild;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(row, anchor.nextSibling);
    else host.appendChild(row);
    var btn = row.querySelector('#notify-enable');
    if (btn) btn.addEventListener('click', function () { requestNotify(btn); });
    updateNotifyBtn();
  }

  function updateNotifyBtn() {
    var btn = document.getElementById('notify-enable');
    if (!btn) return;
    if (!notifSupported()) {
      btn.textContent = 'Уведомления не поддерживаются браузером';
      btn.disabled = true;
      return;
    }
    if (Notification.permission === 'granted') {
      btn.textContent = 'Уведомления включены ✓';
      btn.disabled = true;
    } else if (notifSupported() && Notification.permission === 'denied') {
      btn.textContent = 'Уведомления заблокированы в браузере';
      btn.disabled = true;
    }
  }

  function requestNotify(btn) {
    if (!notifSupported()) return;
    if (Notification.permission === 'granted') { updateNotifyBtn(); return; }
    Notification.requestPermission().then(function (perm) {
      updateNotifyBtn();
      if (perm === 'granted') {
        try { new Notification('Уведомления включены', { body: 'Напомним о матчах за 15 минут до начала.', tag: 'football-notify' }); } catch (e) {}
        startNotifyTimer();
      }
    }).catch(function () {});
  }

  function sendNotify(title, body, tag) {
    try {
      if (!notifSupported() || Notification.permission !== 'granted') return;
      var st = notifyState();
      var now = Date.now();
      if (st.last && st.last[tag] && now - st.last[tag] < 10 * 60 * 1000) return; // не чаще раза в 10 мин
      st.last = st.last || {}; st.last[tag] = now;
      notifyStore(st);
      new Notification(title, { body: body, tag: tag });
    } catch (e) {}
  }

  function checkUpcomingNotifications() {
    if (!notifSupported() || Notification.permission !== 'granted') return;
    // ближайшие матчи: берём из fixturesAll (если загружены) или из /api/bets
    var now = Date.now();
    var list = fixturesAll || [];
    list.forEach(function (f) {
      if (!f || f.played || !f.time) return;
      var iso = ddmmyyyyToISOStore(f.originalDate || f.date);
      if (!iso) return;
      // время в Москве (UTC+3)
      var parts = String(f.time).match(/^(d{1,2}):(d{2})$/);
      if (!parts) return;
      var m = iso.match(/^(d{4})-(d{2})-(d{2})$/);
      var ts = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(parts[1]) - 3, Number(parts[2]));
      var diff = ts - now;
      if (diff > 0 && diff <= 15 * 60 * 1000) {
        sendNotify('Матч скоро начнётся: ' + f.home.name + ' — ' + f.away.name,
          'Начало в ' + f.time + ' (КЛГ) · ' + (f.competition || ''), 'match-' + f.home.id + '-' + f.away.id);
      }
    });
  }

  function startNotifyTimer() {
    if (notifyTimer) return;
    notifyTimer = setInterval(checkUpcomingNotifications, 60 * 1000);
    checkUpcomingNotifications();
  }

  function notifyPredictionsReady(dates) {
    if (!notifSupported() || Notification.permission !== 'granted') return;
    var st = notifyState();
    var td = moscowTodayStr();
    if (st.notifiedDay === td) return;
    st.notifiedDay = td;
    notifyStore(st);
    sendNotify('Прогнозы на сегодня готовы', 'Матчи: ' + (dates && dates.length ? dates.map(fmtDateShort).join(', ') : td), 'preds-' + td);
  }

  // ---------- Вкладка «Турниры»: таблица лиги + бомбардиры ----------
  var LEAGUES = [
    { code: 'GB1', name: 'Premier League' },
    { code: 'ES1', name: 'LaLiga' },
    { code: 'L1', name: 'Bundesliga' },
    { code: 'IT1', name: 'Serie A' },
    { code: 'FR1', name: 'Ligue 1' },
    { code: 'CL', name: 'Champions League' }
  ];
  var leagueCache = {};

  function initLeaguesUi() {
    var sel = document.getElementById('league-select');
    if (!sel || sel._filled) return;
    sel._filled = true;
    LEAGUES.forEach(function (lg) {
      var o = document.createElement('option');
      o.value = lg.code; o.textContent = lg.name;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { loadLeague(this.value); });
    loadLeague(sel.value || 'GB1');
  }

  function loadLeague(code) {
    var status = document.getElementById('league-status');
    var body = document.getElementById('league-body');
    if (!body) return;
    if (leagueCache[code]) { renderLeague(code); return; }
    if (status) status.textContent = 'Загружаю…';
    fetchTimeout('/api/league?code=' + encodeURIComponent(code), 40000).then(readJson).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.error) || 'Ошибка');
      leagueCache[code] = r;
      renderLeague(code);
    }).catch(function (e) {
      if (status) status.textContent = 'Не удалось загрузить: ' + (e && e.message ? e.message : e);
    });
  }

  function renderLeague(code) {
    var data = leagueCache[code];
    var body = document.getElementById('league-body');
    var status = document.getElementById('league-status');
    if (!data || !body) return;
    if (status) status.textContent = data.league && data.league.name ? data.league.name : '';
    var table = data.table || [];
    var scorers = data.scorers || [];
    var html = '';

    html += '<h3 class="section-title">Таблица</h3><div class="table-wrap"><table class="league-table"><thead><tr>' +
      '<th>#</th><th class="tl">Команда</th><th>И</th><th>В</th><th>Н</th><th>П</th><th>Голы</th><th>±</th><th>О</th>' +
      '</tr></thead><tbody>';
    table.forEach(function (r) {
      html += '<tr><td>' + esc(r.rank) + '</td><td class="tl">' + esc(teamRuName(r.team)) + '</td>' +
        '<td>' + esc(r.played) + '</td><td>' + esc(r.wins) + '</td><td>' + esc(r.draws) + '</td><td>' + esc(r.losses) + '</td>' +
        '<td>' + esc(r.goals) + '</td><td>' + esc(r.diff) + '</td><td><b>' + esc(r.points) + '</b></td></tr>';
    });
    html += '</tbody></table></div>';

    html += '<h3 class="section-title" style="margin-top:16px">Лучшие бомбардиры</h3>';
    if (scorers.length) {
      html += '<div class="table-wrap"><table class="league-table"><thead><tr>' +
        '<th>#</th><th class="tl">Игрок</th><th class="tl">Клуб</th><th>Матчи</th><th>Голы</th>' +
        '</tr></thead><tbody>';
      scorers.slice(0, 15).forEach(function (s, i) {
        html += '<tr><td>' + (i + 1) + '</td><td class="tl">' + esc(s.name) + (s.position ? ' <span class="kv">' + esc(s.position) + '</span>' : '') + '</td>' +
          '<td class="tl">' + esc(s.club ? teamRuName(s.club.name, '', s.club.id) : '—') + '</td><td>' + esc(s.appearances != null ? s.appearances : '—') + '</td><td><b>' + esc(s.goals) + '</b></td></tr>';
      });
      html += '</tbody></table></div>';
    } else {
      html += '<p class="kv">Данные о бомбардирах недоступны.</p>';
    }
    body.innerHTML = html;
  }

  // Вкладки
  (function setupTabs() {
    var nav = document.getElementById('tabs');
    if (!nav) return;
    var buttons = nav.querySelectorAll('.tab');
    var panels = document.querySelectorAll('.tab-panel');
    function activate(name) {
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        var on = b.getAttribute('data-tab') === name;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      }
      for (var j = 0; j < panels.length; j++) {
        var p = panels[j];
        p.classList.toggle('active', p.id === 'panel-' + name);
      }
      try { history.replaceState(null, '', '#' + name); } catch (e) {}
      if (name === 'matches') loadFixtures();
      if (name === 'euro') loadFixturesEuro();
      if (name === 'national') loadFixturesNational();
      if (name === 'bets') renderBets();
      if (name === 'leagues') initLeaguesUi();
    }
    for (var k = 0; k < buttons.length; k++) {
      buttons[k].addEventListener('click', function () {
        activate(this.getAttribute('data-tab'));
      });
    }
    // Начальная вкладка из hash (если есть)
    var h = (location.hash || '').replace('#', '');
    if (h === 'bets' || h === 'matches' || h === 'info' || h === 'help' || h === 'leagues' || h === 'euro' || h === 'national') activate(h);
  })();

  // Уведомления: кнопка на вкладке «Информация» и таймер проверки матчей
  try { ensureNotifyUi(); } catch (e) {}
  try { renderTopOfDay(); } catch (e) {}
  try { if (notifSupported() && Notification.permission === 'granted') startNotifyTimer(); } catch (e) {}

})();
