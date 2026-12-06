# Responsabilidade da pasta: implementa guardrails locais de edição, testes e encerramento.
# Responsabilidade deste arquivo: implementa a parte correspondente de session_bootstrap.
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any


# build_bootstrap_payload: função; recebe cwd (str); retorna dict[str, Any].
def build_bootstrap_payload(cwd: str) -> dict[str, Any]:
    """Read compact STATUS.md summary to bootstrap new AI sessions cheaply."""
    status_file = Path(cwd) / "docs" / "workflow" / "STATUS.md"
    if status_file.exists():
        lines = status_file.read_text(encoding="utf-8").splitlines()[:40]
        summary = "\n".join(lines)
    else:
        summary = "STATUS.md nao encontrado ainda."

    message = (
        "[ONG CAINE Guardrails] Siga TDD (Red->Green->Refactor), respeite .geminiignore "
        "e atualize docs/workflow/STATUS.md ao concluir tarefas.\n\n"
        f"{summary}"
    )
    return {
        "injectSteps": [
            {"systemMessage": {"systemMessage": message}}
        ]
    }


# main: função; recebe nenhum; retorna None.
def main() -> None:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError:
        payload = {}
    default_root = str(Path(__file__).resolve().parents[2])
    cwd = str(payload.get("cwd") or default_root)
    print(json.dumps(build_bootstrap_payload(cwd)))


if __name__ == "__main__":
    main()
