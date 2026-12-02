# Import every model so Base.metadata (used by Alembic) knows all tables.
from app.models.activity import ActivityLog  # noqa: F401
from app.models.forecast_history import ForecastHistory  # noqa: F401
from app.models.prediction import Prediction  # noqa: F401
from app.models.property import Property  # noqa: F401
from app.models.user import User  # noqa: F401
