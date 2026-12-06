# Responsabilidade da pasta: implementa guardrails locais de edição, testes e encerramento.
# Responsabilidade deste arquivo: implementa a parte correspondente de stop_gate.
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any


# evaluate_stop: função; recebe payload (dict[str, Any]); retorna dict[str, Any].
def evaluate_stop(payload: dict[str, Any]) -> dict[str, Any]:
    """Remind agent to update STATUS.md when source files changed without status update."""
    if payload.get("continuationActive"):
        return {"decision": "allow"}
    if payload.get("terminationReason") in {"USER_CANCELED", "MAX_INVOCATIONS", "MAX_TOKEN_BUDGET_EXCEEDED"}:
        return {"decision": "allow"}

    cwd = Path(str(payload.get("cwd") or "."))
    if not (cwd / ".git").exists():
        return {"decision": "allow"}

    res = subprocess.run(
        ["git", "-C", str(cwd), "status", "--porcelain", "-uall"],
        capture_output=True,
        text=True,
        check=False,
    )
    changed = [line.strip() for line in res.stdout.splitlines() if line.strip()]
    code_changed = any(
        ("back/" in line or "front/src/" in line) for line in changed
    )
    status_updated = any("docs/workflow/STATUS.md" in line for line in changed)

    if code_changed and not status_updated:
        return {
            "decision": "continue",
            "reason": "Atualize docs/workflow/STATUS.md com o progresso verificado antes de finalizar.",
        }
    return {"decision": "allow"}


# main: função; recebe nenhum; retorna None.
def main() -> None:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError:
        payload = {}
    print(json.dumps(evaluate_stop(payload)))


if __name__ == "__main__":
    main()
