from __future__ import annotations

import sys
from pathlib import Path

MODULE_ROOT = Path(__file__).resolve().parents[1]
CRM_MODULES_ROOT = MODULE_ROOT.parent
if str(CRM_MODULES_ROOT) not in sys.path:
    sys.path.insert(0, str(CRM_MODULES_ROOT))
CRM_ROOT = MODULE_ROOT.parents[1]
if str(CRM_ROOT) not in sys.path:
    sys.path.insert(0, str(CRM_ROOT))
