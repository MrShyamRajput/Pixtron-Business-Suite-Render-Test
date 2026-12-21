from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse


router = APIRouter(include_in_schema=False)


@router.get("/dev/testing")
def testing_dashboard(request: Request) -> FileResponse:
    if (
        request.client is None
        or request.client.host not in {"127.0.0.1", "::1"}
        or request.url.hostname != "127.0.0.1"
        or any(name in request.headers for name in ("forwarded", "x-forwarded-for", "x-forwarded-host"))
    ):
        raise HTTPException(404)

    return FileResponse(
        Path(__file__).with_name("dev_testing.html"),
        media_type="text/html",
        headers={
            "Cache-Control": "no-store",
            "Content-Security-Policy": (
                "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
                "connect-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; "
                "base-uri 'none'; form-action 'none'"
            ),
            "Referrer-Policy": "no-referrer",
            "X-Content-Type-Options": "nosniff",
        },
    )
