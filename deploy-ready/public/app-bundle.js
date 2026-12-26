(function () {
  'use strict';


  // Раскладка клавиатуры: русские буквы, набранные в латинской раскладке (например «арсенал» -> «fhctyfk»).
  var LAT_TO_RU = { q:'й', w:'ц', e:'у', r:'к', t:'е', y:'н', u:'г', i:'ш', o:'щ', p:'з', '[':'х', ']':'ъ', a:'ф', s:'ы', d:'в', f:'а', g:'п', h:'р', j:'о', k:'л', l:'д', ';':'ж', "'":'э', z:'я', x:'ч', c:'с', v:'м', b:'и', n:'т', m:'ь', ',':'б', '.':'ю', '`':'ё' };

  function translitLayout(s) {
    return String(s || '').replace(/[a-z\[\]\;\'\,]/g, function (ch) { return LAT_TO_RU[ch] || ch; });
  }

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-z0-9а-я]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // [id, slug, name, синонимы]
  var RAW = [
    // Англия
    ['11', 'fc-arsenal', 'Arsenal FC', ['арсенал', 'arsenal']],
    ['631', 'fc-chelsea', 'Chelsea FC', ['челси', 'chelsea']],
    ['281', 'manchester-city', 'Manchester City', ['манчестер сити', 'ман сити', 'мсити', 'man city', 'manchester city', 'сити']],
    ['985', 'manchester-united', 'Manchester United', ['манчестер юнайтед', 'ман юнайтед', 'мю', 'man utd', 'man united', 'manchester united']],
    ['31', 'fc-liverpool', 'Liverpool FC', ['ливерпуль', 'liverpool']],
    ['148', 'tottenham-hotspur', 'Tottenham Hotspur', ['тоттенхэм', 'тоттенхем', 'шпоры', 'tottenham', 'spurs']],
    ['762', 'newcastle-united', 'Newcastle United', ['ньюкасл', 'newcastle']],
    ['405', 'aston-villa', 'Aston Villa', ['астон вилла', 'вилла', 'aston villa']],
    ['379', 'west-ham-united', 'West Ham United', ['вест хэм', 'вест хем', 'west ham']],
    ['29', 'fc-everton', 'Everton FC', ['эвертон', 'everton']],
    ['1237', 'brighton-amp-hove-albion', 'Brighton & Hove Albion', ['брайтон', 'брайтон энд хоув', 'brighton']],
    ['873', 'crystal-palace', 'Crystal Palace', ['кристал пэлас', 'кристал палас', 'crystal palace']],
    ['931', 'fc-fulham', 'Fulham FC', ['фулхэм', 'фулхем', 'fulham']],
    ['1148', 'fc-brentford', 'Brentford FC', ['брентфорд', 'brentford']],
    ['543', 'wolverhampton-wanderers', 'Wolverhampton Wanderers', ['волверхэмптон', 'вулвз', 'волвс', 'wolves', 'wolverhampton']],
    ['703', 'nottingham-forest', 'Nottingham Forest', ['ноттингем', 'ноттингем форест', 'форрест', 'nottingham forest']],
    // Испания
    ['131', 'fc-barcelona', 'FC Barcelona', ['барселона', 'барса', 'barcelona']],
    ['418', 'real-madrid', 'Real Madrid', ['реал мадрид', 'реал', 'real madrid', 'мадрид']],
    ['13', 'atletico-madrid', 'Atlético de Madrid', ['атлетико', 'атлетико мадрид', 'atletico', 'atletico madrid']],
    ['1050', 'fc-villarreal', 'Villarreal CF', ['вильярреал', 'villarreal']],
    ['681', 'real-sociedad-san-sebastian', 'Real Sociedad', ['реал сосьедад', 'сосьедад', 'real sociedad']],
    ['621', 'athletic-bilbao', 'Athletic Bilbao', ['атлетик', 'атлетик бильбао', 'бильбао', 'athletic bilbao']],
    ['368', 'fc-sevilla', 'Sevilla FC', ['севилья', 'sevilla']],
    ['1049', 'fc-valencia', 'Valencia CF', ['валенсия', 'valencia']],
    ['150', 'real-betis-sevilla', 'Real Betis', ['бетис', 'реал бетис', 'real betis']],
    // Германия
    ['27', 'fc-bayern-munchen', 'FC Bayern Munich', ['бавария', 'бавария мюнхен', 'bayern', 'bayern munich']],
    ['16', 'borussia-dortmund', 'Borussia Dortmund', ['боруссия дортмунд', 'дортмунд', 'боруссия', 'dortmund', 'bvb']],
    ['23826', 'rasenballsport-leipzig', 'RB Leipzig', ['лейпциг', 'rb leipzig', 'leipzig']],
    ['15', 'bayer-04-leverkusen', 'Bayer 04 Leverkusen', ['леверкузен', 'байер', 'leverkusen']],
    ['18', 'borussia-monchengladbach', 'Borussia Mönchengladbach', ['мёнхенгладбах', 'менхенгладбах', 'гладбах', 'gladbach']],
    ['24', 'eintracht-frankfurt', 'Eintracht Frankfurt', ['франкфурт', 'айнтрахт', 'frankfurt', 'eintracht']],
    ['60', 'sc-freiburg', 'SC Freiburg', ['фрайбург', 'freiburg']],
    ['79', 'vfb-stuttgart', 'VfB Stuttgart', ['штутгарт', 'stuttgart']],
    ['533', 'tsg-1899-hoffenheim', 'TSG 1899 Hoffenheim', ['хоффенхайм', 'hoffenheim']],
    ['86', 'sv-werder-bremen', 'Werder Bremen', ['бремен', 'вердер', 'werder']],
    ['82', 'vfl-wolfsburg', 'VfL Wolfsburg', ['вольфсбург', 'wolfsburg']],
    ['33', 'fc-schalke-04', 'FC Schalke 04', ['шальке', 'schalke']],
    // Италия
    ['506', 'juventus-turin', 'Juventus FC', ['ювентус', 'юве', 'juventus']],
    ['5', 'ac-mailand', 'AC Milan', ['милан', 'ac milan', 'миланский']],
    ['46', 'inter-mailand', 'Inter Milan', ['интер', 'интер милан', 'inter']],
    ['6195', 'ssc-neapel', 'SSC Napoli', ['наполи', 'napoli']],
    ['398', 'lazio-rom', 'SS Lazio', ['лацио', 'lazio', 'рим']],
    ['430', 'ac-florenz', 'ACF Fiorentina', ['фиорентина', 'флоренция', 'fiorentina']],
    ['800', 'atalanta-bergamo', 'Atalanta BC', ['аталанта', 'аталанта бергамо', 'atalanta', 'бергамо']],
    ['416', 'fc-turin', 'Torino FC', ['торино', 'torino']],
    ['1025', 'fc-bologna', 'Bologna FC 1909', ['болонья', 'bologna']],
    ['410', 'udinese-calcio', 'Udinese Calcio', ['удинезе', 'udinese']],
    ['5', 'as-roma', 'AS Roma', ['рома', 'as roma', 'рим']],
    // Франция
    ['583', 'fc-paris-saint-germain', 'Paris Saint-Germain', ['псж', 'париж', 'psg', 'paris', 'paris saint germain']],
    ['244', 'olympique-marseille', 'Olympique Marseille', ['марсель', 'marseille']],
    ['1041', 'olympique-lyon', 'Olympique Lyon', ['лион', 'lyon', 'olympique lyon']],
    ['162', 'as-monaco', 'AS Monaco', ['монако', 'monaco']],
    ['1082', 'losc-lille', 'LOSC Lille', ['лилль', 'lille', 'лоск']],
    // Португалия
    ['294', 'benfica-lissabon', 'SL Benfica', ['бенфика', 'benfica', 'лиссабон']],
    ['720', 'fc-porto', 'FC Porto', ['порту', 'porto']],
    ['336', 'sporting-lissabon', 'Sporting CP', ['спортинг', 'спортинг лиссабон', 'sporting', 'лиссабон']],
    ['1075', 'sc-braga', 'SC Braga', ['брага', 'braga']],
    // Нидерланды / Бельгия
    ['610', 'ajax-amsterdam', 'Ajax Amsterdam', ['айакс', 'ajax', 'амстердам']],
    ['383', 'psv-eindhoven', 'PSV Eindhoven', ['псв', 'эйндховен', 'psv']],
    ['234', 'feyenoord-rotterdam', 'Feyenoord Rotterdam', ['фейеноорд', 'фейенорд', 'феенорд', 'фейнорд', 'feyenoord', 'роттердам']],
    ['1090', 'az-alkmaar', 'AZ Alkmaar', ['аз', 'алкамар', 'alkmaar', 'az alkmaar']],
    
    ['1184', 'krc-genk', 'KRC Genk', ['генк', 'genk']],
    ['58', 'rsc-anderlecht', 'RSC Anderlecht', ['андерлехт', 'anderlecht']],
    ['2282', 'fc-brugge', 'Club Brugge KV', ['брюгге', 'brugge', 'club brugge']],
    // Россия / Украина
    ['964', 'zenit-st-petersburg', 'Zenit St. Petersburg', ['зенит', 'зенит спб', 'zenit', 'питер']],
    ['2410', 'zska-moskau', 'CSKA Moscow', ['цска', 'cska']],
    ['232', 'spartak-moskau', 'Spartak Moscow', ['спартак', 'спартак москва', 'spartak']],
    ['932', 'lomotiv-moskau', 'Lokomotiv Moscow', ['локомотив', 'локо', 'lokomotiv']],
    ['121', 'dinamo-moskau', 'Dynamo Moscow', ['динамо', 'динамо москва', 'dynamo']],
    ['16704', 'fk-krasnodar', 'FC Krasnodar', ['краснодар', 'krasnodar']],
    ['1083', 'fk-rostov', 'FC Rostov', ['ростов', 'rostov']],
    ['3725', 'akhmat-grozny', 'Akhmat Grozny', ['ахмат', 'грозный', 'akhmat']],
    ['1186', 'torpedo-moskau', 'Torpedo Moscow', ['торпедо', 'torpedo']],
    ['11127', 'ural-ekaterinburg', 'Ural Yekaterinburg', ['урал', 'ural']],
    ['14589', 'fk-orenburg', 'FC Orenburg', ['оренбург', 'orenburg']],
    ['2741', 'baltika-kaliningrad', 'Baltika Kaliningrad', ['балтика', 'baltika', 'калининград']],
    ['660', 'shakhtar-donetsk', 'Shakhtar Donetsk', ['шахтер', 'шахтёр', 'shakhtar']],
    ['338', 'dynamo-kiew', 'Dynamo Kyiv', ['динамо киев', 'киев', 'dynamo kyiv']],
    // Турция / Шотландия / прочие
    ['141', 'galatasaray-istanbul', 'Galatasaray', ['галатасарай', 'galatasaray']],
    ['36', 'fenerbahce-istanbul', 'Fenerbahce', ['фенербахче', 'fenerbahce']],
    ['114', 'besiktas-istanbul', 'Beşiktaş JK', ['бешикташ', 'besiktas']],
    ['449', 'trabzonspor', 'Trabzonspor', ['трабзонспор', 'trabzonspor']],
    ['371', 'celtic-glasgow', 'Celtic FC', ['селтик', 'celtic', 'глазго']],
    ['124', 'glasgow-rangers', 'Rangers FC', ['рейнджерс', 'rangers']],
    // Чехия / Польша / Австрия / Швейцария / Дания / Сербия / Хорватия
    ['190', 'fc-kopenhagen', 'FC Copenhagen', ['копенгаген', 'copenhagen']],
    ['62', 'sk-slavia-prag', 'SK Slavia Prague', ['славия', 'славия прага', 'slavia']],
    ['197', 'ac-sparta-prag', 'AC Sparta Praha', ['спарта', 'спарта прага', 'sparta']],
    ['255', 'legia-warschau', 'Legia Warszawa', ['легия', 'легия варшава', 'legia', 'варшава']],
    ['238', 'lech-posen', 'Lech Poznan', ['лех', 'лех познань', 'lech', 'познань']],
    ['26', 'fc-basel-1893', 'FC Basel 1893', ['базель', 'basel']],
    ['452', 'bsc-young-boys', 'BSC Young Boys', ['янг бойз', 'young boys', 'берн']],
    ['409', 'red-bull-salzburg', 'Red Bull Salzburg', ['зальцбург', 'salzburg']],
    ['122', 'sk-sturm-graz', 'SK Sturm Graz', ['штурм', 'штурм грац', 'sturm']],
    ['170', 'sk-rapid-wien', 'Rapid Vienna', ['рапид', 'рапид вена', 'rapid']],
    ['669', 'fk-partizan-belgrad', 'FK Partizan Belgrade', ['партизан', 'partizan', 'белград']],
    ['159', 'roter-stern-belgrad', 'Red Star Belgrade', ['црвена звезда', 'звезда', 'red star']],
    ['419', 'gnk-dinamo-zagreb', 'GNK Dinamo Zagreb', ['динамо загреб', 'загреб', 'dinamo zagreb']],
    ['8793', 'red-bull-bragantino', 'Red Bull Bragantino', ['брагантино', 'bragantino']]
  ];

  var entries = [];
  var seen = Object.create(null);

  RAW.forEach(function (row) {
    var id = row[0];
    var slug = row[1];
    if (!id || !slug) return;
    var key = id + '|' + slug;
    if (seen[key]) return;
    seen[key] = true;
    var aliases = (row[3] || []).map(norm).filter(Boolean);
    entries.push({
      id: id,
      slug: slug,
      name: row[2],
      source: 'tm',
      badge: 'https://img.a.transfermarkt.technology/wappen/medium/' + id + '.png',
      aliases: aliases
    });
  });

  function pickTeam(row) {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      source: row.source,
      badge: row.badge
    };
  }

  window.SUGEEST_TEAMS = entries;

  function searchNormalized(q) {
    if (!q || q.length < 2) return [];
    var scored = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var best = -1;
      for (var k = 0; k < e.aliases.length; k++) {
        var a = e.aliases[k];
        if (!a) continue;
        var s = -1;
        if (a === q) s = 100;
        else if (a.indexOf(q) === 0) s = 80;
        else if (q.indexOf(a) === 0) s = 60;
        else if (a.indexOf(q) >= 0) s = 40;
        if (s > best) best = s;
      }
      if (best < 0) continue;
      scored.push({ row: e, score: best });
    }
    scored.sort(function (x, y) {
      return y.score - x.score || x.row.name.localeCompare(y.row.name);
    });
    return scored.slice(0, 8).map(function (x) { return pickTeam(x.row); });
  }

  window.localTeamSearch = function (query) {
    var q = norm(query);
    var direct = searchNormalized(q);
    if (direct.length) return direct;
    // Если ничего не нашлось — переводим из латинской раскладки (частая опечатка).
    var alt = norm(translitLayout(String(query || '').toLowerCase()));
    if (alt && alt !== q) return searchNormalized(alt);
    return [];
  };

  // Совмещаем локальные результаты с серверными (без дублей по названию).
  window.mergeTeams = function (local, remote, limit) {
    var out = [];
    var seenName = Object.create(null);
    function push(t) {
      if (!t || !t.name) return;
      var key = t.name.toLowerCase();
      if (seenName[key]) return;
      seenName[key] = true;
      out.push(t);
    }
    (local || []).forEach(push);
    (remote || []).forEach(push);
    return out.slice(0, limit || 12);
  };
})();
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
        return '<tr class="' + (mine ? 'me' : '') + '"><td>' + esc(r.rank) + '</td><td class="tl">' + esc(r.team) + '</td>' +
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
      '<div class="mb-main"><div class="mb-teams"><div class="mb-team"><span class="mb-logo-wrap">' + (m.homeBadge ? '<img class="mb-logo" src="' + esc(m.homeBadge) + '" alt="">' : '<span class="mb-logo logo-fallback">⚽</span>') + '</span><span class="mb-name">' + esc(m.homeName) + '</span></div>' +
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
    var teamsRow = '<div class="mb-teams">' +
      '<div class="mb-team"><span class="mb-logo-wrap">' + homeLogo + '</span><span class="mb-name">' + esc(m.homeName) + '</span></div>' +
      '<span class="mb-vs">VS</span>' +
      '<div class="mb-team"><span class="mb-logo-wrap">' + awayLogo + '</span><span class="mb-name">' + esc(m.awayName) + '</span></div>' +
      '</div>';
    var metaText = m.found
      ? fmtDate(m.date) + (m.competition ? ' · ' + esc(m.competition) : '')
      : 'Очный матч не найден в календаре. Прогноз построен при условии, что ' + esc(m.homeName) + ' играет дома.';
    html += '<div class="result-section match-banner">' +
      '<div class="mb-main">' + teamsRow + '<div class="m-meta">' + metaText + '</div></div>' +
      '<span class="badge">' + (m.found ? 'Ближайший матч' : 'Календарь не найден') + '</span></div>';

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
})();