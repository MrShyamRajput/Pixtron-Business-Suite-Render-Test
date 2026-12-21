from app.modules.auth.action_tokens import InMemoryActionTokenRepository
from app.modules.auth.models import User
from app.shared.email_service import EmailService


def send_setup_invitation(
    user: User, tokens: InMemoryActionTokenRepository, email: EmailService,
    setup_path: str, lifetime_hours: int, subject: str,
) -> None:
    token = tokens.issue(user.id, user.tenant_id, "invitation", lifetime_hours * 60)
    try:
        email.send(
            user.email,
            subject,
            f"Account setup link: {email.setup_link(token)}\n"
            f"Use the token from the link in the request body for POST {setup_path}.",
        )
    except Exception:
        tokens.consume(token, "invitation")
        raise
