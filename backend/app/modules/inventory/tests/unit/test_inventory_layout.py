"""Check the business-area package layout."""
from pathlib import Path


def test_business_area_files_exist():
    root = Path(__file__).resolve().parents[2]
    areas = [p for p in root.iterdir() if p.is_dir() and (p / "router.py").is_file()]
    assert areas
    for area in areas:
        for filename in ("__init__.py", "router.py", "repository.py", "schemas.py", "service.py"):
            assert (area / filename).is_file(), f"{area.name}/{filename}"
