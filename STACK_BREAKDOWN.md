# Grocery Keeper — Разбор стека: что за что отвечает

---

## 🐍 BACKEND (Python 3.12+)

| Библиотека | Роль в проекте | Где используется |
|------------|----------------|------------------|
| **FastAPI 0.115** | Веб-фреймворк: роутинг, DI, OpenAPI/Swagger, валидация через Pydantic | `app/main.py`, все `app/api/v1/endpoints/*.py` |
| **Uvicorn** | ASGI-сервер для запуска FastAPI | `docker-compose.yml` → `backend` command |
| **SQLAlchemy 2.0 (async)** | ORM: модели, запросы, миграции, транзакции | `app/models/*.py`, `app/services/*.py`, `app/core/database.py` |
| **asyncpg** | Асинхронный драйвер PostgreSQL | `app/core/database.py` (engine) |
| **Alembic 1.13** | Миграции БД (автогенерация + ручные) | `backend/alembic/` |
| **Pydantic 2.9 + pydantic-settings** | Схемы запросов/ответов, валидация, settings из `.env` | `app/schemas/*.py`, `app/core/config.py` |
| **python-jose + passlib + bcrypt** | JWT (HS256), хеширование паролей | `app/core/security.py`, `app/api/v1/endpoints/auth.py` |
| **Redis (redis-py 5.0)** | Кэш, WebSocket pub/sub, rate limiting (опц.) | `app/core/config.py` (redis_url), `app/api/v1/endpoints/ws.py` |
| **APScheduler 3.10** | Cron-задачи: проверка сроков годности (6:00) | `app/main.py` (lifespan), `app/tasks/expiration_checker.py` |
| **structlog** | Структурированное JSON-логирование | `app/main.py`, все сервисы/таски |
| **prometheus-client** | Метрики: HTTP latency, DB queries, business KPIs | `app/core/metrics.py`, `app/main.py` (`/metrics`) |
| **httpx** | HTTP-клиент для тестов и внешних вызовов | `app/tests/conftest.py` (AsyncClient) |
| **pytest + pytest-asyncio** | Юнит/интеграционные тесты (coverage ≥ 80%) | `backend/app/tests/` |
| **ruff + mypy** | Линтинг и статическая типизация (strict) | `pyproject.toml` |

---

## 🐘 DATABASE (PostgreSQL 16)

| Объект | Назначение |
|--------|------------|
| **Таблицы** | `users`, `categories`, `products`, `batches`, `dishes`, `recipe_items`, `stock_movements`, `stop_list` |
| **Индексы** | `ix_batches_fefo (product_id, expires_at, id)` — мгновенный FEFO; `ix_batches_product_expires`, `ix_movements_batch_created`, `ix_stop_list_active` |
| **Constraints** | `quantity_remaining ≥ 0`, `expires_at > produced_at`, уникальный `(dish_id, auto_generated)` для стоп-листа |
| **Типы** | `MovementType` enum (IN/OUT/WASTE/INVENTORY/RETURN), `RoleEnum` (ADMIN/MANAGER/STOREKEEPER/COOK) |

---

## 🔴 REDIS 7

| Use Case | Детали |
|----------|--------|
| **WebSocket Pub/Sub** | `ConnectionManager` броадкастит в комнаты `global:stop_list`, `global:recommendations`, `global:stock_alerts` |
| **Кэш (опц.)** | Можно добавить кэширование `stock_levels`, `recommendations` |
| **Rate limiting (опц.)** | Можно повесить на `/auth/login` |
| **Scheduler lock** | APScheduler использует Redis для координации в кластере (если несколько инстансов backend) |

---

## ⚛ FRONTEND (React 19 + TypeScript + Vite 5)

| Библиотека | Роль |
|------------|------|
| **React 19** | UI runtime, Server Components не используются (SPA) |
| **TypeScript 5.6** | Строгая типизация пропсов, API ответов, хуков |
| **Vite 5** | Dev server (HMR), production build, прокси `/api` → backend |
| **TanStack Query v5** | Server state: кэширование, инвалидация, дедупликация, retry, `staleTime: 30s` |
| **Zustand** | Client state: `authStore` (user, tokens, initializeAuth) |
| **React Router v7** | SPA routing, protected routes, lazy loading страниц |
| **React Hook Form + Zod** | Формы + runtime валидация схем (логины, блюда, партии) |
| **Axios** | HTTP клиент с интерсепторами (авто-refresh токена, 401 handling) |
| **TailwindCSS 4** | Utility-first стили, кастомные цветовые токены, dark mode ready |
| **Lucide React** | Иконки (все UI компоненты) |
| **Recharts** | Графики на Reports / Dashboard (опц.) |
| **date-fns** | Форматирование дат, расчёт дней до истечения |
| **clsx + tailwind-merge** | Условные className без конфликтов |
| **react-hot-toast** | Тосты (успех/ошибка) с кастомным стилем |
| **Vitest + Testing Library** | Unit тесты компонентов (Layout, Sidebar, Header) |
| **Playwright** | E2E тесты (реальный браузер) |
| **ESLint + TypeScript ESLint** | Линтинг, `no-unused-vars`, `explicit-function-return-type` |

