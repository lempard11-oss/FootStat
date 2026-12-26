# Деплой на бесплатный хостинг (постоянная ссылка)

Цель: получить постоянную ссылку вида `https://football-analyzer-xxxx.onrender.com`, которая открывается на любом ПК/телефоне без установки файлов.

Для деплоя уже всё подготовлено. В папке `deploy-ready` лежит ровно то, что нужно загрузить на хостинг:

- `server.js`
- `package.json`
- `render.yaml`
- `Dockerfile`
- папка `lib`
- папка `public`

## Вариант 1 — Render (рекомендую)

### Шаг 1. Загрузить код на GitHub

1. Зарегистрируйся на https://github.com (если аккаунта ещё нет).
2. Создай новый **пустой** репозиторий, например `football-analyzer` (Public или Private — оба подходят).
3. На странице репозитория нажми **Add file → Upload files**.
4. Открой папку `deploy-ready` на этом компьютере и перетащи в окно GitHub **всё её содержимое**: файлы `server.js`, `package.json`, `render.yaml`, `Dockerfile` и папки `lib`, `public`.
   - Важно: `lib` и `public` должны оказаться в корне репозитория, а не внутри лишней вложенной папки.
5. Нажми **Commit changes**.

### Шаг 2. Развернуть на Render

1. Зарегистрируйся на https://render.com (можно через кнопку «Sign in with GitHub»).
2. Нажми **New + → Web Service** (или **Blueprints → New Blueprint Instance**, если Render сам увидит `render.yaml`).
3. Подключи свой GitHub-репозиторий `football-analyzer`.
4. Проверь настройки (если Render не подставил их сам):
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Instance Type**: Free
   - **Region**: Frankfurt
   - **Environment Variable**: `NODE_VERSION` = `22`
5. Нажми **Create Web Service** и подожди 2–4 минуты, пока пройдёт сборка.
6. Готово: вверху страницы появится ссылка вида `https://football-analyzer-xxxx.onrender.com`. Проверь: открой ссылку и `https://твой-адрес.onrender.com/api/health` — должно вернуться `{"ok":true,...}`.

## Вариант 2 — Railway

1. Зарегистрируйся на https://railway.app.
2. **New Project → Deploy from GitHub repo** → выбери тот же репозиторий.
3. Railway сам соберёт проект по `Dockerfile` или запустит `node server.js`.
4. В настройках сервиса нажми **Generate Domain** — получишь постоянную ссылку.

## Важно о бесплатном тарифе Render

- Сайт «засыпает» после ~15 минут без посещений. Первое открытие после паузы может занять 30–60 секунд — это нормально.
- Файлы кэша (`.cache`) на хостинге временные, это не влияет на работу.
- Исходящие запросы к Transfermarkt/поиску картинок иногда могут ограничиваться — в приложении уже есть повторы, кэш и резервные источники.
- После изменения кода нужно снова загрузить изменённые файлы в GitHub — Render пересоберёт сайт автоматически.

## Если что-то не запустилось

- Проверь логи сборки в Render (вкладка **Logs**).
- Убедись, что `lib` и `public` лежат в корне репозитория, а не в подпапке.
- Проверь, что Start Command именно `node server.js`.
