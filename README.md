# 🥬 Grocery Keeper

> **Brutalist Restaurant Inventory Management System**

A modern, full-stack web application for restaurant inventory management built with **FastAPI**, **React 19**, **PostgreSQL**, and **Redis**. Features real-time stock tracking, FEFO (First Expired, First Out) write-offs, automated stop-lists, and priority selling recommendations.

## 🎯 Features

### 📦 Warehouse Management
- **Product catalog** with categories, SKUs, units, and minimum stock levels
- **Batch tracking** with production/expiry dates, supplier info, and costs
- **FEFO write-offs** — automatically uses oldest expiring batches first
- **Inventory adjustments** with full audit trail
- **Real-time stock levels** with low-stock alerts

### 🍳 Kitchen Operations
- **Recipe management** with ingredient norms per portion
- **One-click dish preparation** — automatic FEFO ingredient write-off
- **Availability calculation** — real-time portions available per dish
- **Preparation history** and cost tracking

### 🚫 Automated Stop-List
- **Real-time stop-list** — dishes auto-added when ingredients run out
- **WebSocket updates** — instant UI synchronization across clients
- **Manual override** — managers can add/remove items manually
- **Missing ingredient tracking** — knows exactly what's missing

### 📊 Smart Recommendations
- **Priority selling** — dishes with expiring ingredients ranked by urgency
- **Expiry alerts** — batches expiring today/soon with cost impact
- **FEFO-based scoring** — combines expiry urgency + dish popularity
- **Cost optimization** — minimize waste by selling soon-to-expire first

### 👥 Role-Based Access Control
| Role | Permissions |
|------|-------------|
| **Admin** | Full system access, user management, settings |
| **Manager** | Products, batches, dishes, recipes, reports, stop-list |
| **Storekeeper** | Receiving, inventory, stock movements, batches |
| **Cook** | Dish preparation, stop-list view, recommendations |

### 🎨 Brutalist Design System
- **Raw typography** — Space Grotesk + IBM Plex Mono
- **High contrast** — Black/white/primary red/blue accents
- **Hard shadows** — Offset box-shadows for depth
- **Sharp corners** — Zero border-radius
- **Instant feedback** — No transitions on interactions
- **Responsive** — Mobile-first, works on all devices

## 🏗 Architecture

```
grocery-keeper/
├── backend/                 # FastAPI Application
│   ├── app/
│   │   ├── api/v1/         # REST + WebSocket endpoints
│   │   ├── core/           # Config, DB, Security, Exceptions
│   │   ├── models/         # SQLAlchemy 2.0 models
│   │   ├── schemas/        # Pydantic v2 validation
│   │   ├── services/       # Business logic (stock, stop-list, recommendations)
│   │   ├── tasks/          # Background jobs (APScheduler)
│   │   └── events/         # Domain event dispatcher
│   ├── alembic/            # Database migrations
│   ├── Dockerfile
│   └── pyproject.toml      # Poetry/uv dependencies
│
├── frontend/                # React 19 + Vite + TailwindCSS 4
│   ├── src/
│   │   ├── components/     # UI primitives + layout
│   │   ├── features/       # Feature-sliced pages
│   │   ├── hooks/          # Custom React hooks
│   │   ├── store/          # Zustand state management
│   │   ├── api/            # Axios client + endpoints
│   │   ├── types/          # TypeScript interfaces
│   │   └── utils/          # Helpers (date, format, permissions)
│   ├── Dockerfile
│   └── nginx.conf
│
├── monitoring/              # Prometheus + Grafana configs
├── docker-compose.yml       # Full stack orchestration
└── .env.example             # Environment template
```

## 🚀 Quick Start

### Prerequisites
- **Docker** + **Docker Compose** (v2+)
- **Git**
- **Ports**: 3000 (frontend), 8000 (API), 5432 (PostgreSQL), 6379 (Redis)

### 1. Clone & Configure
```bash
git clone <repository-url>
cd grocery-keeper

cp .env.example .env
# Edit .env with your secure values (especially SECRET_KEY, passwords)
```

