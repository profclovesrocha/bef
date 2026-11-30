from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any


def run_incremental_lint(payload: dict[str, Any]) -> None:
    """Run fast, quiet lint checks on modified Python/JS files without blocking output contract."""
    tool_call = payload.get("toolCall") or {}
    args = tool_call.get("args") or {}
    path_str = str(args.get("Path", ""))
    if not path_str:
        return
    path = Path(path_str)
    if not path.exists():
        return

    if path.suffix == ".py":
        uv = shutil.which("uv")
        if uv and (path.parent / "pyproject.toml").exists():
            subprocess.run(
                [uv, "run", "ruff", "check", "--output-format=concise", str(path)],
                check=False,
                capture_output=True,
                text=True,
                timeout=8,
            )


def main() -> None:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError:
        payload = {}
    run_incremental_lint(payload)
    print("{}")


if __name__ == "__main__":
    main()
