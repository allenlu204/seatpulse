# SeatPulse — Render Interactive Deployment Guide

## 1. Architecture

```
Internet → Render Edge (HTTPS/TLS) → seatpulse-api (Native Python)
                                          ├── seatpulse-db (Render Managed PostgreSQL 16)
                                          └── seatpulse-redis (Render Key Value / Valkey 7)
```

All three Render services are in the same region (Singapore) and communicate via Render's internal networking.  The web service receives HTTP on its `$PORT`; Render's edge terminates TLS before forwarding.

---

## 2. Native Python Runtime

Render's **Native Python** runtime is preferred over Docker for this project because:

- It provisions Python and pip automatically with no image-build step.
- It avoids the `--reload` flag limitation (Docker `CMD` with `--reload` hot-reloads but causes issues on Render's restart model).
- Cold-start performance is better on the free tier.

`runtime: python` is declared in `render.yaml`.  The build command installs `requirements.txt` directly.

---

## 3. Exact Python Version

The Python version is pinned in `.python-version` at the root of the repository:

```
3.12.13
```

This was confirmed from the running container:

```
docker compose exec api python --version
# Python 3.12.13
```

Render's Native Python runtime reads `.python-version` and provisions the exact version.

---

## 4. Render Resource Requirements

| Resource | Plan (`render.yaml`) | Notes |
|---|---|---|
| Web service | `starter` | Always-on; no spin-down on paid plans |
| PostgreSQL | `basic-256mb` | No extensions required; `ipAllowList: []` |
| Key Value | `starter` | `journal-snapshot` persistence; `allkeys-lru` eviction; `ipAllowList: []` |

> **Pre-deploy command** (`alembic upgrade head`) runs automatically on the Starter plan.  If you downgrade to a free-tier service, run migrations once manually:
> ```
> render run --service-id <SVC_ID> -- alembic upgrade head
> ```
>
> **Free-tier reference** (not used in this Blueprint): the free PostgreSQL plan expires 30 days after creation regardless of activity; the free Key Value plan is non-persistent across service restarts.

---

## 5. Blueprint File Location

`render.yaml` is at the repository root.  Connect the GitHub repository in the Render Dashboard → "New" → "Blueprint" to provision all three services automatically.

---

## 6. Service Wiring

`DATABASE_URL` and `REDIS_URL` are injected from linked services via `fromDatabase` and `fromService` directives in `render.yaml`.  They do **not** need to be entered manually in the dashboard.

The config layer normalises `postgres://` → `postgresql://` automatically (required because Render emits `postgres://` from its connection string property):

```python
# app/config.py
def normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://"):]
    return url
```

Alembic also applies the same normalisation independently in `alembic/env.py`.

---

## 7. Secrets — Must Be Set Manually

**Never hardcode** these in `render.yaml` or source control.  Set them in the Render Dashboard → "Environment" after the service is created:

| Variable | How to generate |
|---|---|
| `JWT_SECRET_KEY` | `python -c "import secrets; print(secrets.token_hex(32))"` |
| `RATE_LIMIT_SECRET` | `python -c "import secrets; print(secrets.token_hex(32))"` |
| `ALLOWED_ORIGINS` | Comma-separated list, entered once the frontend URL is known |

`sync: false` in `render.yaml` ensures these are never pulled from any sync source.

---

## 8. Environment Variables Reference

| Variable | Render value | Purpose |
|---|---|---|
| `DATABASE_URL` | Auto-injected | PostgreSQL connection |
| `REDIS_URL` | Auto-injected | Key Value connection |
| `JWT_SECRET_KEY` | Dashboard secret | Token signing |
| `JWT_ALGORITHM` | `HS256` | Token algorithm |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Token expiry |
| `JWT_ISSUER` | `seatpulse-api` | JWT `iss` claim |
| `JWT_AUDIENCE` | `seatpulse-web` | JWT `aud` claim |
| `ALLOWED_ORIGINS` | Dashboard (your frontend URL) | CORS |
| `PUBLIC_DEMO_MODE` | `true` | Demo guards on |
| `ADMIN_MUTATIONS_ENABLED` | `false` | Hides admin routes |
| `LEGACY_ID_CANCEL_ENABLED` | `false` | Hides legacy cancel |
| `RATE_LIMIT_ENABLED` | `true` | Redis rate limiting on |
| `RATE_LIMIT_SECRET` | Dashboard secret | HMAC key for rate keys |
| `TRUST_PROXY_HEADERS` | `false` (enable after verify) | X-Real-IP trust |
| `CACHE_ENABLED` | `true` | Redis cache on |
| `RESTAURANT_CACHE_TTL_SECONDS` | `300` | Cache TTL |

---

## 9. CORS Configuration

CORS allowed origins are read from `ALLOWED_ORIGINS` at startup:

```
ALLOWED_ORIGINS=https://your-frontend.onrender.com,https://your-wix-site.com
```

The config layer splits by comma and strips whitespace.  Wildcard (`*`) is rejected when `PUBLIC_DEMO_MODE=true`.

Local development defaults (applied when `ALLOWED_ORIGINS` is not set):
- `http://localhost:5173`
- `http://localhost:5174`
- `http://127.0.0.1:5173`
- `http://127.0.0.1:5174`

---

## 10. Public Demo Mode

`PUBLIC_DEMO_MODE=true` activates two layers of protection simultaneously:

**Schema layer** — The custom `app.openapi` function (called at request time, not cached) removes:
- `POST /restaurants`
- `POST /restaurants/{restaurant_id}/slots`
- `POST /reservations/{reservation_id}/cancel`

**Runtime layer** — FastAPI dependencies raise `HTTP 404` if disabled guards are called:
- `ADMIN_MUTATIONS_ENABLED=false` → 404 on POST /restaurants and POST /slots
- `LEGACY_ID_CANCEL_ENABLED=false` → 404 on POST /reservations/{id}/cancel

Safe public paths that remain fully operational:
- `GET /restaurants`, `GET /restaurants/{id}/slots`
- `POST /auth/register`, `POST /auth/login`
- `POST /reservations` (guest reservation)
- `GET /reservation-lookup/{token}`, `POST /reservation-lookup/{token}/cancel`
- `GET /me/reservations`, `POST /me/reservations`, `POST /me/reservations/{id}/cancel`

---

## 11. Rate Limiting

Rate limiting is implemented via a Redis Lua atomic INCR+EXPIRE script.  All identifiers are hashed with HMAC-SHA256 (when `RATE_LIMIT_SECRET` is set) or plain SHA256 — raw emails, tokens, and IPs never appear in Redis keys or logs.

Redis key namespace: `seatpulse:rate:v1:`

Default per-endpoint limits (configurable via env vars):

| Endpoint | Limit |
|---|---|
| POST /auth/register | 5/email/hr + 20/ip/hr |
| POST /auth/login | 10/email/15min + 30/ip/15min |
| POST /reservations | 20/ip/min |
| POST /me/reservations | 10/user/min |
| GET /reservation-lookup/{token} | 30/token/5min |
| POST /reservation-lookup/{token}/cancel | 5/token/5min |
| POST /me/reservations/{id}/cancel | 10/user/min |

**Fail-open**: If Redis is unavailable, all rate limit checks return `(allowed=True, retry_after=0)` — the request proceeds normally and a warning is logged.

Exceeded limits return `HTTP 429` with a `Retry-After` header (seconds until the current window expires).

---

## 12. Migration Strategy

Migrations are managed by Alembic.  The current head revision is `c7d3e1f4a2b9`.

On Render with a paid plan, `preDeployCommand: alembic upgrade head` runs before each deploy.

On the free plan, run once after first deploy:
```
render run --service-id <SVC_ID> -- alembic upgrade head
```

To verify migration state locally:
```
docker compose exec api alembic current
docker compose exec api alembic upgrade head
```

---

## 13. Demo Data Seeding

`scripts/seed_demo.py` creates three demo restaurants idempotently:
- Glasshouse Bistro
- Courtyard Table
- Terrace Room

Each gets 4 time slots starting 7 days from the execution date, spaced 3 days apart, at UTC noon, capacity 3, 2-hour duration.

To run after migration:
```
# Local (Docker Compose):
docker compose exec api python scripts/seed_demo.py

# Render (after deploy):
render run --service-id <SVC_ID> -- python scripts/seed_demo.py
```

Idempotency is guaranteed by matching on `(restaurant.name, slot.starts_at)` — running twice creates zero duplicate rows.

---

## 14. Health Check

`GET /health` returns:
```json
{"status": "ok"}
```

Render polls this path to determine service health after deploy.  It does **not** hit the database or Redis; it reflects the process being alive.

---

## 15. Logging and Observability

All log output goes to stdout/stderr (captured by Render's log stream).

Structured log lines use `key=value` format (not JSON to keep the free-tier log viewer readable).  Examples:
- `rate_limit_redis_error error_type=ConnectionError`
- `cache_miss restaurant_id=<uuid>`
- Rate limit exceeded is communicated via the `HTTP 429` response; no PII is logged.

---

## 16. Security Posture

| Concern | Mitigation |
|---|---|
| JWT secret exposure | `sync: false` in render.yaml; never logged |
| CORS wildcard | Rejected at startup when PUBLIC_DEMO_MODE=true |
| Admin route abuse | Runtime 404 + OpenAPI schema removal |
| Rate limit bypass | Lua atomic INCR (no TOCTOU); HMAC-keyed identifiers |
| Raw PII in Redis keys | All identifiers hashed before key construction |
| Oversell | `SELECT ... FOR UPDATE` slot locking (not affected by this deployment) |
| SQL injection | SQLAlchemy ORM parameterised queries only |
| Password storage | Argon2id via pwdlib[argon2] |

---

## 17. Known Limitations (Deployment-Relevant)

- **Starter web service**: Always-on; no spin-down.  If downgraded to the free tier, the service spins down after 15 minutes of inactivity and the first request after spin-down takes ~30 seconds.
- **PostgreSQL plan expiry**: The free PostgreSQL plan expires 30 days after creation (regardless of activity) — export data before that deadline.  This Blueprint uses `basic-256mb`, which does not auto-expire.
- **Key Value persistence**: The free Key Value plan is non-persistent across service restarts.  This Blueprint uses the Starter plan with `persistenceMode: journal-snapshot`, so rate-limit counters survive restarts.  Fail-open behaviour still applies if Redis is momentarily unreachable.
- **No horizontal scaling**: A single instance is deployed; no session affinity or distributed locking is implemented.
- **`preDeployCommand` requires paid plan**: See §4 for the free-tier alternative.
- **TRUST_PROXY_HEADERS default false**: IP-based rate limiting is less accurate until this is verified and enabled.
- **No TLS pinning**: Render handles TLS termination; the API does not enforce certificate pinning.

---

## 18. Not Implemented in This Deployment

- **Frontend hosting**: The React SPA (`frontend/`) is not deployed on Render as part of this Blueprint.  Deploy it separately (e.g., Vercel, Netlify, or a second Render static site).
- **Email notifications**: No transactional email is wired up; reservation lookup tokens must be communicated via API response.
- **Stripe / payment integration**: Not in scope.
- **Background workers / queues**: No Celery, ARQ, or similar.

---

## 19. Deploy Steps (First-Time)

1. Push the `deploy/render-interactive` branch to GitHub (or merge to `main`).
2. In the Render Dashboard, choose **New → Blueprint** and point to the repository.
3. Render provisions `seatpulse-api` (web), `seatpulse-db` (PostgreSQL), and `seatpulse-redis` (Key Value).
4. In the Dashboard → `seatpulse-api` → **Environment**, set:
   - `JWT_SECRET_KEY` (generated secret)
   - `RATE_LIMIT_SECRET` (generated secret)
   - `ALLOWED_ORIGINS` (your frontend origin)
5. Trigger a manual deploy (or wait for the first automatic deploy to finish).
6. Run Alembic migrations (free tier: `render run ...`; paid tier: runs automatically).
7. Run `scripts/seed_demo.py` once.
8. Verify `GET /health` → `{"status": "ok"}`.
9. Verify `GET /openapi.json` does **not** include `POST /restaurants`.

---

## 20. Rollback Procedure

1. In the Render Dashboard, navigate to `seatpulse-api` → **Deploys**.
2. Select a previous successful deploy and click **Rollback**.
3. If the rolled-back version requires a different schema version, run `alembic downgrade <target>` manually.
4. Render does not automatically roll back the database; apply schema changes with care.

---

## 21. CI / Pre-Deploy Checklist

Before deploying a new commit:

- [ ] `pytest` passes with zero failures (baseline: 106+ tests).
- [ ] `alembic upgrade head` completes without error in Docker Compose.
- [ ] `alembic current` shows the expected head revision.
- [ ] `GET /openapi.json` with `PUBLIC_DEMO_MODE=true` does not expose admin paths.
- [ ] `GET /health` returns `{"status": "ok"}`.
- [ ] No secrets committed to source control (`git diff --check`).

---

## 22. Wix Home Integration Note

The Wix Home files (`frontend/wix-home/`) are **not** included in this deployment.  They reference a local development API URL and are classified as development-context only.  Update the API base URL in Wix before pointing it to the Render deployment.

---

## 23. Honest Portfolio Claims

This deployment demonstrates:

- **Correctness**: `SELECT ... FOR UPDATE` slot-level row locking prevents overselling under concurrent load (verified by `tests/test_concurrency.py`).
- **Security**: Argon2id passwords, HS256 JWT, HMAC-keyed rate limit identifiers, environment-driven CORS.
- **Observability**: Structured stdout logging, `/health` endpoint, Alembic-managed schema.
- **Deployment readiness**: Blueprint IaC, `.python-version` pin, URL normalisation, environment-driven configuration.

This is a **portfolio project**; it is not production-hardened for multi-tenant or high-traffic workloads.  Known limitations are documented in §17 and `docs/report-source/14_limitations.md`.
