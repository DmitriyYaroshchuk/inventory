# Inventory — Orders & Products

## Что это

Веб-приложение для учёта приходов (Orders) и продуктов (Products): приходы с продуктами, группы по типам, статистика, карта складов, пользователи, настройки, поиск, темы, онлайн-счётчик, ru/en. Сейчас — демо, цель — рабочий коммерческий инструмент.

**Спецификация: `docs/project-spec.md`** — задачи с ID (`INV-N`), критерии приёмки, зависимости, нефункциональные требования, «вне рамок», принятые решения и открытые вопросы. Перед планом, разработкой и приёмкой задачи читать нужную story и общие разделы оттуда.

## Стек

- **Frontend** (`frontend/`): Next.js 16 (App Router, Server Components + Server Actions), React 19, TypeScript, SCSS (BEM) + Bootstrap 5, next-intl, Recharts, Leaflet, socket.io-client.
- **Backend** (`backend/`): Node.js 22, Express 5, TypeScript, Socket.io, mysql2, JWT (jsonwebtoken + bcryptjs).
- **БД:** MySQL 8.4. Схема `db/01-schema.sql`, тестовые данные `db/02-seed.sql`.
- **Тесты:** Vitest + React Testing Library (только frontend).
- **Деплой:** Vercel (frontend), Render (backend, Docker), Aiven (MySQL по SSL).

## Структура

```
frontend/src/
  app/          # страницы (App Router): orders, products, groups, users, settings, statistics, warehouses, login, register
  actions/      # Server Actions ('use server'): orders, products, settings, auth
  components/   # компонент = папка: Name.tsx + Name.scss (+ Name.test.tsx)
  lib/          # auth.ts (requestWithAuth / sendWithAuth), theme.ts, get-theme.ts
  services/     # server-api.ts — запросы к backend из сервера Next; api.ts — API_URL
  styles/       # _variables.scss, _theme.scss (палитры), _mixins.scss
  types/, utils/, hooks/, i18n/
frontend/messages/  # ru.json (источник типов ключей), en.json
backend/src/
  app.ts        # cors, express.json, роутеры /api/*, 404, errorHandler
  routes/       # маршруты: валидация входа → сервис → код ответа
  services/     # SQL-запросы (mysql2, только плейсхолдеры ?)
  middleware/   # requireAuth (JWT из Authorization: Bearer), errorHandler
  utils.ts      # parseId, round2, sumPrices
  sockets.ts    # Socket.io: событие activeSessions
db/             # схема и seed (применяются при первом старте MySQL в Docker)
```

## Команды

Запускать из папки приложения. Работа считается готовой, только если всё зелёное.

| Что | frontend | backend |
|---|---|---|
| Типы | `npx next typegen`, затем `npx tsc --noEmit` (в чистой копии без typegen нет типов `PageProps`) | `npm run typecheck` |
| Линтер | `npm run lint` | — |
| Форматирование | `npm run format:check` (исправить: `npm run format`) | `npm run format:check` |
| Тесты | `npm test` | — |
| Сборка | `npm run build` | `npm run build` |

Локальная среда:
- MySQL: `docker compose up -d mysql` (из корня).
- Backend может работать в контейнере `inventory-backend`. После изменения маршрутов — `docker compose up -d --build backend`, иначе отвечает старый код (404 на новые маршруты).
- **Dev-серверы `npm run dev` запускает и останавливает только человек.** Агенты их не трогают.

## Git

- Ветки от `develop`: `feature/inv-N-коротко`, `fix/…`, `chore/…`, `docs/…`. PR → `develop`, релиз `develop` → `main`.
- Коммиты: conventional commits на английском, несколько небольших коммитов на задачу.
- Push, merge, PR, деплой — только человек или по его явному «да».

## Соглашения по коду

**Next.js 16** — не такой, как в обучающих данных: перед использованием API читать `frontend/node_modules/next/dist/docs/` (см. `frontend/AGENTS.md`).

Frontend:
- Страницы — Server Components; `'use client'` только где нужна интерактивность.
- Чтение — в Server Components через `services/server-api.ts`. Изменение — Server Actions в `actions/`, которые ходят в backend через `requestWithAuth` / `sendWithAuth` и после успеха вызывают `revalidatePath`.
- Токен — только в httpOnly cookie `inventory-token`. Клиентский JS токен не видит и не хранит.
- Формы: одно состояние `values`, `handleChange` по `name`, `useTransition` + `isPending`, `status: 'idle' | 'saved' | 'error'`.
- Модалки с порталами подключать через `dynamic(..., { ssr: false })`; общие — `ConfirmDeleteModal`, `FormModal`.
- Все тексты интерфейса — через next-intl. Новый ключ добавлять **в оба** `messages/ru.json` и `messages/en.json` (типы берутся из `ru.json`).
- SCSS по BEM. Цвета только переменными из `styles/_variables.scss` (они ссылаются на CSS-переменные тем). Постоянные `$green`, `$danger` — обычные SCSS-цвета (нужны для `rgba()` / `color.adjust()`). Тёмная тема — миксин `dark-theme`.
- Не менять `document` внутри компонента (правило React Compiler ESLint) — выносить в функцию вне компонента.

Backend:
- Маршрут: разбор и проверка входа (`parseId`, type guards) → сервис → код ответа. Коды: 400 (неверные данные), 401 (нет/неверный токен), 403 (нельзя), 404, 409, 201 (создано, `{ id }`), 204 (удалено).
- **401 на frontend означает «на страницу входа»**, поэтому для «нельзя / неверный текущий пароль» использовать 403.
- Все изменяющие маршруты — с `requireAuth`.
- SQL только с плейсхолдерами `?` и явным списком колонок. `password_hash` никогда не попадает в ответ.
- Общие функции — в `utils.ts` (так избегаем циклических импортов между сервисами).

## Безопасность и данные

- Не читать и не выводить `.env`, `JWT_SECRET`, строки подключения к БД, CA-сертификат Aiven.
- Тестовые данные — с префиксом `ZZ`, удалять после проверки.
- Тестовый пользователь `admin@inventory.com` — только для входа: **не менять ему пароль и имя**. Для тестов смены пароля / имени регистрировать временного пользователя `ZZ …` и потом удалять.
- Не трогать реальные аккаунты и production-базу (Aiven).

## Известные ловушки

- `loading.tsx` в папке страницы делает серверный `redirect` клиентским (ответ 200 вместо 307).
- Нет ключа перевода в `ru.json` → ошибка TypeScript в `useTranslations` / `t()`.
- Файл стилей с двойным расширением (`*.scss.scss`) → 500 на странице и падение тестов.
- В production-базе нет прихода с id 1 (удалён на демо) — это не ошибка.
- `git checkout -b` на уже существующую ветку падает — проверять `git branch` перед созданием.
