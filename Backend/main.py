"""
Sanctuary Backend - Main FastAPI Application
FINAL: All middleware wired, Sentry, Redis, metrics endpoint
Location: main.py (root of project)
"""

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from prometheus_client import (
    Counter, Histogram, generate_latest,
    CONTENT_TYPE_LATEST, REGISTRY, CollectorRegistry
)
import uvicorn
import sentry_sdk
import os
import time

from src.core.database import MongoDB
from src.core.redis import redis_manager
from src.api.auth import router as auth_router
from src.api.auth_password import router as auth_password_router
from src.api.reflections import router as reflections_router
from src.api.prayers import router as prayers_router
from src.api.sermons import router as sermons_router
from src.api.bible import router as bible_router
from src.api.affirmations import router as affirmations_router
from src.api.users import router as users_router
from src.api.text_tools import router as text_tools_router
from src.middleware.rate_limit import rate_limiter
from src.middleware.csrf import csrf_middleware
from src.api.backup import router as backup_router

# ── SENTRY ─────────────────────────────────────
sentry_dsn = os.getenv("SENTRY_DSN")
if sentry_dsn:
    sentry_sdk.init(
        dsn=sentry_dsn,
        traces_sample_rate=0.1,
        environment=os.getenv("ENVIRONMENT", "development")
    )

# ── PROMETHEUS METRICS ─────────────────────────
def setup_metrics():
    # Clear any existing collectors to prevent duplication errors on reload
    collectors = list(REGISTRY._collector_to_names.keys())
    for collector in collectors:
        REGISTRY.unregister(collector)

    counter = Counter(
        "sanctuary_requests_total",
        "Total HTTP requests",
        ["method", "endpoint", "status_code"]
    )
    
    histogram = Histogram(
        "sanctuary_request_duration_seconds",
        "HTTP request latency",
        ["method", "endpoint"]
    )
    return counter, histogram

REQUEST_COUNT, REQUEST_LATENCY = setup_metrics()

# ── LIFESPAN ───────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: connect DB + Redis + create indexes"""
    # MongoDB connection
    await MongoDB.connect()
    await MongoDB.create_indexes()
    
    # Redis connection with extra safety check for the URL scheme
    await redis_manager.connect()
    
    # Start the Rate Limiter background cleanup task
    await rate_limiter.start_cleanup_task()
    
    yield
    
    # Shutdown logic
    await MongoDB.close()
    await redis_manager.close()


app = FastAPI(
    title="Sanctuary API",
    description="Spiritual Companion Backend",
    version="1.0.0",
    lifespan=lifespan
)

# ── CORS ───────────────────────────────────────
allowed_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:8081"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
)

# ── MIDDLEWARE STACK ───────────────────────────
@app.middleware("http")
async def metrics_middleware(request: Request, call_next):
    """Tracks request count and latency for Prometheus"""
    start = time.time()
    response = await call_next(request)
    duration = time.time() - start

    REQUEST_COUNT.labels(
        method=request.method,
        endpoint=request.url.path,
        status_code=response.status_code
    ).inc()
    
    REQUEST_LATENCY.labels(
        method=request.method,
        endpoint=request.url.path
    ).observe(duration)

    return response


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    """Rate limiting — 100 requests/min per IP"""
    await rate_limiter.check_rate_limit(request)
    return await call_next(request)


@app.middleware("http")
async def csrf_middleware_handler(request: Request, call_next):
    """CSRF protection for browser clients"""
    await csrf_middleware.validate_request(request)
    return await call_next(request)


# ── ROUTERS ────────────────────────────────────
app.include_router(auth_router)
app.include_router(auth_password_router)
app.include_router(reflections_router)
app.include_router(prayers_router)
app.include_router(sermons_router)
app.include_router(bible_router)
app.include_router(affirmations_router)
app.include_router(users_router)
app.include_router(text_tools_router)
app.include_router(backup_router)

# ── SYSTEM ENDPOINTS ───────────────────────────
@app.get("/")
async def root():
    return {"message": "Sanctuary API", "version": "1.0.0", "status": "running"}


@app.get("/health")
async def health_check():
    """Real health check — verifies DB and Redis"""
    db_status, redis_status = "disconnected", "disconnected"

    try:
        await mongodb.client.admin.command("ping")
        db_status = "connected"
    except Exception:
        pass

    try:
        await redis_manager.client.ping()
        redis_status = "connected"
    except Exception:
        pass

    overall = "healthy" if db_status == "connected" and redis_status == "connected" else "degraded"

    return {
        "status": overall,
        "database": db_status,
        "cache": redis_status
    }


@app.get("/metrics")
async def metrics():
    """
    Prometheus metrics endpoint.
    """
    return Response(
        content=generate_latest(REGISTRY),
        media_type=CONTENT_TYPE_LATEST
    )


@app.get("/api/auth/csrf-token")
async def get_csrf_token(response: Response):
    """Issue CSRF token for browser clients"""
    token = csrf_middleware.generate_token()
    response.set_cookie(
        key="csrf_token",
        value=token,
        httponly=False,
        samesite="strict",
        secure=os.getenv("ENVIRONMENT") == "production"
    )
    return {"csrf_token": token}


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
