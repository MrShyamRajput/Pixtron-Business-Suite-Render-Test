"""Open JSON payloads preserve the existing planning API contract.

Operation-specific validation remains in the existing service or repository.
"""
from typing import Any

from pydantic import RootModel

JsonObject = dict[str, Any]

DEFAULT_HARDWARE_COMPONENTS = (
    "Camera", "Conveyor belt", "Lights", "PLC", "Servo motor", "Stand frame",
    "Relay", "Switches", "MCBs", "Sensors", "Printer",
)

class JsonPayload(RootModel[JsonObject]):
    pass
