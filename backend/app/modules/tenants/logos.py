from dataclasses import dataclass, field
from io import BytesIO
from struct import unpack_from
from threading import RLock
from typing import Protocol
from uuid import UUID, uuid4
from zlib import crc32

from PIL import Image


MAX_LOGO_BYTES = 2 * 1024 * 1024
MAX_LOGO_DIMENSION = 2048
LOGO_FORMATS = {"image/png": "PNG", "image/jpeg": "JPEG"}
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


class InvalidLogo(ValueError):
    pass


class LogoTooLarge(InvalidLogo):
    pass


class UnsupportedLogoFormat(InvalidLogo):
    pass


class LogoStorageError(RuntimeError):
    pass


@dataclass(frozen=True, kw_only=True)
class CompanyLogo:
    media_type: str
    data: bytes = field(repr=False)
    id: UUID = field(default_factory=uuid4)


class LogoStorage(Protocol):
    """Private storage keyed by company ID. Failed replacements preserve the current logo."""

    def get(self, company_id: UUID) -> CompanyLogo | None: ...
    def replace(self, company_id: UUID, logo: CompanyLogo) -> None: ...
    def remove(self, company_id: UUID) -> bool: ...


class InMemoryLogoStorage:
    def __init__(self):
        self._logos: dict[UUID, CompanyLogo] = {}
        self._lock = RLock()

    def get(self, company_id: UUID) -> CompanyLogo | None:
        with self._lock:
            return self._logos.get(company_id)

    def replace(self, company_id: UUID, logo: CompanyLogo) -> None:
        with self._lock:
            self._logos[company_id] = logo

    def remove(self, company_id: UUID) -> bool:
        with self._lock:
            return self._logos.pop(company_id, None) is not None


def _check_dimensions(width: int, height: int) -> None:
    if not (1 <= width <= MAX_LOGO_DIMENSION and 1 <= height <= MAX_LOGO_DIMENSION):
        raise InvalidLogo("Logo dimensions must be between 1 and 2048 pixels per side")


def _check_png(data: bytes) -> None:
    if len(data) < 33 or data[8:16] != b"\x00\x00\x00\x0dIHDR":
        raise InvalidLogo("Invalid PNG header")
    _check_dimensions(*unpack_from(">II", data, 16))

    view = memoryview(data)
    position = 8
    while position + 12 <= len(data):
        length, kind = unpack_from(">I4s", data, position)
        end = position + 8 + length
        if end + 4 > len(data):
            break
        if kind in (b"acTL", b"fcTL", b"fdAT"):
            raise InvalidLogo("Animated logos are not supported")
        if crc32(view[position + 4:end]) != unpack_from(">I", data, end)[0]:
            raise InvalidLogo("Invalid PNG checksum")
        if kind == b"IEND":
            if length == 0 and end + 4 == len(data):
                return
            break
        position = end + 4
    raise InvalidLogo("Invalid PNG boundaries")


def normalize_logo(data: bytes, media_type: str) -> CompanyLogo:
    if len(data) > MAX_LOGO_BYTES:
        raise LogoTooLarge("Logo exceeds 2 MiB")
    expected = LOGO_FORMATS.get(media_type)
    if expected is None:
        raise UnsupportedLogoFormat("Use image/png or image/jpeg")
    if data.startswith(PNG_SIGNATURE):
        if expected != "PNG":
            raise UnsupportedLogoFormat("Image content does not match Content-Type")
        _check_png(data)
    elif data.startswith(b"\xff\xd8\xff"):
        if expected != "JPEG":
            raise UnsupportedLogoFormat("Image content does not match Content-Type")
        if not data.endswith(b"\xff\xd9"):
            raise InvalidLogo("Invalid JPEG boundaries")
    else:
        raise InvalidLogo("Upload a valid PNG or JPEG image")

    try:
        with Image.open(BytesIO(data), formats=[expected]) as image:
            _check_dimensions(*image.size)
            if getattr(image, "n_frames", 1) != 1:
                raise InvalidLogo("Animated logos are not supported")
            image.load()
            transparent = expected == "PNG" and ("A" in image.getbands() or "transparency" in image.info)
            with image.convert("RGBA" if transparent else "RGB") as clean:
                clean.info.clear()
                with BytesIO() as output:
                    clean.save(output, format=expected)
                    normalized = output.getvalue()
    except InvalidLogo:
        raise
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise InvalidLogo("Upload a valid PNG or JPEG image") from None

    if len(normalized) > MAX_LOGO_BYTES:
        raise LogoTooLarge("Normalized logo exceeds 2 MiB")
    return CompanyLogo(media_type=media_type, data=normalized)
