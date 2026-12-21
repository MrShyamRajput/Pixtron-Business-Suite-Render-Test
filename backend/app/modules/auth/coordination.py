from functools import wraps

from fastapi import HTTPException


def coordinate_auth(operation):
    """Serialize authentication state changes within the serving process."""
    @wraps(operation)
    def coordinated(*args, **kwargs):
        request = kwargs["request"]
        with request.app.state.auth_lock:
            session = getattr(request.state, "auth_session", None)
            if session:
                idle = request.app.state.security_policies.effective(session[2]).session_idle_minutes
                renewal_only = getattr(request.state, "renewal_only", False)
                if (
                    renewal_only and not request.app.state.company_service.is_subscription_expired(session[2])
                ) or not request.app.state.session_repository.validate_and_touch(
                    *session, idle, renewal_only=renewal_only,
                ):
                    raise HTTPException(
                        status_code=401,
                        detail="Invalid or expired session",
                        headers={"WWW-Authenticate": "Bearer"},
                    )
            return operation(*args, **kwargs)

    return coordinated
