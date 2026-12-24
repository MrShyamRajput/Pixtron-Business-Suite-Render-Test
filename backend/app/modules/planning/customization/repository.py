"""Existing customization repository implementation."""
from __future__ import annotations
from fastapi import HTTPException
import copy
from uuid import uuid4
from ..schemas import DEFAULT_HARDWARE_COMPONENTS


class CustomizationRepositoryMixin:
    def _customization(self, op, tenant, plan_id, body, now):
        plan = self._get(self.plans, tenant, plan_id, "Planning record")
        if op == "planning.customization.read":
            return self._envelope(op, item=copy.deepcopy(plan["customization"]))
        if plan.get("workflow_type") == "new_project":
            raise HTTPException(409, "Customization is only available for existing-product serial workflows")
        self._only(body, {"software", "hardware", "report_notes", "updated_by"}, "customization report")
        if plan["status"] in {"completed", "cancelled"}: raise HTTPException(409, "Closed plans cannot be customized")
        if (tenant, plan["id"]) in self.schedules: raise HTTPException(409, "Customization is locked after a schedule exists; revise the plan through an approved replan")
        if any(t == tenant and req["plan_id"] == plan["id"] and not req["archived"] for (t, _), req in self.requirements.items()):
            raise HTTPException(409, "Customization is locked after requirements are created")
        if "software" not in body or "hardware" not in body:
            raise HTTPException(422, "software and hardware arrays are required")
        software, hardware = body["software"], body["hardware"]
        if not isinstance(software, list) or not isinstance(hardware, list): raise HTTPException(422, "software and hardware must be arrays")
        if len(software) + len(hardware) > 250: raise HTTPException(422, "A customization report may contain at most 250 items")
        sw = []
        for item in software:
            if not isinstance(item, dict): raise HTTPException(422, "Each software customization must be an object")
            self._only(item, {"title", "description", "acceptance_criteria", "priority", "notes"}, "software customization")
            sw.append({"id": str(uuid4()), "title": self._text(item, "title", required=True, max_len=200),
                "description": self._optional_text(item, "description", 4000),
                "acceptance_criteria": self._string_list(item.get("acceptance_criteria", []), "acceptance_criteria"),
                "priority": item.get("priority", "normal"), "notes": self._optional_text(item, "notes", 2000)})
        component_names = {name.casefold(): (name, True) for name in DEFAULT_HARDWARE_COMPONENTS}
        for component in self._component_rows(tenant): component_names[component["name"].casefold()] = (component["name"], False)
        hw = []
        for item in hardware:
            if not isinstance(item, dict): raise HTTPException(422, "Each hardware customization must be an object")
            self._only(item, {"component_name", "change_description", "quantity", "notes"}, "hardware customization")
            name = self._text(item, "component_name", required=True, max_len=100)
            found = component_names.get(name.casefold())
            if not found: raise HTTPException(422, f"Unknown hardware component '{name}'; add it to the custom catalog first")
            quantity = item.get("quantity", 1)
            if not isinstance(quantity, int) or isinstance(quantity, bool) or quantity < 1: raise HTTPException(422, "quantity must be a positive integer")
            hw.append({"id": str(uuid4()), "component_name": found[0], "is_custom_component": not found[1],
                "change_description": self._text(item, "change_description", required=True, max_len=4000),
                "quantity": quantity, "notes": self._optional_text(item, "notes", 2000)})
        report = {"software": sw, "hardware": hw, "report_notes": self._optional_text(body, "report_notes", 4000),
                  "updated_by": body.get("updated_by"), "updated_at": now}
        plan["customization"] = report
        if plan["status"] == "customization": plan["status"] = "requirements"
        plan["updated_at"] = now
        return self._envelope(op, item=report)
