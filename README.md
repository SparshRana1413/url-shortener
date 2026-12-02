# URL Shortener & Link Analytics Platform

A full-stack URL shortener and click-analytics web application built with **React**, **TypeScript**, **Express**, **PostgreSQL**, and **Redis**. Users can register/log in, shorten long URLs with optional **custom aliases** and **expiration dates**, and inspect detailed traffic analytics (clicks over time, device types, countries, and browsers).

---

## Features

- **Authentication & Security**
  - User registration and login with `bcrypt` password hashing and `JWT` authentication.
  - Username & password validation (including profanity filtering via `obscenity`).
  - Redis-backed sliding-window **rate limiting** (`10 requests / 60s` per IP on auth and URL endpoints).
  - URL validation via `tldts` with **SSRF protection** (blocks private/loopback IPs and non-ICANN domains).
- **URL Shortening**
  - Automatic **Base62** short-code generation from PostgreSQL sequence IDs (`nextval('urls_id_seq')`).
  - Optional **custom aliases** (3–50 characters, uniqueness enforced in PostgreSQL).
  - Optional **expiration timestamps** with automatic Redis TTL syncing and `410 Gone` handling.
- **High-Speed Redirects & Async Click Tracking**
  - **Redis cache-first** lookups for `GET /:shortcode` redirects (`302 Found`).
  - Non-blocking click logging (`logclick`) that extracts and normalizes client IPs (`X-Forwarded-For`, `X-Real-IP`, `req.ip`), resolves country/region/city via `geoip-lite`, and classifies device type (`mobile`, `tablet`, `desktop`, `other`), OS, and browser via `ua-parser-js` + `Sec-CH-UA-Mobile` Client Hints.
- **Analytics Dashboard**
  - **Quick Analytics Modal** (`1d`, `7d`, `30d`, `90d` ranges) with daily click trends (`Recharts`) and device breakdown.
  - **Expanded Analytics Page** (`/analytics/:shortcode`) with at-a-glance KPI cards (Total Clicks, Avg Clicks/Day, Top Country, Top Device, Expiration Date) and a sortable **Traffic Breakdown** table (by **Device Type**, **Country**, or **Browser**) with percentage shares.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, TanStack React Query 5, Axios, Recharts |
| **Backend** | Node.js, Express 5, TypeScript (`tsx`), `jsonwebtoken`, `bcrypt`, `geoip-lite`, `ua-parser-js`, `tldts`, `obscenity` |
| **Database & Cache** | PostgreSQL 17 (`pg`), Redis 8 (`redis`) |
| **Infrastructure** | Docker & Docker Compose |

---

## Architecture & How It Works

### 1. High-Level System Architecture

```mermaid
flowchart LR
    Client["Browser / Client"] -->|"HTTPS / HTTP"| FE["React + Vite Frontend"]
    Client -->|"GET /:shortcode"| API["Express 5 Backend"]
    FE -->|"REST API (/api/*)"| API
    API -->|"Cache Lookup & Rate Limiting"| Redis["Redis 8"]
    API -->|"Users, URLs & Clicks"| PG["PostgreSQL 17"]
```

### 2. URL Shortening Flow (`POST /api/url/create`)

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend
    participant API as Express Backend
    participant PG as PostgreSQL
    participant Redis as Redis Cache

    User->>FE: Enter long URL (+ optional customAlias / expiresAt)
    FE->>API: POST /api/url/create (Bearer JWT)
    API->>API: Validate URL (tldts + SSRF check) & expiration
    alt Custom alias provided
        API->>PG: SELECT 1 FROM urls WHERE short_code = $1
        alt Alias already exists
            PG-->>API: Row found
            API-->>FE: 409 "Custom url already taken"
        else Alias available
            API->>PG: INSERT INTO urls (long_url, user_id, short_code, expires_at)
        end
    else Auto-generated Base62
        API->>PG: SELECT nextval('urls_id_seq')
        API->>API: base62Encode(id)
        API->>PG: INSERT INTO urls (id, long_url, user_id, short_code, expires_at)
    end
    API->>Redis: SET url:<shortCode> (with EX TTL if expiresAt is set)
    API-->>FE: 201 Created { shortCode, shortUrl, originalUrl }
```

### 3. Redirect & Async Analytics Flow (`GET /:shortcode`)

```mermaid
sequenceDiagram
    actor Visitor
    participant API as Express Redirect Controller
    participant Redis as Redis Cache
    participant PG as PostgreSQL
    participant Logger as Async logclick Service

    Visitor->>API: GET /:shortcode
    API->>Redis: GET url:<shortcode>
    alt Cache Hit
        Redis-->>API: Cached URL JSON
    else Cache Miss
        API->>PG: SELECT id, long_url, expires_at FROM urls WHERE short_code = $1 AND is_active = TRUE
        PG-->>API: URL Record
        API->>Redis: SET url:<shortcode>
    end

    alt Expired or Not Found
        API-->>Visitor: 404 Not Found / 410 Gone
    else Valid Link
        API-)PG: UPDATE urls SET click_count = click_count + 1
        API-)Logger: logclick(headers, urlId, req.ip)
        Logger->>Logger: Normalize IP -> geoip-lite + UAParser + Sec-CH-UA-Mobile
        Logger-)PG: INSERT INTO clicks (url_id, geo_location, device_type, os, browser)
        API-->>Visitor: 302 Redirect -> long_url
    end
