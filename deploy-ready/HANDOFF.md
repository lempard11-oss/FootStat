# Итоги сессии и план продолжения (handoff)

## Проверка 2026-12-25 (новая сессия, состояние перед деплоем)
- Тесты `test/analysis.test.cjs`: **6/6 pass** (запуск через встроенный в DSH Node v24.21; `node` в PATH системы не установлен!).
- Локальный сервер запускается и работает: `/api/health` 200, `/` 200.
- Живой сквозной тест (Arsenal vs Chelsea, Transfermarkt): поиск OK (7 и 6 команд), анализ OK за ~4 с: 10 последних матчей у обоих, состав, трофеи (6 у Arsenal), слухи (12), таблица (20 строк), прогноз 28.2/24.8/47.0, 16 строк сравнения, предупреждений нет.
- Фото тренера через `/api/team-photo`: Arsenal → Mikel Arteta (фото Transfermarkt), Chelsea → Xabi Alonso — OK.
- `thesportsdb.com` с этого ПК не отвечает (таймаут 10 с) — резервный источник недоступен, основной Transfermarkt работает.
- GitHub-репозиторий `lempard11-oss/FootStat` (ветка main, pushed 2026-12-25T12:14:50Z): все 13 git-blob SHA1 полностью совпадают с `deploy-ready/` — он идентичен локальному коду, загружать заново не нужно.
- Render: сервиса нет (пробыимённых URL → 404); `dashboard.render.com/register` открывается, `render.com` (главная) — таймаут. Нужна регистрация/вход пользователя на Render, после этого — New + → Blueprint → `FootStat` (render.yaml подставит настройки).
- Прочее: `node` в PATH системы отсутствует; оба адреса `localhost:3000` / `10.30.255.60:3000` из `Текстовый документ.txt` сейчас не работают (сервер не запущен); папка `tools` пуста; `.cache` в `deploy-ready` игнорируется `.gitignore`.

## Где проект
Папка: `\\bssnas.bss.local\Data BSS\05_Персональные папки\ПТО\Соловей\Работа\3. ПО\Foot`
(она же текущая рабочая папка). Код лежит на сетевом диске — доступен с другого ПК по этому же пути.

## Что уже сделано (готово и проверено)
Веб-приложение (Node.js без внешних зависимостей + HTML/CSS/JS, адаптивное под ПК/телефон/планшет):
- поиск команд (Transfermarkt, резерв — TheSportsDB), логотипы клубов;
- по выбору команды в боковых областях / карточке показывается **фото главного тренера**; цепочка поиска: Transfermarkt → Википедия → поиск картинок в интернете → фото тренировки → TheSportsDB; имя тренера подписывается;
- анализ: последние 10 матчей, форма, травмы, сравнительная таблица, прогноз (модель Пуассона: 1/X/2, двойной шанс, тотал 2.5, обе забьют, точный счёт, уверенность);
- новые блоки: **стоимость состава**, **выигранные трофеи** (перед сравнительной таблицей); **свежие слухи**, **состав команды** (с пометкой «новичок» для новичков сезона) (перед последними матчами); **следующие 5 матчей**, **турнирная таблица** с подсветкой своей команды (после последних матчей);
- футбольный фон (газон + разметка), сделан ярче;
- все внешние картинки идут через серверный прокси `/api/image`; данные кэшируются в `.cache` (папка игнорируется git).

Тесты: `npm test` — 6/6 пройдены (`test/analysis.test.cjs`).

## Запуск локально
```bash
node server.js        # или start.bat на Windows, или npm start
```
- с этого ПК: `http://localhost:3000`
- из локальной сети: `http://10.30.255.60:3000` (IP может измениться — смотри вывод при запуске)
- брандмауэр: правило для порта 3000 не добавлено (нужны права админа). На хосте можно запустить `allow_firewall.bat` от администратора — тогда ЛЮБОЙ ПК в этой сети откроет `http://<IP>:3000` без файлов на клиенте.

