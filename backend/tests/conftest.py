from datetime import UTC, datetime, timedelta
import os

import pyotp
import pytest

# App settings are loaded during collection. Tests use the mock backend by default.
os.environ["EMAIL_BACKEND"] = "mock"


@pytest.fixture(autouse=True)
def totp_clock(monkeypatch):
    from app.modules.auth import mfa

    now = datetime.now(UTC)
    current = now.replace(second=(now.second // 30) * 30 + 10, microsecond=0)

    class TestClock(datetime):
        @classmethod
        def now(cls, tz=None):
            return current.astimezone(tz) if tz else current.astimezone().replace(tzinfo=None)

    def advance(seconds):
        nonlocal current
        current += timedelta(seconds=seconds)

    monkeypatch.setattr(mfa, "datetime", TestClock)
    monkeypatch.setattr(pyotp.TOTP, "now", lambda totp: totp.at(current))
    return advance


@pytest.hookimpl(wrapper=True, tryfirst=True)
def pytest_runtest_makereport(item, call):
    report = yield
    report.sections.clear()
    if report.failed:
        failure_type = call.excinfo.typename if call.excinfo else "Test failure"
        path, line, _ = item.location
        if call.excinfo and call.excinfo.traceback:
            entries = [entry for entry in call.excinfo.traceback if entry.path == item.path]
            if entries:
                line = entries[-1].lineno
        report.longrepr = (str(path), (line or 0) + 1, f"{failure_type} during {report.when}")
    return report


@pytest.hookimpl(wrapper=True, tryfirst=True)
def pytest_make_collect_report(collector):
    report = yield
    if report.failed:
        report.sections.clear()
        report.longrepr = "Collection failed (details suppressed)"
    return report
