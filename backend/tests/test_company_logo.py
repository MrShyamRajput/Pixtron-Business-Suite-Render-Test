from io import BytesIO

import pytest
from fastapi import HTTPException, Request
from PIL import Image, PngImagePlugin

from app.main import app
from app.modules.tenants import logos
from app.modules.tenants.router import _read_logo
from test_rbac import tokens_for, user
from test_tenants import onboard, platform, register, registration


def photograph(format="PNG", size=(12, 8), color="navy", **image_options):
    with Image.new("RGB", size, color) as image, BytesIO() as output:
        image.save(output, format=format, **image_options)
        return output.getvalue()


def upload(client, url, headers, data, media="image/png"):
    return client.put(url, headers={**headers, "Content-Type": media}, content=data)


def test_logo_lifecycle_oversight_and_tenant_isolation(platform):
    client, platform_headers, plan = platform
    company = register(client, platform_headers, registration(plan))
    other = register(client, platform_headers, registration(plan, "other-owner@example.com"))
    admin, _ = onboard(client, platform_headers, company)
    other_admin, _ = onboard(client, platform_headers, other, "other-owner@example.com")
    tenant = app.state.user_repository.get_by_email("owner@example.com").tenant_id
    ordinary, _ = tokens_for(user(tenant))
    logo = f"{company}/logo"

    assert client.get(logo).status_code == 401
    assert client.get(logo, headers=admin).status_code == 404
    assert upload(client, logo, admin, photograph()).status_code == 204
    response = client.get(logo, headers=admin)
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert client.get(logo, headers=platform_headers).content == response.content

    for outsider in (ordinary, other_admin):
        assert client.get(logo, headers=outsider).status_code == 403
        assert upload(client, logo, outsider, photograph()).status_code == 403
        assert client.delete(logo, headers=outsider).status_code == 403
    assert upload(client, logo, platform_headers, photograph()).status_code == 403
    assert client.delete(logo, headers=platform_headers).status_code == 403
    assert client.get(f"{other}/logo", headers=admin).status_code == 403
    assert client.patch(company, headers=admin, json={"address": "Updated street"}).status_code == 200
    assert client.patch(company, headers=admin, json={"country": "France"}).status_code == 403
    assert client.patch(company, headers=platform_headers, json={"country": "France"}).status_code == 200

    assert upload(client, logo, admin, photograph("JPEG"), "image/jpeg").status_code == 204
    assert client.get(logo, headers=admin).headers["content-type"] == "image/jpeg"
    assert client.delete(logo, headers=admin).status_code == 204
    assert client.get(logo, headers=admin).status_code == 404
    assert client.delete(logo, headers=admin).status_code == 404
    assert upload(client, logo, admin, photograph()).status_code == 204

    store = app.state.company_service.logos
    saved = store.get(tenant)
    assert client.post(f"{company}/deactivate", headers=platform_headers).status_code == 200
    assert client.get(logo, headers=platform_headers).status_code == 404
    assert client.get(logo, headers=admin).status_code == 401
    assert store.get(tenant) == saved
    assert client.post(f"{company}/activate", headers=platform_headers).status_code == 200
    assert client.get(logo, headers=platform_headers).status_code == 200
    assert client.delete(company, headers=platform_headers).status_code == 200
    assert client.get(logo, headers=platform_headers).status_code == 404
    assert store.get(tenant) == saved

    events = app.state.audit_service.list_events(tenant)
    operations = {(event.action, event.outcome) for event in events if event.feature == "logo"}
    assert {("company.upload_company_logo", "success"), ("company.get_company_logo", "success"),
            ("company.remove_company_logo", "success"), ("company.upload_company_logo", "failure")} <= operations


def test_logo_validation_removes_metadata_and_preserves_previous_logo(platform, monkeypatch):
    client, platform_headers, plan = platform
    company = register(client, platform_headers, registration(plan))
    admin, _ = onboard(client, platform_headers, company)
    logo = f"{company}/logo"
    png_info = PngImagePlugin.PngInfo()
    png_info.add_text("private", "synthetic-sensitive-metadata")
    assert upload(client, logo, admin, photograph(pnginfo=png_info)).status_code == 204
    original = client.get(logo, headers=admin).content
    with Image.open(BytesIO(original)) as normalized:
        assert "private" not in normalized.info

    with Image.new("RGBA", (8, 8), "blue") as frame, Image.new("RGBA", (8, 8), "red") as second, BytesIO() as out:
        frame.save(out, format="PNG", save_all=True, append_images=[second], duration=100)
        animated = out.getvalue()
    png = photograph()
    corrupted = png[:30] + bytes([png[30] ^ 1]) + png[31:]
    cases = (
        (b"<svg>data</svg>", "image/svg+xml", 415),
        (photograph("JPEG"), "image/png", 415),
        (photograph("GIF"), "image/png", 422),
        (photograph(size=(2049, 1)), "image/png", 422),
        (photograph(size=(1, 2049)), "image/png", 422),
        (png[:-1], "image/png", 422), (corrupted, "image/png", 422),
        (png + b"trailing payload", "image/png", 422),
        (animated, "image/png", 422),
        (b"x" * (logos.MAX_LOGO_BYTES + 1), "image/png", 413),
    )
    for data, media, status in cases:
        assert upload(client, logo, admin, data, media).status_code == status
        assert client.get(logo, headers=admin).content == original

    def fail_write(*args):
        raise logos.LogoStorageError("private storage detail")

    monkeypatch.setattr(app.state.company_service.logos, "replace", fail_write)
    failed = upload(client, logo, admin, photograph(color="red"))
    assert failed.status_code == 503
    assert "private storage detail" not in failed.text
    assert client.get(logo, headers=admin).content == original


@pytest.mark.asyncio
@pytest.mark.parametrize("headers", [[(b"content-type", b"image/png")],
                                      [(b"content-type", b"image/png"), (b"content-length", b"10")]])
async def test_stream_stops_at_limit_without_trusting_declared_length(headers):
    chunks = iter((b"a" * logos.MAX_LOGO_BYTES, b"b", b"unread"))
    received = []

    async def receive():
        data = next(chunks)
        received.append(len(data))
        return {"type": "http.request", "body": data, "more_body": True}

    request = Request({"type": "http", "headers": headers}, receive)
    with pytest.raises(HTTPException) as denied:
        await _read_logo(request)
    assert denied.value.status_code == 413
    assert received == [logos.MAX_LOGO_BYTES, 1]
