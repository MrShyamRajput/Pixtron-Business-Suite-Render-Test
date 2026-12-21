from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, UTC
from email.headerregistry import Address
from email.message import EmailMessage as SMTPMessage
import smtplib
import ssl
from threading import RLock

from app.core.config import Settings


@dataclass(frozen=True)
class EmailMessage:
    recipient: str
    subject: str
    body: str = field(repr=False)

    created_at: datetime = field(
        default_factory=lambda: datetime.now(UTC)
    )


class EmailDeliveryError(RuntimeError):
    pass


class EmailService(ABC):
    def setup_link(self, token: str) -> str:
        return f"/docs#token={token}"

    def reset_body(self, token: str, reset_path: str) -> str:
        return f"Password reset token: {token}"


    @abstractmethod
    def send(
        self,
        recipient: str,
        subject: str,
        body: str,
    ) -> None:
        pass


class MockEmailService(EmailService):

    def __init__(self):
        self._outbox: list[EmailMessage] = []
        self._lock = RLock()

    def send(
        self,
        recipient: str,
        subject: str,
        body: str,
    ) -> None:

        message = EmailMessage(
            recipient=recipient,
            subject=subject,
            body=body,
        )

        with self._lock:
            self._outbox.append(message)

    def get_messages(
        self,
        recipient: str,
    ) -> list[EmailMessage]:

        with self._lock:
            return [
                message
                for message in self._outbox
                if message.recipient.lower()
                == recipient.lower()
            ]

    def clear(self) -> None:

        with self._lock:
            self._outbox.clear()


class SMTPEmailService(EmailService):
    def __init__(self, settings: Settings):
        self.settings = settings
        try:
            self.sender = Address(
                display_name=settings.SMTP_FROM_NAME, addr_spec=settings.SMTP_FROM_EMAIL,
            )
        except (ValueError, IndexError):
            raise RuntimeError("SMTP sender address is missing or invalid") from None
        if not (
            settings.SMTP_HOST.strip()
            and settings.SMTP_USERNAME.get_secret_value().strip()
            and settings.SMTP_PASSWORD.get_secret_value().strip()
        ):
            raise RuntimeError("SMTP host, username, and password are required")

    def setup_link(self, token: str) -> str:
        return f"{str(self.settings.EMAIL_LINK_BASE_URL).rstrip('/')}{super().setup_link(token)}"

    def reset_body(self, token: str, reset_path: str) -> str:
        return (
            f"Password reset link: {self.setup_link(token)}\n"
            f"Use the token from the link in the request body for POST {reset_path}."
        )

    def send(self, recipient: str, subject: str, body: str) -> None:
        smtp = None
        try:
            message = SMTPMessage()
            message["From"] = self.sender
            message["To"] = Address(addr_spec=recipient)
            message["Subject"] = subject
            message.set_content(body)

            smtp = smtplib.SMTP(self.settings.SMTP_HOST, self.settings.SMTP_PORT, timeout=10)
            smtp.ehlo()
            smtp.starttls(context=ssl.create_default_context())
            smtp.ehlo()
            smtp.login(
                self.settings.SMTP_USERNAME.get_secret_value(),
                self.settings.SMTP_PASSWORD.get_secret_value(),
            )
            if smtp.send_message(message):
                raise EmailDeliveryError("Email delivery failed")
        except (OSError, smtplib.SMTPException, ValueError):
            raise EmailDeliveryError("Email delivery failed") from None
        finally:
            if smtp is not None:
                try:
                    smtp.close()
                except OSError:
                    pass


def create_email_service(settings: Settings) -> EmailService:
    if settings.EMAIL_BACKEND == "smtp":
        return SMTPEmailService(settings)
    return MockEmailService()