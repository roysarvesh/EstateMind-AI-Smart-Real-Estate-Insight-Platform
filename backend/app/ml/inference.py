"""Thin wrappers around the trained models. Logic is identical to the original main.py."""
from typing import Any, Dict, Tuple

import pandas as pd

from app.core.errors import PredictionError, RegionNotFound
from app.ml.model_loader import ModelRegistry


def predict_price(registry: ModelRegistry, property_data: Dict[str, Any]) -> float:
    pipeline = registry.require_pipeline()
    try:
        df = pd.DataFrame([property_data])
        return float(pipeline.predict(df)[0])
    except Exception as exc:
        raise PredictionError(str(exc)) from exc


def forecast_region(registry: ModelRegistry, region: str, horizon: int) -> Tuple[Dict[str, Any], Any]:
    """Returns (response payload, last training timestamp)."""
    ts_models = registry.require_forecast_models()
    if region not in ts_models:
        raise RegionNotFound(region)

    try:
        model = ts_models[region]
        # Some Prophet models are saved inside a dict
        if isinstance(model, dict):
            model = list(model.values())[0]

        with registry.forecast_lock:
            historical_df = model.history.copy()
            historical_df = historical_df.rename(columns={"ds": "Month", "y": "Historical Price"})

            future = model.make_future_dataframe(periods=horizon, freq="ME")
            forecast = model.predict(future)

            last_training_date = model.history["ds"].max()

        forecasted_periods = forecast[forecast["ds"] > last_training_date].copy()
        forecasted_periods = forecasted_periods.rename(
            columns={
                "ds": "Month",
                "yhat": "Forecasted Price",
                "yhat_lower": "Lower Bound",
                "yhat_upper": "Upper Bound",
            }
        )

        payload = {
            "historical": historical_df[["Month", "Historical Price"]].to_dict(orient="records"),
            "forecast": forecasted_periods[
                ["Month", "Forecasted Price", "Lower Bound", "Upper Bound"]
            ].to_dict(orient="records"),
            "last_training_date": last_training_date.isoformat(),
        }
        return payload, last_training_date
    except Exception as exc:
        raise PredictionError(str(exc)) from exc