### 2. Launch
```bash
# Development (with hot reload)
docker compose up --build

# Production
docker compose -f docker-compose.yml up -d --build

# With monitoring
docker compose --profile monitoring up -d
```

### 3. Access
| Service | URL | Credentials |
|---------|-----|-------------|
| **Frontend** | http://localhost:3000 | admin@grocery-keeper.local / ChangeMe123! |
| **API Docs** | http://localhost:8000/docs | — |
| **Health Check** | http://localhost:8000/health | — |
| **Prometheus** | http://localhost:9090 | (with monitoring profile) |
| **Grafana** | http://localhost:3001 | admin / admin |

## 🛠 Development

### Backend (FastAPI)
```bash
cd backend

# Install dependencies (using uv - faster than pip)
pip install uv
uv sync --frozen

# Run migrations
alembic upgrade head

# Start dev server
uv run uvicorn app.main:app --reload --port 8000

# Run tests
uv run pytest -v --cov=app

# Lint & type check
uv run ruff check .
uv run mypy app
```

### Frontend (React + Vite)
```bash
cd frontend

# Install dependencies
npm ci

# Start dev server (proxies API to localhost:8000)
npm run dev

# Type check
npm run typecheck

# Lint
npm run lint

# Test
npm run test

# Build for production
npm run build
```

## 📚 API Documentation

### Authentication
```
POST   /api/v1/auth/login          # Login (email + password)
POST   /api/v1/auth/refresh        # Refresh access token
GET    /api/v1/auth/me             # Current user profile
POST   /api/v1/auth/register       # Register (admin only)
WS     /api/v1/ws/notifications    # Real-time updates
```

### Core Resources
```
# Products & Categories
GET    /api/v1/products            # List products (filters, search)
POST   /api/v1/products            # Create product
GET    /api/v1/products/{id}       # Get with batches
PATCH  /api/v1/products/{id}       # Update
DELETE /api/v1/products/{id}       # Delete

GET    /api/v1/products/categories # List categories
POST   /api/v1/products/categories # Create category

# Batches
GET    /api/v1/batches             # List batches (FEFO order)
POST   /api/v1/batches             # Receive new batch
GET    /api/v1/batches/fefo/{pid}  # Get FEFO batches for product
PATCH  /api/v1/batches/{id}        # Update batch
POST   /api/v1/batches/{id}/archive # Archive empty batch

# Dishes & Recipes
GET    /api/v1/dishes              # List dishes
POST   /api/v1/dishes              # Create dish with recipe
GET    /api/v1/dishes/{id}         # Get with recipe + availability
PATCH  /api/v1/dishes/{id}         # Update dish/recipe
POST   /api/v1/dishes/{id}/recipe  # Add recipe item

# Stock Movements
GET    /api/v1/stock/levels        # Current stock levels
GET    /api/v1/stock/movements     # Movement history
POST   /api/v1/stock/movements     # Manual movement
POST   /api/v1/stock/inventory     # Inventory adjustment
POST   /api/v1/stock/prepare       # Prepare dish (FEFO write-off)

# Stop List
GET    /api/v1/stop-list           # Active stop-list entries
POST   /api/v1/stop-list/recompute # Trigger recomputation
POST   /api/v1/stop-list/resolve   # Resolve entries
POST   /api/v1/stop-list/manual    # Manual entry

# Recommendations
GET    /api/v1/recommendations     # Full recommendation response
GET    /api/v1/recommendations/priority-dishes  # Priority selling list
GET    /api/v1/recommendations/expiring         # Expiring batches
```

### WebSocket Events
```javascript
// Connect
const ws = new WebSocket('ws://localhost:8000/api/v1/ws/notifications?token=...');

// Subscribe to rooms
ws.send(JSON.stringify({ type: 'subscribe', room: 'global:stop_list' }));

// Receive events
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  // Types: STOP_LIST_UPDATED, RECOMMENDATIONS_UPDATED, STOCK_ALERT
};
```

## 🗄 Database Schema

