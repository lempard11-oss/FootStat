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

    // Псевдо-команды (плейсхолдеры плей-офф)
    ['147969', 'qf2-losers-nor-eng', 'QF2 Losers UEFA Nations League (NOR-ENG)', ['проигравший 1/4 2 (Норвегия-Англия)']],
    ['147971', 'qf3-losers-ned-por', 'QF3 Losers UEFA Nations League (NED-POR)', ['проигравший 1/4 3 (Нидерланды-Португалия)']],
    ['147972', 'qf4-losers-bel-ger', 'QF4 Losers UEFA Nations League (BEL-GER)', ['проигравший 1/4 4 (Бельгия-Германия)']],
    ['147973', 'qf1-losers-esp-fra', 'QF1 Losers UEFA Nations League (ESP-FRA)', ['проигравший 1/4 1 (Испания-Франция)']],
    ['147974', 'winner-qf2-nor-eng', 'Winner QF2 UEFA Nations League (NOR-ENG)', ['победитель 1/4 2 (Норвегия-Англия)']],
    ['147975', 'winner-qf3-ned-por', 'Winner QF3 UEFA Nations League (NED-POR)', ['победитель 1/4 3 (Нидерланды-Португалия)']],
    ['147976', 'winner-qf1-esp-fra', 'Winner QF1 UEFA Nations League (ESP-FRA)', ['победитель 1/4 1 (Испания-Франция)']],
    ['147977', 'winner-qf4-bel-ger', 'Winner QF4 UEFA Nations League (BEL-GER)', ['победитель 1/4 4 (Бельгия-Германия)']],

    ['3300', 'portugal', 'Portugal', ['португалия', 'portugal']],

    // Дополнено: еврокубки и сборные
    ['413', 'lask', 'LASK', ['ласк', 'lask']],
    ['2441', 'aek-athen', 'AEK Athens', ['аек', 'аек афины', 'aek']],
    ['540', 'slovan-bratislava', 'Slovan Bratislava', ['слован', 'слован братислава', 'slovan']],
    ['63993', 'sabah-fk', 'Sabah FK', ['сабах', 'sabah']],
    ['239', 'viking-stavanger', 'Viking FK', ['викинг', 'викинг ставaнгер', 'viking']],
    ['941', 'fc-viktoria-pilsen', 'FC Viktoria Plzen', ['виктория', 'виктория пльзень', 'виктория пльзень', 'plzen']],
    ['279', 'ferencvaros-budapest', 'Ferencvárosi TC', ['ференцварош', 'ференцварош', 'ferencvaros']],
    ['53453', 'fc-ararat-armenia', 'FC Ararat-Armenia', ['арарат', 'арарат-армения', 'ararat']],
    ['710', 'nk-celje', 'NK Celje', ['целье', 'celje']],
    ['353', 'lillestrom-sk', 'Lillestrøm SK', ['лиллестрём', 'лиллестрем', 'lillestrom']],
    ['653', 'ofi-kreta', 'OFI Crete', ['офи', 'офи крит', 'ofi']],
    ['467', 'nec-nijmegen', 'NEC Nijmegen', ['нец', 'нец нимеген', 'nec']],
    ['2300', 'jagiellonia-bialystok', 'Jagiellonia Bialystok', ['ягеллония', 'ягеллония белосток', 'jagiellonia']],
    ['3948', 'royale-union-saint-gilloise', 'Union Saint-Gilloise', ['юнион', 'юнион сен-жиллуа', 'union']],
    ['2432', 'sc-uniao-torreense', 'SC União Torreense', ['торриенсе', 'uниао торриенсе', 'torreense']],
    ['156', 'levski-sofia', 'Levski Sofia', ['левски', 'левски софия', 'levski']],
    ['2976', 'hapoel-beer-sheva', 'Hapoel Beer Sheva', ['хапоэль', 'хапоэль беэр-шева', 'hapoel']],
    ['829', 'omonia-nikosia', 'Omonia Nicosia', ['омония', 'омония никоcия', 'omonia']],
    ['3262', 'deutschland', 'Germany', ['германия', 'germany']],
    ['3299', 'england', 'England', ['англия', 'england']],
    ['3375', 'spanien', 'Spain', ['испания', 'spain']],
    ['3376', 'italien', 'Italy', ['италия', 'italy']],
    ['3377', 'frankreich', 'France', ['франция', 'france']],
    ['3378', 'griechenland', 'Greece', ['греция', 'greece']],
    ['3379', 'niederlande', 'Netherlands', ['нидерланды', 'голландия', 'netherlands']],
    ['3380', 'schottland', 'Scotland', ['шотландия', 'scotland']],
    ['3381', 'turkei', 'Turkiye', ['турция', 'turkiye']],
    ['3382', 'belgien', 'Belgium', ['бельгия', 'belgium']],
    ['3383', 'osterreich', 'Austria', ['австрия', 'austria']],
    ['3384', 'schweiz', 'Switzerland', ['швейцария', 'switzerland']],
    ['3394', 'bulgarien', 'Bulgaria', ['болгария', 'bulgaria']],
    ['3436', 'danemark', 'Denmark', ['дания', 'denmark']],
    ['3438', 'serbien', 'Serbia', ['сербия', 'serbia']],
    ['3439', 'brasilien', 'Brazil', ['бразилия', 'brazil']],
    ['3440', 'norwegen', 'Norway', ['норвегия', 'norway']],
    ['3442', 'polen', 'Poland', ['польша', 'poland']],
    ['3443', 'finnland', 'Finland', ['финляндия', 'finland']],
    ['3445', 'tschechien', 'Czechia', ['чехия', 'czechia', 'чешская республика']],
    ['3446', 'bosnien-herzegowina', 'Bosnia-Herzegovina', ['босния', 'босния и герцеговина', 'bosnia']],
    ['3447', 'rumanien', 'Romania', ['румыния', 'romania']],
    ['3450', 'belarus', 'Belarus', ['беларусь', 'белоруссия', 'belarus']],
    ['3468', 'ungarn', 'Hungary', ['венгрия', 'hungary']],
    ['3503', 'slowakei', 'Slovakia', ['словакия', 'slovakia']],
    ['3509', 'irland', 'Republic of Ireland', ['ирландия', 'республика ирландия', 'ireland']],
    ['3555', 'lettland', 'Latvia', ['латвия', 'latvia']],
    ['3556', 'kroatien', 'Croatia', ['хорватия', 'croatia']],
    ['3557', 'schweden', 'Sweden', ['швеция', 'sweden']],
    ['3561', 'albanien', 'Albania', ['албания', 'albania']],
    ['3574', 'island', 'Iceland', ['исландия', 'iceland']],
    ['3580', 'luxemburg', 'Luxembourg', ['люксембург', 'luxembourg']],
    ['3587', 'malta', 'Malta', ['мальта', 'malta']],
    ['3588', 'slowenien', 'Slovenia', ['словения', 'slovenia']],
    ['3668', 'zypern', 'Cyprus', ['кипр', 'cyprus']],
    ['3669', 'georgien', 'Georgia', ['грузия', 'georgia']],
    ['3699', 'ukraine', 'Ukraine', ['украина', 'ukraine']],
    ['37574', 'gibraltar', 'Gibraltar', ['гибралтар', 'gibraltar']],
    ['3851', 'litauen', 'Lithuania', ['литва', 'lithuania']],
    ['3864', 'wales', 'Wales', ['уэльс', 'wales']],
    ['5147', 'vaem', 'United Arab Emirates', ['оаэ', 'объединённые арабские эмираты', 'uae']],
    ['5148', 'nordmazedonien', 'North Macedonia', ['северная македония', 'north macedonia']],
    ['53982', 'kosovo', 'Kosovo', ['косово', 'kosovo']],
    ['5547', 'israel', 'Israel', ['израиль', 'israel']],
    ['5673', 'liechtenstein', 'Liechtenstein', ['лихтенштейн', 'liechtenstein']],
    ['5674', 'nordirland', 'Northern Ireland', ['северная ирландия', 'northern ireland']],
    ['6090', 'moldawien', 'Moldova', ['молдавия', 'молдова', 'moldova']],
    ['6133', 'estland', 'Estonia', ['эстония', 'estonia']],
    ['6219', 'armenien', 'Armenia', ['армения', 'armenia']],
    ['8605', 'aserbaidschan', 'Azerbaijan', ['азербайджан', 'azerbaijan']],
    ['9110', 'kasachstan', 'Kazakhstan', ['казахстан', 'kazakhstan']],
    ['9173', 'faroer', 'Faroe Islands', ['фарерские острова', 'фареры', 'faroe']],
    ['10521', 'san-marino', 'San Marino', ['сан-марино', 'san marino']],
    ['10533', 'andorra', 'Andorra', ['андорра', 'andorra']],
    ['11953', 'montenegro', 'Montenegro', ['черногория', 'montenegro']],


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
