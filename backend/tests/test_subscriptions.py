from datetime import date, timedelta
from uuid import uuid4

import pytest

from app.modules.subscriptions.models import SubscriptionAssignment
from app.modules.subscriptions.repositories import InMemoryPlanRepository
from app.modules.subscriptions.services import SubscriptionService


def test_subscription_includes_both_utc_date_boundaries():
    start = date(2026, 12, 10)
    end = start + timedelta(days=1)
    assignment = SubscriptionAssignment(plan_id=uuid4(), start_date=start, expiry_date=end)
    assert assignment.includes(start)
    assert assignment.includes(end)
    assert not assignment.includes(start - timedelta(days=1))
    assert not assignment.includes(end + timedelta(days=1))


def test_subscription_rejects_reversed_dates_and_missing_plans():
    day = date(2026, 12, 10)
    service = SubscriptionService(InMemoryPlanRepository())
    plan = service.create_plan("Standard")
    assert service.list_plans() == [plan]
    with pytest.raises(ValueError, match="expiry"):
        SubscriptionAssignment(
            plan_id=plan.id, start_date=day, expiry_date=day - timedelta(days=1),
        )
    with pytest.raises(ValueError, match="not found"):
        service.validate_assignment(
            SubscriptionAssignment(plan_id=uuid4(), start_date=day, expiry_date=day),
        )
