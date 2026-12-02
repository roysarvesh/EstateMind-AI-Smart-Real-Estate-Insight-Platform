"""Loads the trained artifacts once, at startup. Models are never retrained or modified.

The pickled pipeline refers to the module `feature_engineering` (backend/feature_engineering.py),
so backend/ must be importable regardless of the working directory.
"""
import logging
import re
import sys
import threading
from typing import Any, Dict, List, Optional

import joblib

from app.core.config import BACKEND_DIR, get_settings
from app.core.errors import ModelUnavailable

logger = logging.getLogger(__name__)


class ModelRegistry:
    def __init__(self) -> None:
        self.pipeline: Any = None
        self.ts_models: Optional[Dict[str, Any]] = None
        self.model_version: Optional[str] = None
        self.errors: Dict[str, str] = {}
        # Prophet inference is CPU/memory heavy: run one forecast at a time.
        self.forecast_lock = threading.Lock()

    def load(self) -> None:
        settings = get_settings()
        if str(BACKEND_DIR) not in sys.path:
            sys.path.insert(0, str(BACKEND_DIR))

        pipeline_path = settings.models_dir / settings.pipeline_filename
        ts_path = settings.models_dir / settings.forecast_models_filename

        self.errors.clear()
        self.pipeline = self._load("price_model", pipeline_path)
        self.ts_models = self._load("forecast_models", ts_path)

        match = re.search(r"_v(\d{8}_\d{6})", settings.pipeline_filename)
        self.model_version = match.group(1) if match else settings.pipeline_filename

    def _load(self, key: str, path) -> Any:
        if not path.exists():
            self.errors[key] = f"Model file not found: {path.name}"
            logger.error("%s", self.errors[key])
            return None
        try:
            artifact = joblib.load(path)
            logger.info("Loaded %s from %s", key, path.name)
            return artifact
        except Exception as exc:
            self.errors[key] = f"Failed to load {path.name}: {exc.__class__.__name__}: {exc}"
            logger.exception("Failed to load %s", path.name)
            return None

    # ---- accessors used by the services ----
    def require_pipeline(self) -> Any:
        if self.pipeline is None:
            raise ModelUnavailable(self.errors.get("price_model", "Price prediction model is not loaded."))
        return self.pipeline

    def require_forecast_models(self) -> Dict[str, Any]:
        if self.ts_models is None:
            raise ModelUnavailable(self.errors.get("forecast_models", "Forecast models are not loaded."))
        return self.ts_models

    def regions(self) -> List[str]:
        return list(self.require_forecast_models().keys())

    def status(self) -> Dict[str, str]:
        price = "loaded" if self.pipeline is not None else "unavailable"
        if self.ts_models is not None:
            forecast = f"loaded ({len(self.ts_models)} regions)"
        else:
            forecast = "unavailable"
        return {"price_model": price, "forecast_models": forecast}


_registry = ModelRegistry()


def get_registry() -> ModelRegistry:
    return _registry