---

## 🐳 INFRASTRUCTURE & DEVOPS

| Инструмент | Роль |
|------------|------|
| **Docker Compose** | Оркестрация контейнеров (dev + prod профили) |
| **PostgreSQL 16 Alpine** | Основная БД, volume `pgdata`, healthcheck `pg_isready` |
| **Redis 7 Alpine** | Кэш/WS, volume `redisdata`, AOF persistence |
| **nginx (prod)** | Reverse proxy, SSL termination (Let's Encrypt), gzip, rate limiting |
| **certbot** | Авто-получение/обновление TLS сертификатов |
| **Prometheus** | Скрапит `/metrics` с backend, хранит TSDB в `promdata` |
| **Grafana** | Дашборды: Business KPIs, System Health, DB Performance, API Latency |
| **GitHub Actions** | CI: lint → typecheck → test → build → docker push |
| **Makefile / scripts** | Упрощение команд (`make up`, `make test`, `make deploy`) |

---

## 📡 API CONTRACT (OpenAPI 3.1)

| Группа | Префикс | Auth | Примеры |
|--------|---------|------|---------|
| **Auth** | `/api/v1/auth` | ❌ | `POST /login`, `POST /refresh`, `GET /me` |
| **Users** | `/api/v1/users` | ✅ (admin) | CRUD пользователей, смена ролей |
| **Products** | `/api/v1/products` | ✅ | CRUD, `/categories` |
| **Batches** | `/api/v1/batches` | ✅ | CRUD, `GET /fefo/{product_id}?needed=X` |
| **Dishes** | `/api/v1/dishes` | ✅ | CRUD, `/recipe`, `available_portions`, `is_in_stop_list` |
| **Stock** | `/api/v1/stock` | ✅ | `/levels`, `POST /prepare` (FEFO!), `/inventory`, `/waste`, `/movements` |
| **Stop List** | `/api/v1/stop-list` | ✅ | `GET`, `POST /recompute`, `POST /resolve` |
| **Recommendations** | `/api/v1/recommendations` | ✅ | `GET` (priority + expiring), `/priority-dishes`, `/expiring` |
| **Reports** | `/api/v1/reports` | ✅ (manager+) | `/stock`, `/waste`, `/sales`, `/waste-summary` (csv/excel) |
| **WebSocket** | `/api/v1/ws/notifications` | ✅ (token в query) | Real-time: stop_list, recommendations, stock_alerts |

---

## 🔐 AUTH & RBAC

| Роль | Permissions (require_roles) |
|------|----------------------------|
| **ADMIN** | Всё + управление пользователями |
| **MANAGER** | Products, Batches, Dishes, Recipes, Reports, Stop List, Recommendations |
| **STOREKEEPER** | Products, Batches, Inventory, Stock Levels, Waste |
| **COOK** | Dish Preparation, Stop List View, Recommendations |

**Flow:**
1. `POST /auth/login` → `access_token` (30 min) + `refresh_token` (7 дней, httpOnly cookie)
2. `Authorization: Bearer <access>` на все защищённые эндпоинты
3. 401 → frontend автоматически `POST /auth/refresh` → retry исходного запроса

---

## ⚡ REAL-TIME (WebSocket)

```
Backend (ConnectionManager)                    Frontend (useWebSocket.ts)
────────────────────────────                   ─────────────────────────
rooms:                                           subscribes to:
  global:stop_list           ◀──── WS ────▶     "STOP_LIST_UPDATED" → queryClient.invalidateQueries(['stop-list'])
  global:recommendations     ◀──── WS ────▶     "RECOMMENDATIONS_UPDATED" → invalidateQueries(['recommendations'])
  global:stock_alerts        ◀──── WS ────▶     "STOCK_ALERT" → toast + invalidateQueries(['stock-levels'])
```

**События, триггерящие broadcast:**
- `stock_service.write_off_for_dish()` → `recompute_stop_list()` → `broadcast_stop_list_update()`
- `stock_service.adjust_inventory()` / `waste` → `recompute_stop_list()` → broadcast
- `expiration_checker` (cron 6:00) → `notification_service.publish_stock_alert()` → `broadcast_stock_alert()`

---

## 📊 MONITORING & OBSERVABILITY

| Метрика | Источник | Grafana Dashboard |
|---------|----------|-------------------|
| `http_requests_total` | `MetricsMiddleware` | API Latency & Error Rates |
| `http_request_duration_seconds` | `MetricsMiddleware` | API Latency & Error Rates |
| `db_query_duration_seconds` | SQLAlchemy events | Database Performance |
| `stock_levels_total` | Custom (background job) | Business KPIs |
| `stop_list_count` | Custom | Business KPIs |
| `expiring_batches_count` | Custom | Business KPIs |
| `waste_cost_total` | Custom | Business KPIs |
| `sales_revenue_total` | Custom | Business KPIs |

**Health checks:**
- `GET /health` — liveness (nginx, k8s)
- `GET /health/details` — readiness (PG, Redis, latency)

---

## 🧪 TESTING STRATEGY

| Уровень | Инструмент | Что тестирует | Пример |
|---------|------------|---------------|--------|
| **Unit (backend)** | pytest | Сервисы в изоляции (моки БД) | `test_stock_service.py::test_prepare_returns_exact_movements_cost_and_user` |
| **Integration (backend)** | pytest + httpx.AsyncClient | Реальные API вызовы к тестовой БД | `test_stock.py::TestStock::test_prepare_dish_fefo` |
| **Unit (frontend)** | Vitest + RTL | Компоненты, хуки, утилиты | `Layout.test.tsx`, `Sidebar.test.tsx` |
| **E2E** | Playwright | Полные юзер-сценарии в браузере | `navigation-Navigation-UI...` |

**Coverage gate:** `--cov-fail-under=80` в `pyproject.toml`

---

## 🗂 PROJECT STRUCTURE MAPPING

```
practica/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/     # HTTP handlers (прямой маппинг к OpenAPI тегам)
│   │   ├── core/                 # Config, DB, Security, Exceptions, Metrics, Health
│   │   ├── models/               # SQLAlchemy модели (таблицы)
│   │   ├── schemas/              # Pydantic схемы (request/response)
│   │   ├── services/             # Бизнес-логика (stock, stop_list, recommendations, notifications)
│   │   ├── tasks/                # APScheduler jobs (expiration_checker, stop_list_rebuilder)
│   │   └── tests/                # Pytest тесты
│   ├── alembic/                  # Миграции
│   ├── Dockerfile                # Multi-stage: builder → runtime
│   └── pyproject.toml            # Зависимости, ruff, mypy, pytest config
├── frontend/
│   ├── src/
│   │   ├── api/client.ts         # Axios instance + interceptors
│   │   ├── components/ui/        # Примитивы: Button, Card, Table, Modal, Input, Badge
│   │   ├── components/layout/    # Header, Sidebar, Layout (обёртка страниц)
│   │   ├── components/search/    # Глобальный поиск (Cmd+K)
│   │   ├── features/             # Страницы по доменам
│   │   │   ├── dashboard/        # DashboardPage.tsx
│   │   │   ├── kitchen/          # KitchenPage.tsx (меню/стоп-лист/рекомендации)
│   │   │   ├── warehouse/        # WarehousePage.tsx (продукты + партии)
│   │   │   ├── recipes/          # RecipesPage.tsx (блюда + рецепты)
│   │   │   ├── reports/          # ReportsPage.tsx
│   │   │   ├── admin/            # AdminPage.tsx
│   │   │   ├── settings/         # SettingsPage.tsx
│   │   │   └── auth/             # LoginPage.tsx
│   │   ├── hooks/                # useWebSocket, useAuth, useGlobalSearch
│   │   ├── store/                # Zustand: authStore.ts
│   │   ├── types/                # TypeScript интерфейсы (Product, Batch, Dish, etc.)
│   │   ├── utils/                # format.ts, date.ts, errors.ts, permissions.ts
│   │   └── styles/globals.css    # Tailwind импорты + кастомные токены
│   ├── Dockerfile                # Builder (npm run build) → nginx static
│   └── package.json
├── monitoring/
│   ├── prometheus.yml            # Scrape config
│   └── grafana/
│       ├── dashboards/business-kpis.json
│       └── datasources/datasources.yml
├── docker-compose.yml            # Dev stack
├── docker-compose.prod.yml       # Prod stack + nginx + certbot
├── nginx.prod.conf               # Nginx config для prod
└── README.md                     # Документация
```

---

## 🎯 QUICK REFERENCE: «ГДЕ ПОМЕНЯТЬ X?»

| Хочу изменить... | Файл(ы) |
|------------------|---------|
| Добавить поле в Product | `app/models/product.py` → `app/schemas/product.py` → `app/api/v1/endpoints/products.py` → миграция Alembic |
| Изменить FEFO логику | `app/services/stock_service.py::get_batches_fefo` + `write_off_for_dish` |
| Добавить роль | `app/models/user.py::RoleEnum` → `app/api/deps.py::require_roles` → frontend `utils/permissions.ts` |
| Новый тип движения | `app/models/stock_movement.py::MovementType` → схемы → эндпоинты stock |
| Изменить алгоритм рекомендаций | `app/services/recommendation_service.py::get_priority_dishes` |
| Добавить WebSocket событие | `app/api/v1/endpoints/ws.py::ConnectionManager` + вызов в сервисе |
| Новый график в Grafana | `monitoring/grafana/dashboards/*.json` → provisioning |
| Добавить колонку в таблицу UI | `components/ui/Table.tsx` + страница (WarehousePage/KitchenPage) |
| Изменить цветовую тему | `src/styles/globals.css` (Tailwind CSS variables) |