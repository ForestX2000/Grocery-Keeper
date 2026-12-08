# Grocery Keeper

> Restaurant Inventory Management System with FEFO (First Expired, First Out) write-offs, stop-list automation, and smart recommendations.

## 🚀 Quick Start

### Development

```bash
# Start all services
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down
```

### Access Points

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| API Docs (Swagger) | http://localhost:8001/docs |
| Health Check | http://localhost:8001/health |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 |

### Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@example.com | ChangeMe123! |

## 🏗 Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend   │────▶│  Database   │
│  (React 19) │     │  (FastAPI)  │     │ (PostgreSQL)│
└─────────────┘     └─────────────┘     └─────────────┘
       │                   │                   │
       │                   ▼                   │
       │            ┌─────────────┐           │
       └───────────▶│    Redis    │───────────┘
                    │  (Cache/WS) │
                    └─────────────┘
```

### Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19 + TypeScript + Vite + TailwindCSS 4 |
| Backend | FastAPI + SQLAlchemy 2.0 + PostgreSQL + Redis |
| Auth | JWT + RBAC (admin/manager/storekeeper/cook) |
| Realtime | WebSocket + Redis Pub/Sub |
| Metrics | Prometheus + Grafana |
| Deployment | Docker Compose + GitHub Actions |

## 📦 Features

### Warehouse Management
- Product catalog with categories, SKUs, units
- Batch tracking with FEFO (First Expired, First Out)
- Inventory adjustments with audit trail
- Low stock alerts

### Kitchen Operations
- Recipe management with ingredient norms
- One-click dish preparation (auto FEFO write-off)
- Real-time stock availability

### Smart Features
- **Auto Stop-List**: Dishes auto-hidden when ingredients unavailable
- **Waste Tracking**: Spoilage/spoilage write-offs with reasons
- **Smart Recommendations**: Priority dishes based on expiring ingredients + popularity
- **Expiry Alerts**: Visual warnings for expiring batches

### Reports & Analytics
- Stock levels with low-stock alerts
- Waste/spoilage reports with cost tracking
- Sales reports by dish (revenue, cost, profit, margin)
- Stock turnover analysis

### Role-Based Access
| Role | Permissions |
|------|-------------|
| Admin | Full access, user management |
| Manager | Products, batches, dishes, recipes, reports, stop-list |
| Storekeeper | Products, batches, inventory, stock levels |
| Cook | Dish preparation, stop-list view, recommendations |

## 🛠 Development

### Backend (FastAPI)

```bash
cd backend
pip install uv
uv sync --frozen
uv run uvicorn app.main:app --reload --port 8000
```

### Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

### Tests

```bash
# Backend
cd backend
uv run pytest -v --cov=app --cov-fail-under=80

# Frontend
cd frontend
npm run test
npm run typecheck
```

## 🐳 Production Deployment

### Prerequisites
- Docker & Docker Compose
- Domain with DNS configured
- SSL certificates (Let's Encrypt)

### Deploy

```bash
# Configure environment
cp .env.example .env
# Edit .env with your values

# Deploy
docker compose -f docker-compose.prod.yml up -d

# View logs
docker compose -f docker-compose.prod.yml logs -f
```

### Environment Variables

```bash
# Required
SECRET_KEY=your-super-secret-key-64-chars-min
POSTGRES_PASSWORD=secure-password
REDIS_PASSWORD=secure-password
FIRST_ADMIN_EMAIL=admin@yourdomain.com
FIRST_ADMIN_PASSWORD=SecurePassword123!
SECRET_KEY=your-super-secret-key-64-chars-min
DOMAIN=yourdomain.com
GRAFANA_PASSWORD=admin

# Optional
SENTRY_DSN=
SENTRY_ENVIRONMENT=production
```

### SSL/TLS (Let's Encrypt)

The nginx configuration automatically handles Let's Encrypt certificates:

```bash
# Initial certificate
docker compose -f docker-compose.prod.yml run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d yourdomain.com -d www.yourdomain.com

# Auto-renewal handled by certbot container
```

## 📊 Monitoring

### Prometheus Metrics
- **Application**: http://localhost:8001/metrics
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001 (admin/admin)

### Key Metrics
- HTTP request rate, latency, errors
- Stock levels, stop-list count, expiring batches
- Database query latency
- Waste cost, sales revenue

### Grafana Dashboards
- Business KPIs (revenue, waste, stock)
- System health (CPU, memory, disk, network)
- Database performance
- API latency & error rates

## 🧪 Testing

```bash
# Backend tests
cd backend
uv run pytest -v --cov=app --cov-fail-under=80

# Frontend tests
cd frontend
npm run test
npm run typecheck

# E2E tests
cd frontend
npm run test:e2e
```

## 📚 API Documentation

Interactive API docs available at:
- **Swagger UI**: http://localhost:8001/docs
- **ReDoc**: http://localhost:8001/redoc

### Key Endpoints

| Module | Endpoints |
|--------|-----------|
| Auth | `/api/v1/auth/login`, `/auth/refresh`, `/auth/me` |
| Products | `/api/v1/products`, `/products/categories` |
| Batches | `/api/v1/batches`, `/batches/fefo/{product_id}` |
| Dishes | `/api/v1/dishes`, `/dishes/{id}/recipe` |
| Stock | `/stock/levels`, `/stock/prepare`, `/stock/waste` |
| Stop List | `/stop-list`, `/stop-list/recompute`, `/stop-list/resolve` |
| Recommendations | `/recommendations`, `/recommendations/priority-dishes` |
| Reports | `/reports/stock`, `/reports/waste`, `/reports/sales`, `/reports/waste-summary` |

## 🔧 Configuration

### Backend Settings (.env)
```bash
APP_NAME="Grocery Keeper"
APP_ENV=production
DEBUG=false
SECRET_KEY=your-secret-key
DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/db
REDIS_URL=redis://:pass@host:6379/0
JWT_EXPIRE_MINUTES=30
JWT_REFRESH_EXPIRE_DAYS=7
```

### Frontend Build
```bash
npm run build
# Output: dist/
```

## 📝 License

MIT License - see LICENSE file for details.

---

Built with ❤️ for restaurant inventory management.