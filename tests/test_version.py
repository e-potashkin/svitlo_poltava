"""Check that the integration and the card cache-busting version agree.

Run: python3 tests/test_version.py
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / "custom_components" / "svitlo_poltava"

manifest = json.loads((INTEGRATION / "manifest.json").read_text(encoding="utf-8"))
const = (INTEGRATION / "const.py").read_text(encoding="utf-8")
match = re.search(r'^VERSION = "([^"]+)"', const, re.MULTILINE)

if not match or match.group(1) != manifest["version"]:
    print("FAIL")
    print(f"  manifest version: {manifest.get('version')}")
    print(f"  const.py VERSION: {match.group(1) if match else 'missing'}")
    raise SystemExit(1)

print(f"ok - version {manifest['version']} matches manifest and const.py")
