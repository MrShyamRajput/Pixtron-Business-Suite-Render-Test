"""Pixtron M05 Inventory backend integration package."""

__version__ = "0.1.0"

# Preserve imports used by existing hosts and tests.
import sys as _sys
from . import repository as _repository
backend_routing = _repository
_sys.modules[f"{__name__}.backend_routing"] = _repository
dev_backend = _repository
_sys.modules[f"{__name__}.dev_backend"] = _repository