```

---

## Database Schema

```mermaid
erDiagram
    USERS ||--o{ URLS : creates
    URLS ||--o{ CLICKS : tracks

    USERS {
        int id PK
        varchar username UK
        varchar email UK
        char password_hash
        timestamptz created_at
    }

    URLS {
        bigint id PK
        int user_id FK
        varchar short_code UK
        text long_url
        boolean is_active
        timestamptz expires_at
        bigint click_count
        timestamptz created_at
    }

    CLICKS {
        bigint id PK
        int url_id FK
        timestamptz clicked_at
        varchar geo_location
        varchar device_type
        varchar os
        varchar browser
    }
```

---

## Project Structure

```text
url-shortener/
├── docker-compose.yml              # PostgreSQL 17 & Redis 8 containers
├── backend/
│   ├── migrations/                 # SQL schema migrations (001, 002, 003)
│   └── src/
│       ├── config/                 # PostgreSQL pool & Redis client setup
│       ├── controllers/            # Auth, URL CRUD, redirect, analytics, health
│       ├── middlewares/            # JWT auth, Redis rate limiter, error handler
│       ├── routes/                 # /api/auth, /api/url, /api/system, /:shortcode
│       ├── services/               # Business logic (auth, analytics, logclick)
│       ├── utils/                  # Base62 encoder & URL/SSRF validator
│       └── server.ts               # Express app entry point
└── frontend/
    ├── index.html
    └── src/
        ├── api/                    # Axios client & typed API wrappers
        ├── components/             # Layout, Navbar, URL cards, ShortenForm, AnalyticsModal
        ├── context/                # AuthContext (JWT & user session)
        ├── hooks/                  # React Query hooks (useUrls)
        └── pages/                  # Home, Login, Register, Dashboard, Analytics
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/system/health` | Public | Health check for backend, Postgres, and Redis |
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `POST` | `/api/url/create` | JWT | Create a short URL (supports `customAlias` and `expiresAt`) |
| `GET` | `/api/url?page=1` | JWT | List paginated URLs owned by the logged-in user |
| `DELETE` | `/api/url/:shortCode` | JWT | Deactivate/delete a short URL |
| `GET` | `/api/url/:shortcode/analytics?range=7d` | JWT | Get click stats (`1d`, `7d`, `30d`, `90d`), device, country & browser breakdowns |
| `GET` | `/:shortcode` | Public | Redirect to original URL and log click analytics |

---

## Local Setup

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**
- **Docker** & **Docker Compose**

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd url-shortener
```

### 2. Configure environment variables
Create a `.env` file in `backend/.env` (and root `.env` with `DB_PASSWORD` for Docker Compose):

```env
# backend/.env
SERVER_PORT=3000

DB_USER=your_db_user
DB_HOST=localhost
DB_NAME=url_shortener
DB_PASSWORD=your_postgres_password
DB_PORT=5432

REDIS_URL=redis://localhost:6379
JWT_SIGNATURE=your_super_secret_jwt_key
```

### 3. Start PostgreSQL & Redis with Docker
```bash
docker compose up -d postgres redis
```
*(If port `5432` is already in use by a local PostgreSQL service, stop it first with `sudo systemctl stop postgresql`.)*

### 4. Run the SQL migrations
Apply the three migration files in order:
```bash
docker compose exec -T postgres psql -U <your_db_user> -d url_shortener < backend/migrations/001_create_users.sql
docker compose exec -T postgres psql -U <your_db_user> -d url_shortener < backend/migrations/002_create_urls.sql
docker compose exec -T postgres psql -U <your_db_user> -d url_shortener < backend/migrations/003_create_clicks.sql
```

### 5. Start the Backend
```bash
cd backend
npm install
npm run dev
```
The backend will start on `http://localhost:3000`.

### 6. Start the Frontend
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite dev URL shown in your terminal (typically `http://localhost:5173`).

---

## Testing Geolocation Locally

When clicking links from your own browser on `localhost`, your IP is `127.0.0.1` / `::1`, which has no GeoIP country (recorded as `Other`). To test country resolution locally, simulate a public IP with `X-Forwarded-For`:

```bash
curl -i -H "X-Forwarded-For: 8.8.8.8" http://localhost:3000/<shortcode>
```
Then inspect the saved click in PostgreSQL:
```bash
docker compose exec postgres psql -U <your_db_user> -d url_shortener -c "SELECT id, url_id, clicked_at, geo_location, device_type, os, browser FROM clicks ORDER BY clicked_at DESC LIMIT 5;"
```
