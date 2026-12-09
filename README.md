# Inventory — Orders & Products

[![CI](https://github.com/DmitriyYaroshchuk/inventory/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DmitriyYaroshchuk/inventory/actions/workflows/ci.yml)

Веб-приложение для учёта приходов (Orders) и продуктов (Products): приходы с деталями, добавление и удаление приходов и продуктов, группы продуктов по типам, статистика, карта складов, список пользователей, настройки профиля, поиск, светлая и тёмная темы, онлайн-счётчик вкладок и два языка интерфейса.

- **Демо:** <https://inventory-olive-two.vercel.app>
- **Видео:** <https://drive.google.com/file/d/1H42JUcoylA1qlUC7dROydgn0eQgqhICk/view?usp=sharing>
- **Тестовый пользователь:** `admin@inventory.com` / `password123`

> Демо работает на бесплатных тарифах: backend «засыпает» после 15 минут без запросов, поэтому первое открытие может занять до минуты.

## Стек

| Часть          | Технологии                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend       | Next.js 16 (App Router, Server Components + Server Actions), React 19, TypeScript, SCSS (BEM) + Bootstrap 5, next-intl, Recharts, Leaflet, socket.io-client |
| Backend        | Node.js 22, Express 5, TypeScript, Socket.io, mysql2, JWT (jsonwebtoken + bcryptjs)                                                                         |
| База данных    | MySQL 8.4                                                                                                                                                   |
| Тесты          | Vitest + React Testing Library                                                                                                                              |
| Инфраструктура | Docker, Docker Compose                                                                                                                                      |
| Деплой         | Vercel (frontend), Render (backend), Aiven (MySQL)                                                                                                          |

## Возможности

- **Приходы:** список с количеством продуктов, датами и суммой в двух валютах; панель с продуктами выбранного прихода; создание и удаление приходов (с подтверждением в модальном окне).
- **Продукты:** список с фильтром по типу; добавление продукта в приход (форма с проверкой полей) и удаление с подтверждением.
- **Группы:** карточки по типам продуктов — количество, новые и Б/У, сумма; клик открывает продукты этого типа.
- **Поиск:** поле в шапке ищет по приходам, продуктам и пользователям; запрос хранится в адресе (`?q=`).
- **Статистика:** графики по приходам и по типам продуктов.
- **Склады:** карта (Leaflet, OpenStreetMap).
- **Пользователи:** список зарегистрированных пользователей (только после входа).
- **Настройки:** смена имени и пароля, язык и тема интерфейса.
- **Авторизация:** регистрация и вход по JWT; токен хранится в httpOnly cookie, поэтому сервер сразу знает пользователя и нет мигания «Войти» при обновлении. Изменять данные может только вошедший пользователь.
- **Темы:** светлая, тёмная и «как в системе»; выбор хранится в cookie, поэтому страница сразу открывается в нужной теме.
- **Онлайн-счётчик:** число открытых вкладок в шапке, обновляется в реальном времени через Socket.io.
- **Мультиязычность:** русский и английский (next-intl), выбор сохраняется в cookie.
- **Адаптивная вёрстка:** ноутбук, планшет, телефон.
- Анимации переходов между страницами, страница 404.

## Структура

```
frontend/            # Next.js приложение, Dockerfile
backend/             # Express + Socket.io + MySQL, Dockerfile
db/                  # схема БД и тестовые данные (применяются при первом старте MySQL)
docs/inventory.mwb   # схема БД для MySQL Workbench
docker-compose.yml   # MySQL + backend + frontend
```

## Запуск в Docker (всё одной командой)

Нужен только Docker.

```bash
cp .env.example .env
docker compose up -d --build
```

Поднимутся три контейнера:

| Сервис                    | Адрес                       |
| ------------------------- | --------------------------- |
| frontend                  | <http://localhost:3000>     |
| backend (API + Socket.io) | <http://localhost:4000/api> |
| MySQL                     | `localhost:3306`            |

Проверка: `docker compose ps` (mysql и backend — `healthy`), `curl http://localhost:4000/api/health` → `{"status":"ok"}`.

Остановить: `docker compose down`. Остановить и удалить данные БД: `docker compose down -v`.

## Запуск для разработки

Нужны Node.js 22+ и Docker (для MySQL).

```bash
# 1. База данных
cp .env.example .env
docker compose up -d mysql

# 2. Backend (порт 4000)
cd backend
cp .env.example .env
npm install
npm run dev

# 3. Frontend (порт 3000), в другом терминале
cd frontend
npm install
npm run dev
```

Откройте <http://localhost:3000>. Если backend уже запущен в Docker, сначала остановите его: `docker compose stop backend frontend`.

## Тесты и проверки

```bash
cd frontend
npm test              # Vitest + React Testing Library
npm run lint          # ESLint
npm run format:check  # Prettier

cd backend
npm run typecheck     # проверка типов
npm run ws:check      # ручная проверка онлайн-счётчика (сервер должен быть запущен)
```

## Переменные окружения

Примеры: `.env.example` (Docker Compose), `backend/.env.example` и `frontend/.env.example`.

| Переменная                                                | Где      | Назначение                                                                                                                  |
| --------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | backend  | подключение к MySQL                                                                                                         |
| `DB_SSL_CA`                                               | backend  | CA-сертификат облачной MySQL; локально не нужен                                                                             |
| `JWT_SECRET`                                              | backend  | секрет для подписи токенов; при `NODE_ENV=production` обязателен и не короче 32 символов, иначе сервер не запустится        |
| `CORS_ORIGINS`                                            | backend  | адреса фронтенда через запятую                                                                                              |
| `NEXT_PUBLIC_API_URL`                                     | frontend | адрес backend (подставляется при сборке)                                                                                    |
| `INTERNAL_API_KEY`                                        | оба      | общий секрет frontend и backend (одинаковое значение, длинная случайная строка); необязательный, см. «Ограничение запросов» |

## База данных

Структура повторяет `app.js` из ТЗ, плюс таблица пользователей:

- `orders` — приходы (`id`, `title`, `description`, `date`).
- `products` — продукты (`serial_number`, `is_new`, `photo`, `title`, `type`, `specification`, `guarantee_start`, `guarantee_end`, `price`, `order_id`, `date`). `price` — JSON-массив `[{"value", "symbol", "isDefault"}]`, как в `app.js`. При удалении прихода удаляются и его продукты.
- `users` — пользователи (`name`, `email`, `password_hash`, `created_at`). Хеш пароля никогда не отдаётся клиенту.

Схема: `db/01-schema.sql`, тестовые данные: `db/02-seed.sql`, модель для Workbench: `docs/inventory.mwb`.

## API

| Метод  | URL                    | Описание                                                                  |
| ------ | ---------------------- | ------------------------------------------------------------------------- |
| GET    | `/api/health`          | Проверка сервера и подключения к БД                                       |
| POST   | `/api/auth/register`   | Регистрация → `{ token, user }`                                           |
| POST   | `/api/auth/login`      | Вход → `{ token, user }`                                                  |
| GET    | `/api/auth/me`         | Текущий пользователь 🔒                                                   |
| PATCH  | `/api/auth/me`         | Сменить имя 🔒                                                            |
| POST   | `/api/auth/password`   | Сменить пароль (нужен текущий) 🔒                                         |
| GET    | `/api/orders`          | Список приходов: количество продуктов, сумма в каждой валюте; поиск `?q=` |
| GET    | `/api/orders/:id`      | Приход вместе с продуктами                                                |
| POST   | `/api/orders`          | Создать приход 🔒                                                         |
| DELETE | `/api/orders/:id`      | Удалить приход вместе с продуктами 🔒                                     |
| GET    | `/api/products`        | Все продукты; фильтр `?type=Monitors`, поиск `?q=`                        |
| GET    | `/api/products/types`  | Список типов продуктов                                                    |
| GET    | `/api/products/groups` | Продукты, сгруппированные по типу                                         |
| POST   | `/api/products`        | Добавить продукт в приход 🔒                                              |
| DELETE | `/api/products/:id`    | Удалить продукт 🔒                                                        |
| GET    | `/api/users`           | Список пользователей, поиск `?q=` 🔒                                      |

🔒 — нужен заголовок `Authorization: Bearer <token>`.

### Ограничение запросов и защитные заголовки

- Все ответы API идут с заголовками `helmet` (`X-Content-Type-Options: nosniff` и др.), без `X-Powered-By`.
- `POST /api/auth/login` и `POST /api/auth/register` — не больше 10 запросов за 15 минут с одного IP.
- Остальные `/api/*` — не больше 300 запросов за 15 минут с одного IP; `/api/health` без лимита.
- Сверх лимита — `429` с JSON `{ "error": "..." }` и заголовками `RateLimit-*`. Счётчики хранятся в памяти процесса и сбрасываются при перезапуске.
- Вход, регистрация и страницы ходят в API через сервер Next.js, поэтому backend видит IP Vercel, а не пользователя. Сервер Next пересылает IP пользователя в заголовке `X-Client-IP` вместе с `X-Internal-Key` (= `INTERNAL_API_KEY`). Backend верит `X-Client-IP`, только если ключ совпал; иначе лимит считается по IP соединения (`trust proxy` = 1 для прокси Render). Если `INTERNAL_API_KEY` не задан, пользователи сайта делят общий лимит по IP серверов Vercel.
- IP пользователя сервер Next берёт из `x-forwarded-for` (запасной — `x-real-ip`). Это надёжно только за прокси, который сам выставляет эти заголовки (Vercel); если хостить Next без такого прокси, клиент может подменить IP и обойти лимит.

**Socket.io:** событие `activeSessions` (число) рассылается всем клиентам при каждом подключении и отключении вкладки.

## Деплой

- **Frontend** — Vercel, папка `frontend`, переменные `NEXT_PUBLIC_API_URL` и `INTERNAL_API_KEY` (только серверная, без `NEXT_PUBLIC_`).
- **Backend** — Render (Docker из `backend/Dockerfile`), переменные из таблицы выше, `INTERNAL_API_KEY` — то же значение, что на Vercel.
- **MySQL** — Aiven, подключение по SSL.
