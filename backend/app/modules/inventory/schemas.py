"""Open JSON payloads preserve the existing inventory API contract.

Operation-specific validation remains in the existing service or repository.
"""
from typing import Any

from pydantic import RootModel

JsonObject = dict[str, Any]

class JsonPayload(RootModel[JsonObject]):
    pass
