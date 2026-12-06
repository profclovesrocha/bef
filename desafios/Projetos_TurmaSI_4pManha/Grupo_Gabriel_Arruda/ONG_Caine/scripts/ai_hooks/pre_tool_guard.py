# Responsabilidade da pasta: implementa guardrails locais de edição, testes e encerramento.
# Responsabilidade deste arquivo: implementa a parte correspondente de pre_tool_guard.
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

DESTRUCTIVE_CMD_PATTERNS = [
    re.compile(r"\brm\s+-rf\s+/(?:\s|$)"),
    re.compile(r"\bgit\s+push\b[^\n]*(?:--force|-f)\b"),
    re.compile(r"--no-verify\b"),
    re.compile(r"\bgit\s+reset\s+--hard\b"),
]

ASK_CMD_PATTERNS = [
    re.compile(r"\bvercel\b[^\n]*--prod\b"),
    re.compile(r"\bgit\s+(?:merge|rebase)\b[^\n]*\bmain\b"),
]

SECRET_PATTERNS = [
    re.compile(r"sk_(?:live|test)_[0-9a-zA-Z]{10,}"),
    re.compile(r"whsec_[0-9a-zA-Z]{10,}"),
    re.compile(r"\$aact_(?:prod|hmlg|sandbox)_[0-9a-zA-Z=:+/$-]{10,}"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
]


# _is_env_secret_file: função; recebe path_str (str); retorna bool.
def _is_env_secret_file(path_str: str) -> bool:
    name = Path(path_str).name
    return name == ".env" or (name.startswith(".env.") and name != ".env.example")


# _contains_secret: função; recebe text (str); retorna bool.
def _contains_secret(text: str) -> bool:
    return any(pattern.search(text) for pattern in SECRET_PATTERNS)


# evaluate_tool_call: função; recebe payload (dict[str, Any]); retorna dict[str, Any].
def evaluate_tool_call(payload: dict[str, Any]) -> dict[str, Any]:
    """Evaluate a PreToolUse payload and return allow/ask/deny decision."""
    tool_call = payload.get("toolCall") or {}
    tool_name = str(tool_call.get("name", ""))
    args = tool_call.get("args") or {}

    if tool_name == "run_command":
        cmd = str(args.get("CommandLine", ""))
        for pattern in DESTRUCTIVE_CMD_PATTERNS:
            if pattern.search(cmd):
                return {
                    "decision": "deny",
                    "reason": f"Guardrail blocked destructive/unsafe command matching {pattern.pattern}.",
                }
        for pattern in ASK_CMD_PATTERNS:
            if pattern.search(cmd):
                return {
                    "decision": "ask",
                    "reason": "Production deploy or main-branch mutation requires explicit confirmation.",
                }

    if tool_name in {"write_file", "edit_file"}:
        path_str = str(args.get("Path", ""))
        if path_str and _is_env_secret_file(path_str):
            return {
                "decision": "deny",
                "reason": "Writing secrets to .env files is blocked; edit .env.example or configure Vercel/GitHub secrets.",
            }
        content = str(args.get("Content", "") or args.get("Replacement", ""))
        is_test_file = "test_" in Path(path_str).name or ".test." in Path(path_str).name
        if content and not is_test_file and _contains_secret(content):
            return {
                "decision": "deny",
                "reason": "Guardrail detected a hardcoded secret/private key in file content.",
            }

    return {"decision": "allow"}


# main: função; recebe nenhum; retorna None.
def main() -> None:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError:
        payload = {}
    print(json.dumps(evaluate_tool_call(payload)))


if __name__ == "__main__":
    main()
