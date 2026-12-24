"""Existing hardware components repository implementation."""
from __future__ import annotations


class HardwareComponentsRepositoryMixin:
    def _component_rows(self, tenant):
        return [row for (t, _), row in self.custom_components.items() if t == tenant]