## Деплой (не завершён)
Код загружен в GitHub-репозиторий (публичный, ветка main):
`https://github.com/lempard11-oss/FootStat`
Проверено через GitHub API: в корне лежат `server.js`, `package.json`, `render.yaml`, `Dockerfile`, папки `lib` (5 файлов) и `public` (4 файла). Всё готово к хостингу.

Что осталось (единственный невыполненный пункт): задеплоить на бесплатный хостинг и получить публичную ссылку.
Следующий шаг: пользователь регистрируется/входит на `https://dashboard.render.com/register` (email+пароль или GitHub), затем New + → Blueprint → репозиторий `FootStat` → Create. render.yaml уже в репозитории (plan free, region frankfurt, buildCommand `npm install`, startCommand `node server.js`, healthCheckPath `/api/health`, NODE_VERSION 22). Первый рендер можно проверить на `https://<имя>.onrender.com/api/health`.
- **Render**: главная `render.com` у пользователя не открывается, но `https://dashboard.render.com` открывается; вход через GitHub/Google не срабатывал («We couldn't complete sign-in»). Следующий шаг — попробовать регистрацию **по email+паролю**: `https://dashboard.render.com/register` → «Don't have an account?» → Gmail+пароль; затем New + → Blueprint/Web Service → репозиторий `FootStat`.
  Настройки сервиса: Runtime Node, Build Command `npm install`, Start Command `node server.js`, Instance Type Free, Region Frankfurt, env `NODE_VERSION=22`. В репозитории уже есть `render.yaml`, Render может применить его сам (Blueprint).
- Если Render не получится — доступные из сети альтернативы (проверено, открываются): **Koyeb** (`https://app.koyeb.com/auth/signin`), Railway (`https://railway.com/login`), Zeabur, Vercel, Netlify. Нужен хостинг, поддерживающий постоянный Node-процесс (Koyeb/Railway подходят; Vercel/Netlify serverless могут не подойти из-за таймаутов).
- Бесплатные анонимные туннели пробовал — в этой сети не годятся: Cloudflare quick tunnel рвёт соединение, localhost.run сильно тормозит, pinggy не поднялся. Файл cloudflared удалён из проекта (в `tools` мог остаться заблокированный 0-байтный остаток — можно игнорировать/удалить).

## Деплой: итог по хостингам (сессия 2026-12-25)
- **Render** — не удалось: у пользователя не срабатывал вход (GitHub/Google, «We couldn't complete sign-in»), `render.com` тайм-аутит; `dashboard.render.com` открывается.
- **Koyeb** — страницы отвечают, но пользователь говорит, что «не открывается»; API без токена — 401. Учётка не создана.
- **Railway** — пользователь вошёл (Chrome, «Судебный процесс», репо видно), но на `/new` при вводе `https://github.com/lempard11-oss/FootStat` → тост «Не удалось получить» — это ошибка получения списка/доступа к GitHub-репозиториям (GitHub App интеграция). Запасной путь Railway — CLI/Railway API. (Неавторизованный `projectCreate` в GraphQL один раз вернул id и `projectDelete` его удалил — анонимный API Railway не использовать!)
- **Vercel** — выбран как самый простой: страницы `/drop`, `/new/clone`, `/new` открываются из сети (200). Добавлены **`api/index.js`** (адаптер: `server.emit('request', req, res)`) и **`vercel.json`** (framework null, install `npm install --omit=dev`, rewrite `/(.*)` → `/api/index`, maxDuration 60 с). Проверено локально: `/api/health` → 200 `{"ok":true,...}`, `/` → 200, `/styles.css` и `/app.js` → 200; тесты 6/6.
  Следующий шаг (нужен человек): войти на https://vercel.com/login (через GitHub `lempard11-oss`), затем открыть:
  `https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flempard11-oss%2FFootStat` → Next → Deploy → получить `https://<проект>.vercel.app`, проверить `/api/health`.
  (Vercel Drop без аккаунта — только статика; для нашего Node-сервера нужен вход. Аккаунт бесплатный Hobby; личный некоммерческий проект допустим.)
  ВАЖНО: `api/index.js` и `vercel.json` пока НЕ загружены в GitHub. Если пользователь деплоит через Vercel clone-ссылку — сначала нужно загрузить эти 2 файла в репозиторий (GitHub API без токена писать не может; либо пользователь через GitHub Web UI: Add file → Upload files).

## Важные файлы проекта
- `api/index.js` — адаптер для Vercel (serverless-функция вызывает `server.emit('request', req, res)`)
- `vercel.json` — настройки Vercel (rewrite `/(.*)` → `/api/index`, maxDuration 60 с)
- `server.js` — HTTP-сервер и API (`/api/search`, `/api/analysis`, `/api/team-photo`, `/api/image`, `/api/health`)
- `lib/transfermarkt.js` — поиск, календарь, травмы, тренер, состав, слухи, трофеи, таблица
- `lib/photos.js` — поиск фото тренера/тренировки (Википедия, DuckDuckGo, проверка загрузки, кэш)
- `lib/thesportsdb.js` — резервный источник (ключ 123)
- `lib/analysis.js` — статистика, сравнение, модель Пуассона
- `lib/http.js` — загрузка с повторами/кэшем
- `public/` — интерфейс (`index.html`, `styles.css`, `app.js`, `football-bg.svg`)
- `deploy-ready/` — копия ровно тех файлов, что загружены в GitHub (если код меняется — обнови и её, и репозиторий)
- `DEPLOY.md` — подробная инструкция по Render/Railway
- `README.md` — описание и запуск

## Деплой: как шли и где остановились (сессия 2026-12-25, вторая часть)
Пользователь не может войти: **Vercel** → «Для подтверждения вашей учетной записи требуется дополнительная информация. Заполните форму восстановления учетной записи» (anti-fraud блокада аккаунта; по одному клику войти нельзя). Railway → тост «Не удалось получить» при вводе репо (GitHub App). Render → вход GitHub/Google не работал; `render.com` тайм-аут (но `dashboard.render.com` открывается). Koyeb → «не открывается» у пользователя. Cloudflare (dash) → 403 из сети (но challenges.cloudflare.com доступен). `thesportsdb.com` тайм-аут из сети.

Проверено с этого ПК (fetch, 200): `app.netlify.com/login` (GitHub/Google), `console.deno.com/login` (GitHub/Google + Turnstile, доступен), `dashboard.render.com/register`, `app.koyeb.com/auth/signin`, `vercel.com/login` (GitHub), `github.com`, `accounts.google.com`, `registry.npmjs.org` (Vercel CLI можно скачать).

**Кандидаты (вход через GitHub/Google — кнопки только у пользователя в браузере):**
1. **Deno Deploy** (проще всего): https://console.deno.com/login → «Sign in with GitHub» → Applications → New Playground (или Deploy Button: https://console.deno.com/new?clone=https://github.com/lempard11-oss/FootStat). Deno Deploy поддерживает node:http/fs/process (docs/deploy/api/runtime-node.md) — `server.js` запускается почти без изменений; надёжнее всего Playground + zip (или загрузка файлов). ⚠️ Deno Deploy закрывается в апреле 2027 (анонс «Deno is joining Cloudflare»).
2. **Netlify**: https://app.netlify.com/login (GitHub) → как serverless-функция нужен адаптер (пока не делал).
3. **Render**: https://dashboard.render.com/register → email+пароль (не GitHub/Google) или Blueprint; `render.yaml` в репо готов.
4. **Railway**: после входа — вместо GitHub-репо попробовать «Пустой проект» → Deploy from GitHub / CLI; Railway CLI можно запустить после авторизации пользователя (`railway login` откроет браузер), затем `railway up`.

Пока деплой не завершён — сайт доступен только локально: `node server.js` → http://localhost:3000 и http://<IP>:3000 (см. `start.bat`, `allow_firewall.bat` от админа для доступа из локальной сети).

### Netlify API (токен выдан пользователем 2026-12-25)
- Токен Personal access token передан в чат (не хранится в файлах; в сеансе использовался через переменную окружения NF_TOKEN).
- Site ID: `f6e66d3f-6042-4755-97f9-887eacb5ed6f`, account_slug: `lempard11-oss`, имя проекта: **football-analytics-ru** (переименовано через `PATCH /api/v1/sites/{id} {name:"footstat-lempard"}`; имя `footstat` занято — 422 "must be unique").
- Update deployment via API (без Drop): `POST https://api.netlify.com/api/v1/sites/{site_id}/deploys` с `Content-Type: application/zip` и телом `C:\Foot\footstat-netlify.zip`, заголовок `Authorization: Bearer <token>`; затем `GET /api/v1/deploys/{id}` до состояния `ready`.
- Переименование: `PATCH /api/v1/sites/{site_id}` с `{"name":"..."}`.
- Проверка: GET `/api/v1/sites/{id}` → `name`, `ssl_url`, `published_deploy`.

### Netlify — ЗАДЕПЛЕНО И ПРОВЕРЕНО! (2026-12-25)
**Публичный адрес: https://football-analytics-ru.netlify.app** (проект football-analytics-ru, team lempard11-oss, Free, site_id f6e66d3f-6042-4755-97f9-887eacb5ed6f). Передеплой через Drop (обновлённый zip) прошёл — версия с испорченным кэшем исправлена.

Живой тест (2026-12-25):
- `/api/health` → 200 `{"ok":true,...}`; `/` → 200 (HTML); `/styles.css` → 200 text/css; `/app.js` → 200; `/football-bg.svg` → 200.
- `/api/search?q=Arsenal` → 200, 7 команд (1.2 с); `Chelsea` → 6 команд.
- `/api/analysis` Chelsea–Arsenal → 200 (4.4 с): 10 матчей у обоих, состав, трофеи 6, слухи 12, таблица 20 строк, прогноз 28.2/24.8/47.0, уверенность 81, предупреждений нет.
- `/api/team-photo` Arsenal → 200, Mikel Arteta, фото Transfermarkt (0.3 с).
- `/api/image` (прокси) → 200 image/png 8874 байт (первый вызов один раз сбросил соединение — при повторе ок; возможно, cold start).
- Кэш в памяти серверлесс-функции (несколько минут); на диск не пишется.

**Как обновлять сайт в будущем:** после изменения кода пересобрать `C:\Foot\footstat-netlify.zip` (tar из server.js, package.json, lib, public, netlify, netlify.toml) и на https://app.netlify.com/projects/footstat-lempard/deploys перетащить zip в блок «Drop files to deploy» → «Опубликовать новую версию». Или настроить Git-деплой (репо `lempard11-oss/FootStat` не содержит netlify/ и netlify.toml — их надо загрузить на GitHub).
Если имя сайта не нравится — переименовать: Project configuration → General → Site name / Rename (будет `https://<имя>.netlify.app`).

### Netlify — задеплоено! (2026-12-25)
- Сайт: **https://football-analytics-ru.netlify.app** (проект football-analytics-ru, team lempard11-oss, план Free, site_id f6e66d3f-6042-4755-97f9-887eacb5ed6f). Сделан Public (после нажатия Make public — заработал, главная и стили отдаются 200).
- После первого деплоя `/api/health` падал 502: `ENOENT: mkdir '/var/task/.cache'` — на Netlify ФС только для чтения. **Исправлено**: `lib/http.js` и `lib/photos.js` — mkdir обёрнут в try/catch, при ошибке кэш работает в памяти (`memCache`), плюс чтение/запись проверяют `CACHE_DIR`.
- Проверено: тесты 6/6; локальный сервер 200; адаптер Netlify с «занятым» .cache (файл вместо папки — имитация read-only) — `/api/health` 200, `/api/search` 200, `/api/team-photo` 200 (Mikel Arteta).
- **Нужно передеплоить**: на странице проекта (`https://app.netlify.com/projects/footstat-lempard/deploys`) нажать «Drop new» и перетащить обновлённый `C:\Foot\footstat-netlify.zip` (в нём исправленные lib). После этого `/api/health` должен стать 200.
- `deploy-ready/` синхронизирован (lib/http.js, lib/photos.js обновлены).

### Готово под Netlify (пользователь вошёл 2026-12-25)
- **Netlify — пользователь залогинен** (Chrome, команда `lempard11-oss`, план Free, страница /teams/lempard11-oss/projects, блок «Drop files to deploy»).
- Добавлены: **`netlify/functions/api.mjs`** (v2-функция: `Request` → `server.emit('request')` → `Response`, `config.path = "/*"`, `preferStatic: true`), **`netlify.toml`** (`publish = "public"`, `functions = "netlify/functions"`).
- Проверено локально через адаптер (Node 24): `/api/health` 200, `/` 200 (2646 байт), `/styles.css` 200, `/api/search?q=Arsenal` 200, полный анализ Chelsea–Arsenal 200 за 3.2 с.
- Создан архив **`C:\Foot\footstat-netlify.zip`** (server.js, package.json, lib/, public/, netlify/, netlify.toml — 43 KB) для Drop.
- Следующий шаг (пользователь): https://app.netlify.com/ → Drop files to deploy → перетащить `C:\Foot\footstat-netlify.zip` → получить `https://<имя>.netlify.app` → проверить `/api/health`.
- Скопировано в `deploy-ready/`.
- Альтернатива кнопкой: https://app.netlify.com/start/deploy?repository=https://github.com/lempard11-oss/FootStat (но netlify/ и netlify.toml в GitHub ещё не загружены — только Drop).

### Готово под Deno Deploy (2026-12-25)
- Добавлен **`main.ts`** — точка входа для Deno Deploy (`createRequire` + `server.listen(PORT || 8000)`), проверена реальным **Deno 2.9.10** локально: `/api/health` 200, `/` 200, `/api/search` 7 команд, `/api/team-photo` → Mikel Arteta. `npm test` 6/6.
- Создан архив **`C:\Foot\footstat-deno.zip`** (server.js, main.ts, package.json, lib/, public/, api/, vercel.json, Dockerfile, render.yaml, .dockerignore) — для загрузки в Playground (перетащить zip в окно файлов).
- Обновлены `README.md` (раздел Deno Deploy + Vercel) и `deploy-ready/` (добавлены api/index.js, vercel.json, main.ts).
- Вход в Deno: https://console.deno.com/login («Sign in with GitHub», Turnstile доступен) → Applications → New Playground → zip → Deploy → адрес `https://<имя>.deno.dev`.
- Альтернатива: Deploy Button https://console.deno.com/new?clone=https://github.com/lempard11-oss/FootStat (⚠️ в репо нет main.ts — его нужно сначала загрузить на GitHub).
- ⚠️ Deno Deploy закрывается в апреле 2027.

## Актуальное состояние (2026-12-26)

### Публичный адрес и домен
- **Сайт: https://footballanalytics.ru** (пользовательский домен REG.RU, управление DNS в Netlify, зона `6b2ebf64c4e3d865a6950c63`, NS `dns1-4.p03.nsone.net`, SSL активен).
- Дубль: https://football-analytics-ru.netlify.app (site_id `f6e66d3f-6042-4755-97f9-887eacb5ed6f`). `www.footballanalytics.ru` → 301 на apex.
- Название страницы: «Аналитика футбола».
- ВАЖНО: API-деплой просто zip-ом (`POST /api/v1/sites/{id}/deploys`) **не собирает функции** (functions: 0 → `/api/*` 404). Обновлять только через Netlify UI → Deploys → «Drop files to deploy» (перетащить `C:\Foot\footstat-netlify.zip`), либо настроить Git-деплой. Восстановление рабочего деплоя: `POST /api/v1/sites/{id}/deploys/{deploy_id}/restore`.

### Что сделано 2026-12-26 (скорость загрузки команд и анализа)
- **Мгновенный поиск команд:** добавлен локальный справочник ~98 популярных клубов (`public/teams.js`, встроен в `index.html`) с русскими и латинскими синонимами и реальными id/slug Transfermarkt. Подсказки показываются сразу без сети; серверный `/api/search` дополняет их (mergeTeams) и при неудаче/таймауте поиск не «висит» (ретраи до 2, `fetchTimeout` 8 с).
- **Ускорен анализ:** в `lib/transfermarkt.js` независимые запросы (состав, слухи, трофеи, турнирная таблица, травмы) запускаются параллельно (`Promise.all`) вместо последовательного ожидания. Локально: ~3.1 с (раньше 3.9 с; на прогретом кэше 36 мс). Ответ `team-photo` таймаут запроса тренера снижен до 8 с.
- **Клиент:** `fetchTimeout`/`readJson` для поиска, фото, анализа; таймаут анализа 60 с; если дольше 20 с — сообщение «Всё ещё загружаю…»; понятные ошибки сети.
- **Страница:** убран тяжёлый инлайн base64-SVG фон (ускорение первой отрисовки), встроенный CSS+JS остаются одним файлом (1 запрос). Заголовок/футер обновлены.
- **Сервер:** `fs.readFile` в `serveStatic` читает с `{ encoding: 'utf8' }`.
- **Текущий `C:\Foot\footstat-netlify.zip` (212 КБ, без сжатия)** содержит все эти изменения. ВАЖНО: при сборке zip имена папок — через `/` (forward slash), иначе Netlify может распаковать неверно. Собирать store-zip’ом (без дефляции), тогда стандартный Expand-Archive его читает.
- Тесты `node --test test/analysis.test.cjs` — 6/6.

### Ещё одно ускорение (2026-12-26, второй заход — «всё равно долго»)
- **Главная причина медленного анализа:** `throttle()` в `lib/http.js` был глобальным — все запросы к Transfermarkt выстраивались в одну очередь с паузой 350 мс (~12 запросов × 350 мс ≈ 4 с). Теперь throttle привязан к ключу (URL/pass), независимые запросы идут параллельно; `minGapMs` по умолчанию 120, `retries` 2, `timeoutMs` 10000, есть `throttleKey` в опциях `fetchText`.
- Замеры: холодный полный анализ 0.8–1.4 с (было ~4 с + сеть), тёплый ~0.2 с.
- **Двухэтапный анализ:** `GET /api/analysis?...&fast=1` — только календарь + статистика + травмы, без состава/слухов/трофеев/таблицы (cold ~1.0–1.2 с). Клиент сначала показывает быстрый предварительный прогноз (`renderFast`), затем догружает полный анализ (в тесте fast 1.04 с → full 0.31 с на прогретом кэше).
- **Фото тренера** при выборе команды теперь запрашивается с задержкой 600 мс в фоне — не задерживает ввод/анализ и не «виснет» на `team-photo`.
- Netlify-адаптер `netlify/functions/api.mjs` упрощён (нет лишнего ожидания потока тела для GET).
- Текущий `C:\Foot\footstat-netlify.zip` — 219 520 байт, SHA256 `0F648D8CE16EA9DE9BC531E5DCEC2736671F5813958776B6502303553ED67ECC`.
- Напоминание: холодный старт serverless-функции Netlify может добавить 1–3 с; при нестабильной сети пользователя до Netlify это не лечится кодом.

### Ещё правки по жалобе «долго и в поиске команда» (2026-12-26 вечер)
- Диагностика с этой машины: live-страница 0.3–0.5 с, `fast` ~1.0–1.4 с, `full` ~1.1 с; но 4 из 10 загрузок `/` таймаутнули — это нестабильность канала до Netlify (у пользователя то же самое). Все «значимые» таймауты (health, search, оба анализа) — 200.
- Сделано: локальный справочник понимает **латинскую раскладку** (`fhctyfk` → «арсенал», `xtkcb` → «челси», `cgfhnfr` → «спартак») — `translitLayout` + `LAT_TO_RU` в `teams.js` и inline.
- Убраны `backdrop-filter: blur(8px)` и `background-attachment: fixed` (перерисовка страницы на каждый ввод/скролл могла тормозить на слабом ПК), добавлен `contain: layout paint` у `.dropdown`; подсказка «Ищу команду…» вместо «Поиск…».
- В локальных тестах: поиск «арсенал» — мгновенно, `localTeamSearch('fhctyfk')` → Arsenal FC; `fast` 1.0 с.
- **Следующий шаг:** пользователь задеплоит новый `C:\Foot\footstat-netlify.zip` (222 551 байт) через Drop и обновит страницу Ctrl+F5. В подвале страницы есть метка версии `v2026-12-26b` — по ней видно, что загружена новая версия (и что браузер сбросил старый кэш).

### Диагностика «нет метки версии» (2026-12-26)
- Живой HTML (https://footballanalytics.ru, 63490 байт) содержит translitLayout/localTeamSearch, но НЕ содержит метки `v2026-12-26b` — значит на сайт задеплоена сборка 222327 (до метки). Пользователь открывал `?v=2` → тот же HTML, метки нет. Т.е. не кэш, а именно старая сборка на CDN.
- В новой сборке добавлена диагностика: в футере `<span id="js-state">JS…</span>` (при выполнении скрипта станет «поиск: локальный OK»), класс `js-ok` на body, console.log `[football] script loaded…`; если `window.localTeamSearch` отсутствует (старая страница) — подсказка «Страница устарела — нажмите Ctrl+F5»; setupPicker обёрнут в try/catch.
- Новый zip: 223 849 байт, SHA256 `07A5F4E8F88F4A2263710741BC30E8C97428F08CB0421F210E500637EF3562B0`.
- Следующий шаг: задеплоить zip и проверить футер (должен быть v2026-12-26b и «поиск: локальный OK»).

### Диагностика «JS… в футере» и перенос скрипта (2026-12-26, вечер)
- На ПК и телефоне пользователь видел футер «v2026-12-26b · JS…» → скрипт не успевал/не выполнялся. Проверено headless Chrome: локальная страница и скачанная live-страница с HUD-скриптом выполняются нормально (js-ok, js-state='поиск: локальный OK'). Значит на устройствах страница просто ещё грузилась (обрывы канала до Netlify).
- Сделано: скрипт перенесён **выше футера** (сразу после main, до <footer>) — выполняется раньше; добавлен **tiny-скрипт с window.onerror/unhandledrejection**, который пишет текст ошибки в футер; js-state теперь обновляется на DOMContentLoaded (после появления span); версия футера — **v2026-12-26c**.
- Headless Chrome: js-state='поиск: локальный OK', js-ok, marker c. Тесты 6/6.
- Текущий zip: 224 415 байт, SHA256 `4F84C7E4BE26C32C93C00C4B8DCE77C776D1B4D41D8655D1420373DA99B65FF9`.

### Диагноз 2026-12-26 (вечер): Netlify Functions сбрасывают соединения
- Пользователь (ПК, DevTools): `GET https://footballanalytics.ru/?v=2 net::ERR_CONNECTION_RESET`. На телефоне по LTE тоже полоса загрузки висит.
- Мои замеры с этой машины: статика `/` отдаётся ~0.4–0.6 с (br ~18.8 КБ); вызовы функций `/api/health` часто **ECONNRESET через ~11 с** (несколько IP подряд), иногда 200 за 0.3–0.5 с. Переключение IP (75.2.60.5, 99.83.231.61) не лечит.
- Дополнительно Netlify после </html> вставляет async-скрипт `/.netlify/scripts/hud` (App overview) — отдельный сетевой запрос, может держать индикатор загрузки.
- Вывод: проблема — нестабильность доставки Netlify Functions из сети пользователя. Решение: увести проект на другой хостинг, который у пользователя работает.
- Подготовлено: `C:\Foot\footstat-deno.zip` (224 415 байт) с последней версией, `main.ts` присутствует; `console.deno.com` доступен (login 200). Спросить пользователя про Deno Deploy Playground (загрузка zip), запасной — Render (dashboard.render.com 200; render.yaml в проекте), либо Fly.io (200; нужна карта).

### Ретраи анализа + метка v2026-12-26d (2026-12-26)
- Замер /api/health 30 попыток: 25/30 ok (median 181 мс), 5 таймаутов; ранее на IP были ECONNRESET. Канал нестабильный.
- В `public/app.js` добавлен `fetchRetry(url, {attempts, timeoutMs})`; `fast`-анализ 2 попытки по 12 с, полный — 3 попытки по 15 с (с паузами 0.8 с / 1.6 с); /api/search — таймаут 5 с, 2 попытки; при обрыве соединения клиент не висит 60 с, а повторяет запрос.
- Версия в футере: `v2026-12-26d`. Headless Chrome: js-ok, js-state «поиск: локальный OK».
- Пересобраны `C:\Foot\footstat-netlify.zip` (226 064 байт) и `C:\Foot\footstat-deno.zip` (226 064 байт).

### Хостинг: Netlify деплой заблокирован кредитами, переезд (2026-12-26)
- Netlify API: \`403 Account credit usage exceeded - new deploys are blocked until credits are added\`.
- Тарифы Netlify: Free 300 кредитов/мес (жёсткий лимит, докупить нельзя); Personal $9/мес (1000 кредитов, пакеты 500=$5); Pro от $20/мес. Оплата: карта/Apple Pay/Google Pay; PayPal/крипта/QR-коды (СБП) НЕ принимаются.
- Пользователь не может оплатить картой → решили переезжать на бесплатный хостинг.
- Доступность: vercel.com/login 200, dashboard.render.com 200 (регистрация есть), console.deno.com/login 200 (GitHub), fly.io требует карту, dash.cloudflare.com 403, github.com/signup 403.
- Нет git/gh на ПК, нет GitHub-токена → Render (нужен git-репозиторий) сложно; Deno Deploy Playground (zip-загрузка) проще.
- Пересобран `C:\Foot\footstat-deno.zip` (257 583 байт) с актуальным кодом (main.ts, server.js, lib, public, netlify).
- Следующий шаг: пользователь один раз заходит на https://console.deno.com/login (GitHub) → New Playground → загрузить footstat-deno.zip → Deploy → прислать URL. Затем привязать домен footballanalytics.ru (DNS в REG.RU/NS Netlify — нужно поправить).

### Диагностика времени отклика (важно)
- Если сайт «долго работает» у пользователя — сначала открыть https://footballanalytics.ru/api/health . Если он отвечает быстро, а анализ/поиск — нет, это сеть до Netlify / холодный старт функции. Если даже `/api/health` висит — проблема канала до Netlify (у пользователя ~20–50% запросов к *.netlify.app таймаутят).
- Браузерный кэш может держать старую версию страницы — обновить с Ctrl+F5.
- Проверка новых версий: `/api/analysis?...&fast=1` в ответе (быстрый режим) и наличие `localTeamSearch` в исходнике страницы.

### Известные проблемы сети пользователя
- С сети пользователя ~20–50% запросов к `*.netlify.app` идут с таймаутом (проблема не в коде). Смена DNS на альтернативные LB-IP Netlify (`75.2.60.5`, `99.83.231.61`) — вариант, но требует переноса DNS-управления в REG.RU или отдельной зоны.
- Домен переведён на NS Netlify; REG.RU zone для `(A root, CNAME www)` → если менять — нужно переключить NS обратно на REG.RU.

## Известные ограничения/заметки
- Transfermarkt — разбор HTML, возможны лимиты/изменения вёрстки; есть повторы, кэш, резерв TheSportsDB (там нет травм/состава/тренера).
- Прогноз вероятностный, не гарантия.
- Render free «засыпает» после простоя (первое открытие 30–60 с).
- В папке проекта есть пользовательский файл `Текстовый документ.txt` — не трогал, в деплой не входит.
- `.cache` и `tools` исключены из деплоя; в Git не загружены.
