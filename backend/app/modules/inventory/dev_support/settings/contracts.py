from dataclasses import dataclass


@dataclass(frozen=True)
class SettingsActor:
    subject_id: str
    tenant_id: str


class AuthenticationRequired(Exception):
    pass


class AuthorizationDenied(Exception):
    pass
