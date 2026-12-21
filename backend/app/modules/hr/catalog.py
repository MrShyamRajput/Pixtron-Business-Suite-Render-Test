from app.modules.auth.enums import UserRole
from app.modules.settings.models import DataScope


C = DataScope.COMPANY
D = DataScope.DEPARTMENT
T = DataScope.TEAM
O = DataScope.OWN

HR_SCOPES = {
    ("attendance", "read_policy"): frozenset({C}),
    ("attendance", "update_policy"): frozenset({C}),
    ("employee", "list"): frozenset({T, D, C}),
    ("employee", "read"): frozenset(DataScope),
    **{("employee", action): frozenset({C}) for action in (
        "create", "update", "assign_department", "assign_manager", "change_status", "archive",
    )},
    **{("department", action): frozenset({D, C}) for action in ("list", "read")},
    **{("department", action): frozenset({C}) for action in ("create", "update", "archive", "assign_manager")},
    **{("team", action): frozenset({T, D, C}) for action in ("list", "read")},
    **{("team", action): frozenset({C}) for action in ("create", "update", "archive", "manage_members")},
    **{("attendance", action): frozenset({O, T, D, C}) for action in (
        "list", "read", "reports", "monthly_summary", "check_in", "check_out", "request_correction",
    )},
    **{("attendance", action): frozenset({T, D, C}) for action in (
        "pending_approval", "decide", "decide_correction",
    )},
    **{("leave", action): frozenset({O, T, D, C}) for action in (
        "list", "read", "reports", "balance", "create", "cancel",
    )},
    **{("leave", action): frozenset({T, D, C}) for action in ("approve", "reject")},
    ("holiday", "list"): frozenset({O, T, D, C}),
    **{("holiday", action): frozenset({D, C}) for action in ("create", "update", "delete")},
    ("salary_structure", "list"): frozenset({T, D, C}),
    **{("salary_structure", action): frozenset({C}) for action in ("create", "update")},
    **{("payroll", action): frozenset({C}) for action in (
        "run", "submit_approval", "approve", "reject", "finalize",
    )},
    **{("payroll", action): frozenset({O, T, D, C}) for action in ("payslip", "reports")},
}

HR_DEFAULTS = {
    UserRole.COMPANY_ADMIN: {key: C for key in HR_SCOPES},
    UserRole.HR: {key: C for key in HR_SCOPES},
    UserRole.MANAGER: {
        ("employee", "list"): T, ("employee", "read"): T,
        ("department", "list"): D, ("department", "read"): D,
        ("team", "list"): T, ("team", "read"): T,
        **{("attendance", action): T for action in ("list", "read", "reports", "monthly_summary")},
        **{("attendance", action): D for action in ("pending_approval", "decide", "decide_correction")},
        **{("leave", action): D for action in ("list", "read", "reports", "balance", "approve", "reject")},
        **{("holiday", action): D for action in ("list", "create", "update", "delete")},
        **{("payroll", action): D for action in ("payslip", "reports")},
    },
    UserRole.EMPLOYEE: {("employee", "read"): O,
        **{("attendance", action): O for action in (
            "list", "read", "reports", "monthly_summary", "check_in", "check_out", "request_correction",
        )},
        **{("leave", action): O for action in ("list", "read", "reports", "balance", "create", "cancel")},
        ("holiday", "list"): O,
        ("payroll", "payslip"): O,
    },
}
