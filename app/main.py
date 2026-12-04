from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers.auth import router as auth_router
from app.routers.categories import router as categories_router
from app.routers.reports import router as reports_router
from app.routers.transactions import router as transactions_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="API REST para gestión financiera personal con autenticación JWT y Argon2id.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1/auth")
app.include_router(categories_router, prefix="/api/v1/categories")
app.include_router(transactions_router, prefix="/api/v1/transactions")
app.include_router(reports_router, prefix="/api/v1/reports")


@app.get("/", tags=["Root"])
def read_root() -> dict[str, str]:
    """Endpoint de bienvenida de la API."""
    return {
        "message": "Bienvenido a FinTrack API",
        "version": settings.VERSION,
    }


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Endpoint para verificar el estado de salud del servicio."""
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
    }