Key tables:
- **users** — authentication + RBAC
- **categories** — product categories
- **products** — SKU, name, unit, min_stock_level
- **batches** — quantity, produced_at, expires_at, unit_cost (FEFO ordering)
- **dishes** — code, name, price, category, popularity_score
- **recipe_items** — dish_id, product_id, quantity_per_portion
- **stock_movements** — batch_id, type (in/out/waste/inventory), quantities, user
- **stop_list** — dish_id, reason, auto_generated, resolved_at

Indexes optimized for:
- FEFO queries: `(product_id, expires_at, id)`
- Stock levels: `(product_id, is_archived)`
- Stop-list: `(resolved_at)` for active entries
- Movements: `(batch_id, created_at)`, `(movement_type, created_at)`

## 🔧 Configuration

### Environment Variables (Backend)
| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | JWT signing key (64+ chars) | **Required** |
| `DATABASE_URL` | PostgreSQL async connection string | Auto from POSTGRES_* |
| `REDIS_URL` | Redis connection string | Auto from REDIS_* |
| `JWT_EXPIRE_MINUTES` | Access token lifetime | 30 |
| `JWT_REFRESH_EXPIRE_DAYS` | Refresh token lifetime | 7 |
| `CORS_ORIGINS` | Allowed origins JSON array | `["http://localhost:3000"]` |
| `FIRST_ADMIN_*` | Initial admin credentials | See .env.example |

### Frontend Build Variables
| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Backend API base URL |
| `VITE_WS_URL` | WebSocket server URL |

## 📦 Deployment

### Production Checklist
- [ ] Generate strong `SECRET_KEY` (`openssl rand -base64 64`)
- [ ] Set secure `POSTGRES_PASSWORD` and `REDIS_PASSWORD`
- [ ] Change `FIRST_ADMIN_PASSWORD`
- [ ] Configure `CORS_ORIGINS` for your domain
- [ ] Set up SSL/TLS (nginx + Let's Encrypt)
- [ ] Configure backup strategy for PostgreSQL
- [ ] Set up log aggregation (ELK/Loki)
- [ ] Enable Prometheus + Grafana monitoring

### Docker Production Build
```bash
# Build images
docker compose -f docker-compose.yml build

# Deploy
docker compose -f docker-compose.yml up -d

# View logs
docker compose logs -f backend
```

### Database Migrations
```bash
# Create new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Rollback
alembic downgrade -1
```

## 🧪 Testing

### Backend
```bash
cd backend
uv run pytest                    # All tests
uv run pytest -k "stock"         # Filter by keyword
uv run pytest --cov=app --cov-report=html  # Coverage report
```

### Frontend
```bash
cd frontend
npm run test                     # Unit tests (Vitest)
npm run test:ui                  # Test UI
npx playwright test              # E2E tests
```

## 📈 Monitoring

### Prometheus Metrics (Backend)
- `http_requests_total` — Request count by endpoint/status
- `http_request_duration_seconds` — Latency histogram
- `db_query_duration_seconds` — Database query latency
- `stock_level_gauge` — Current stock per product
- `stop_list_active_gauge` — Active stop-list count
- `expiring_batches_gauge` — Batches expiring soon

### Grafana Dashboards
Pre-configured dashboards for:
- **System Overview** — Request rate, latency, errors
- **Business KPIs** — Stock value, waste cost, stop-list trends
- **Database** — Connections, query performance, table sizes
- **Redis** — Memory, hit rate, connected clients

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

### Code Style
- **Backend**: Ruff (lint) + MyPy (types) — `ruff check . && mypy app`
- **Frontend**: ESLint + TypeScript — `npm run lint && npm run typecheck`
- **Commits**: Conventional Commits (`feat:`, `fix:`, `chore:`, etc.)

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- **FastAPI** — Modern, fast web framework
- **React 19** — UI library with concurrent features
- **TailwindCSS 4** — Utility-first CSS with CSS-first config
- **Zustand** — Minimal state management
- **SQLAlchemy 2.0** — Async ORM with modern patterns
- **PostgreSQL** — Reliable, feature-rich database
- **Redis** — High-performance cache + pub/sub

---

**Built with brutalist precision** ⚡

*Grocery Keeper — Because fresh ingredients make better food.*