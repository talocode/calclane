"""CalcLane — calculator engine client for agents (Talocode)."""

__version__ = "0.3.0"

from .client import CalcLaneClient, CalcLaneError, create_calclane_client

__all__ = [
    "CalcLaneClient",
    "CalcLaneError",
    "create_calclane_client",
    "__version__",
]
