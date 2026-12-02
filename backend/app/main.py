import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, OperationalError, ProgrammingError, SQLAlchemyError

from app.api.routes import dashboard, forecasting, health, history, prediction, properties
from app.core.config import get_settings
from app.core.errors import DatabaseUnavailable, ModelUnavailable, PredictionError
from app.core.logging import configure_logging
from app.database.connection import dispose_engine
from app.ml.model_loader import get_registry

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    get_registry().load()  # once per process; never per request
    yield
    dispose_engine()


settings = get_settings()
app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,  # no cookies are used
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------- error handling ----------------------------
def _json(status_code: int, detail: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"detail": detail})


@app.exception_handler(DatabaseUnavailable)
async def _database_unavailable(_: Request, exc: DatabaseUnavailable):
    return _json(503, str(exc))


@app.exception_handler(ModelUnavailable)
async def _model_unavailable(_: Request, exc: ModelUnavailable):
    return _json(503, str(exc))


@app.exception_handler(PredictionError)
async def _prediction_error(_: Request, exc: PredictionError):
    return _json(500, str(exc))


@app.exception_handler(ProgrammingError)
async def _schema_error(_: Request, exc: ProgrammingError):
    logger.error("Database schema error: %s", exc.__class__.__name__)
    return _json(503, "Database schema is missing or out of date. Run: python -m app.database.migrate")


@app.exception_handler(OperationalError)
async def _db_operational(_: Request, exc: OperationalError):
    logger.error("Database connection error: %s", exc.__class__.__name__)
    return _json(503, "Database is temporarily unavailable. Please try again shortly.")


@app.exception_handler(DBAPIError)
async def _db_api_error(_: Request, exc: DBAPIError):
    logger.error("Database error: %s", exc.__class__.__name__)
    return _json(503, "Database error. Please try again shortly.")


@app.exception_handler(SQLAlchemyError)
async def _sqlalchemy_error(_: Request, exc: SQLAlchemyError):
    logger.error("Unexpected database error: %s", exc.__class__.__name__)
    return _json(500, "Unexpected database error.")


# ------------------------------- routes --------------------------------
app.include_router(health.router)
app.include_router(prediction.router)
app.include_router(forecasting.router)
app.include_router(properties.router)
app.include_router(history.router)
app.include_router(dashboard.router)
