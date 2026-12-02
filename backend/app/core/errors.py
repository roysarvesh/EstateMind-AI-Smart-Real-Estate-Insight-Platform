class DatabaseUnavailable(Exception):
    """The database is not configured, unreachable or not migrated."""


class ModelUnavailable(Exception):
    """A required ML artifact failed to load."""


class PredictionError(Exception):
    """The ML pipeline raised while predicting or forecasting."""


class RegionNotFound(Exception):
    """No Prophet model exists for the requested region."""
