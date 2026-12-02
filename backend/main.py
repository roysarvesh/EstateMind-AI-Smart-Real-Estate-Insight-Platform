"""Backwards-compatible entry point: `uvicorn main:app` still works from backend/.

The application now lives in the modular `app` package (app/main.py).
"""
from app.main import app  # noqa: F401
