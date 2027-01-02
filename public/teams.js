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
    ['8793', 'red-bull-bragantino', 'Red Bull Bragantino', ['брагантино', 'bragantino']],

    // Дополнено: команды из расписания
    ['3', '1-fc-koln', '1.FC Köln', ['кёльн', 'кёльн 1 фк', 'koln']],
    ['290', 'aj-auxerre', 'AJ Auxerre', ['оксер', 'auxerre']],
    ['1108', 'deportivo-alaves', 'Alavés', ['алавес', 'alaves']],
    ['1420', 'sco-angers', 'Angers SCO', ['анже', 'angers']],
    ['167', 'fc-augsburg', 'Augsburg', ['аугсбург', 'augsburg']],
    ['989', 'afc-bournemouth', 'Bournemouth', ['борнмут', 'bournemouth']],
    ['331', 'ca-osasuna', 'CA Osasuna', ['осасуна', 'osasuna']],
    ['1390', 'cagliari-calcio', 'Cagliari', ['кальяри', 'cagliari']],
    ['940', 'celta-vigo', 'Celta', ['сельта', 'сельта виго', 'celta']],
    ['1047', 'como-1907', 'Como', ['комо', 'como']],
    ['990', 'coventry-city', 'Coventry', ['ковентри', 'coventry']],
    ['897', 'deportivo-la-coruna', 'Dep. A Coruña', ['депортиво', 'ла корунья', 'deportivo']],
    ['1531', 'fc-elche', 'Elche CF', ['эльче', 'elche']],
    ['714', 'espanyol-barcelona', 'Espanyol', ['эспаньол', 'espanyol']],
    ['1158', 'fc-lorient', 'FC Lorient', ['лориан', 'lorient']],
    ['8970', 'frosinone-calcio', 'Frosinone', ['фрозиноне', 'frosinone']],
    ['252', 'genua-cfc', 'Genoa', ['генуя', 'genoa']],
    ['3709', 'fc-getafe', 'Getafe', ['хетафе', 'getafe']],
    ['41', 'hamburger-sv', 'Hamburg', ['гамбург', 'hamburg']],
    ['3008', 'hull-city', 'Hull City', ['халл', 'халл сити', 'hull']],
    ['677', 'ipswich-town', 'Ipswich', ['ипсвич', 'ipswich']],
    ['738', 'ac-le-havre', 'Le Havre AC', ['гавр', 'ле авр', 'le havre']],
    ['1164', 'le-mans-fc', 'Le Mans FC', ['ле ман', 'le mans']],
    ['1005', 'us-lecce', 'Lecce', ['лечче', 'lecce']],
    ['399', 'leeds-united', 'Leeds', ['лидс', 'лидс юнайтед', 'leeds']],
    ['826', 'rc-lens', 'Lens', ['ланс', 'lens']],
    ['3368', 'ud-levante', 'Levante', ['леванте', 'levante']],
    ['39', '1-fsv-mainz-05', 'Mainz', ['майнц', 'mainz']],
    ['1084', 'fc-malaga', 'Málaga CF', ['малага', 'malaga']],
    ['2919', 'ac-monza', 'Monza', ['монца', 'monza']],
    ['417', 'ogc-nizza', 'Nice', ['ницца', 'nice']],
    ['10004', 'paris-fc', 'Paris FC', ['париж', 'paris fc']],
    ['130', 'parma-calcio-1913', 'Parma', ['парма', 'parma']],
    ['667', 'rc-strassburg-alsace', 'R. Strasbourg', ['страсбур', 'strasbourg']],
    ['630', 'racing-santander', 'Racing', ['расинг', 'сантандер', 'racing']],
    ['367', 'rayo-vallecano', 'Rayo Vallecano', ['райо вальекано', 'райо', 'rayo']],
    ['273', 'fc-stade-rennes', 'Rennes', ['ренн', 'rennes']],
    ['12', 'as-rom', 'Roma', ['рома', 'roma']],
    ['6574', 'us-sassuolo', 'Sassuolo', ['сассуоло', 'sassuolo']],
    ['127', 'sc-paderborn-07', 'SC Paderborn', ['падерборн', 'paderborn']],
    ['3911', 'stade-brest-29', 'Stade Brestois', ['брест', 'stade brestois']],
    ['289', 'afc-sunderland', 'Sunderland', ['сандерленд', 'sunderland']],
    ['64', 'sv-07-elversberg', 'SV Elversberg', ['элверсберг', 'elversberg']],
    ['415', 'fc-toulouse', 'Toulouse', ['тулуза', 'toulouse']],
    ['1095', 'es-troyes-ac', 'Troyes', ['труа', 'troyes']],
    ['89', '1-fc-union-berlin', 'Union Berlin', ['унион берлин', 'унион', 'union berlin']],
    ['607', 'venezia-fc', 'Venezia', ['венеция', 'venezia']],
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
