from app.modules.auth.enums import UserRole
from app.main import app
from fastapi.testclient import TestClient
from uuid import uuid4
from test_hr_api import API, DEPARTMENTS, create_employee, created, hr_company, linked_actor
from test_rbac import tokens_for
from test_tenants import PLANS, onboard, platform, register, registration
from app.modules.crm.opportunities.schemas import OpportunityStage


def enable_crm(client, platform, plan):
    crm = next(row["id"] for row in client.get(API + "/module-registry", headers=platform).json()["data"]
               if row["code"] == "crm")
    existing = next(row["module_ids"] for row in client.get(PLANS, headers=platform).json()["data"]
                    if row["id"] == plan)
    assert client.patch(f"{PLANS}/{plan}", headers=platform,
                        json={"module_ids": [*existing, crm]}).status_code == 200
    return crm


def test_crm_auth_entitlement_and_verified_lead_assignment(hr_company):
    client, platform, admin, tenant, plan = hr_company
    leads = API + "/leads"
    my_permissions = API + "/settings/me/permissions"
    assert client.get(leads).status_code == 401
    assert client.get(my_permissions).status_code == 401
    assert client.get(my_permissions, headers=platform).status_code == 403
    assert client.get(leads, headers=platform).status_code == 403
    assert client.get(leads, headers=admin).status_code == 403
    assert not any(row["module"] == "crm" for row in client.get(my_permissions, headers=admin).json()["data"])
    enable_crm(client, platform, plan)
    assert client.get(leads, headers=admin).status_code == 200
    assert any(
        row["module"] == "crm" and row["feature"] == "leads" and row["action"] == "list_leads"
        and row["scope"] == "company"
        for row in client.get(my_permissions, headers=admin).json()["data"]
    )
    sales_department = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Sales"}))
    technical_department = created(client.post(DEPARTMENTS, headers=admin, json={"name": "Technical"}))
    sales = create_employee(client, admin, "CRM-SALES", departmentId=sales_department)
    technical = create_employee(client, admin, "CRM-TECH", departmentId=technical_department)
    assert len(client.get(leads + "/assignee-options?kind=sales", headers=admin).json()["data"]) == 1
    body = {"firstName": "Test", "lastName": "Buyer",
            "salesAssigneeId": sales, "technicalAssigneeId": technical,
            "referredByEmployeeId": sales}
    unassigned = client.post(leads, headers=admin,
                             json={"firstName": "Unassigned", "lastName": "Buyer"})
    assert unassigned.status_code == 201
    assert unassigned.json()["data"]["salesAssigneeId"] is None
    assert unassigned.json()["data"]["technicalAssigneeId"] is None
    created_lead = client.post(leads, headers=admin, json=body)
    assert created_lead.status_code == 201
    lead_id = created_lead.json()["data"]["id"]
    assert client.get(f"{leads}/{lead_id}", headers=admin).status_code == 200
    account = client.post(API + "/accounts", headers=admin,
                          json={"name": "Disposable customer", "type": "Customer"})
    assert account.status_code == 201
    account_payload = {"name": "Exact duplicate test", "type": "Customer", "industry": "Technology",
                       "email": "duplicate@example.com", "phone": "+91 1234567890"}
    assert client.post(API + "/accounts", headers=admin, json=account_payload).status_code == 201
    assert client.post(API + "/accounts", headers=admin,
                       json={**account_payload, "name": " Exact Duplicate Test "}).status_code == 409
    assert client.post(API + "/accounts", headers=admin,
                       json={**account_payload, "phone": "+91 1234567891"}).status_code == 201
    contact_payload = {"firstName": "Duplicate", "lastName": "Contact", "mobile": "1234567890",
                       "department": "Sales", "emails": [{"email": "person@example.com", "primary": True}]}
    assert client.post(API + "/contacts", headers=admin, json=contact_payload).status_code == 201
    assert client.post(API + "/contacts", headers=admin,
                       json={**contact_payload, "firstName": " duplicate "}).status_code == 409
    assert client.post(API + "/contacts", headers=admin,
                       json={**contact_payload, "mobile": "1234567891"}).status_code == 201
    duplicate_account_csv = {
        "file": ("accounts.csv", b"name,type,industry,email,phone\nExact duplicate test,Customer,Technology,duplicate@example.com,+91 1234567890\n", "text/csv")
    }
    assert client.post(API + "/accounts/import", headers=admin, files=duplicate_account_csv).status_code == 409
    duplicate_contact_csv = {
        "file": ("contacts.csv", b"firstName,lastName,mobile,department,emails\nDuplicate,Contact,1234567890,Sales,person@example.com\n",
                 "text/csv")
    }
    assert client.post(API + "/contacts/import", headers=admin, files=duplicate_contact_csv).status_code == 409
    account_id = account.json()["data"]["id"]
    view = client.get(API + f"/accounts/{account_id}/360", headers=admin)
    assert view.status_code == 200
    assert view.json()["data"]["integrations"]["sales"] == "Not connected"
    assert client.patch(f"{leads}/{lead_id}", headers=admin,
                        json={"technicalAssigneeId": sales}).status_code == 422
    csv_file = {"file": ("leads.csv", b"firstName,lastName\nImported,Buyer\n", "text/csv")}
    assert client.post(leads + "/import", headers=admin, files=csv_file).status_code == 422
    fallback_sales = create_employee(client, admin, "CRM-SALES-FALLBACK", departmentId=sales_department)
    fallback_technical = create_employee(client, admin, "CRM-TECH-FALLBACK", departmentId=technical_department)
    assigned_csv = {
        "file": ("assigned-leads.csv",
                 f"firstName,lastName,salesAssigneeId,technicalAssigneeId\nImported,WithAssignments,{sales},{technical}\n".encode(),
                 "text/csv")
    }
    assigned_import = client.post(leads + "/import", headers=admin, files=assigned_csv,
                                  data={"salesAssigneeId": fallback_sales,
                                        "technicalAssigneeId": fallback_technical})
    assert assigned_import.status_code == 201
    assigned_row = assigned_import.json()["data"]["leads"][0]
    assert assigned_row["salesAssigneeId"] == sales
    assert assigned_row["technicalAssigneeId"] == technical
    named_csv = {
        "file": ("named-leads.csv",
                 b"firstName,lastName,salesAssigneeName,technicalAssigneeName\nNamed,Assignments,Fixture CRM-SALES,Fixture CRM-TECH\n",
                 "text/csv")
    }
    named_import = client.post(leads + "/import", headers=admin, files=named_csv,
                               data={"salesAssigneeId": fallback_sales,
                                     "technicalAssigneeId": fallback_technical})
    assert named_import.status_code == 201
    named_row = named_import.json()["data"]["leads"][0]
    assert named_row["salesAssigneeId"] == sales
    assert named_row["technicalAssigneeId"] == technical
    imported = client.post(leads + "/import", headers=admin, files=csv_file,
                           data={"salesAssigneeId": fallback_sales,
                                 "technicalAssigneeId": fallback_technical})
    assert imported.status_code == 201
    assert imported.json()["data"]["imported"] == 1
    ordinary, _ = tokens_for(linked_actor(tenant, sales, UserRole.EMPLOYEE))
    assert client.get(leads, headers=ordinary).status_code == 403
    assert not any(row["module"] == "crm" for row in client.get(my_permissions, headers=ordinary).json()["data"])
    employee_role = next(row for row in client.get(API + "/settings/roles", headers=admin).json()["data"]
                         if row["code"] == "employee")
    lead_read = next(row for row in client.get(API + "/settings/permissions", headers=admin).json()["data"]
                     if (row["module"], row["feature"], row["action"]) == ("crm", "leads", "list_leads"))
    grants_path = API + f"/settings/roles/{employee_role['id']}/permissions"
    assert client.put(grants_path, headers=admin, json={"grants": [
        {"permission_id": lead_read["id"], "scope": "company"},
    ]}).status_code == 200
    assert any(row["action"] == "list_leads" and row["scope"] == "company"
               for row in client.get(my_permissions, headers=ordinary).json()["data"])
    assert client.get(leads, headers=ordinary).status_code == 200
    assert client.put(grants_path, headers=admin, json={"grants": []}).status_code == 200
    assert not any(row["module"] == "crm" for row in client.get(my_permissions, headers=ordinary).json()["data"])
    assert client.get(leads, headers=ordinary).status_code == 403
    other = register(client, platform, registration(plan, "crm-other@example.com"))
    other_admin, _ = onboard(client, platform, other, "crm-other@example.com", check_replay=False)
    assert client.get(f"{leads}/{lead_id}", headers=other_admin).status_code == 404
    assert client.get(API + f"/accounts/{account_id}/360", headers=other_admin).status_code == 404
    events = client.get(API + "/audit/events?module=crm", headers=admin).json()["data"]
    assert any(row["action"] == "crm.create_lead" and row["outcome"] == "success" for row in events)
    assert client.patch(f"{PLANS}/{plan}", headers=platform, json={"module_ids": []}).status_code == 200
    assert not any(row["module"] == "crm" for row in client.get(my_permissions, headers=admin).json()["data"])
    assert client.get(leads, headers=admin).status_code == 403


def test_every_crm_get_route_requires_authentication():
    with TestClient(app) as client:
        paths = [path for path, operations in app.openapi()["paths"].items()
                 if any(path.startswith(API + "/" + feature) for feature in
                        ("leads", "contacts", "accounts", "opportunities", "follow-ups"))
                 and "get" in operations]
        assert len(paths) >= 20
        for path in paths:
            url = path
            for segment in path.split("/"):
                if segment.startswith("{") and segment.endswith("}"):
                    url = url.replace(segment, str(uuid4()))
            if path.endswith("/assignee-options"):
                url += "?kind=sales"
            assert client.get(url).status_code == 401


def test_requested_opportunity_stages_are_supported():
    assert {"Lead to Opportunity", "Technical Application", "Solution Accepted",
            "Quotation Submitted", "Negotiation", "Purchase Order Awaited", "Closed Won", "Closed Lost"} <= {
        stage.value for stage in OpportunityStage
    }
