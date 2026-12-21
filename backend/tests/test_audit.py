from uuid import uuid4

from app.modules.audit.service import InMemoryAuditService


def test_audit_record():
    audit = InMemoryAuditService()

    event = audit.record(
        action="auth.login",
        outcome="success",
    )

    assert event.action == "auth.login"
    assert len(audit.list_events(None)) == 1


def test_audit_tenant_isolation():
    audit = InMemoryAuditService()

    tenant_a = uuid4()
    tenant_b = uuid4()

    audit.record(
        action="company.update",
        outcome="success",
        tenant_id=tenant_a,
    )

    assert len(audit.list_events(tenant_a)) == 1
    assert audit.list_events(tenant_b) == []