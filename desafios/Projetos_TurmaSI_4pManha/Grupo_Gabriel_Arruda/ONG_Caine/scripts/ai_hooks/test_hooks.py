import subprocess
import tempfile
import unittest
from pathlib import Path

from scripts.ai_hooks.pre_tool_guard import evaluate_tool_call
from scripts.ai_hooks.session_bootstrap import build_bootstrap_payload
from scripts.ai_hooks.stop_gate import evaluate_stop


class PreToolGuardTests(unittest.TestCase):
    def test_denies_destructive_shell_commands(self) -> None:
        for cmd in [
            "rm -rf /",
            "git push --force origin main",
            "git commit --no-verify -m 'skip'",
        ]:
            result = evaluate_tool_call(
                {"toolCall": {"name": "run_command", "args": {"CommandLine": cmd}}}
            )
            self.assertEqual(result["decision"], "deny", msg=f"Should deny: {cmd}")

    def test_denies_writing_real_env_file_but_allows_example(self) -> None:
        denied = evaluate_tool_call(
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "/repo/back/.env", "Content": "STRIPE_SECRET_KEY=x"},
                }
            }
        )
        self.assertEqual(denied["decision"], "deny")

        allowed = evaluate_tool_call(
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "/repo/back/.env.example", "Content": "STRIPE_SECRET_KEY="},
                }
            }
        )
        self.assertEqual(allowed["decision"], "allow")

    def test_denies_stripe_secrets_in_source_code(self) -> None:
        secret = "sk_" + "live_" + "1234567890abcdef"
        result = evaluate_tool_call(
            {
                "toolCall": {
                    "name": "write_file",
                    "args": {
                        "Path": "/repo/back/app/config.py",
                        "Content": f'KEY = "{secret}"',
                    },
                }
            }
        )
        self.assertEqual(result["decision"], "deny")

    def test_asks_confirmation_for_production_deploy(self) -> None:
        result = evaluate_tool_call(
            {
                "toolCall": {
                    "name": "run_command",
                    "args": {"CommandLine": "vercel deploy --prod"},
                }
            }
        )
        self.assertEqual(result["decision"], "ask")

    def test_allows_safe_tdd_commands(self) -> None:
        result = evaluate_tool_call(
            {
                "toolCall": {
                    "name": "run_command",
                    "args": {"CommandLine": "uv run pytest -q --tb=short"},
                }
            }
        )
        self.assertEqual(result["decision"], "allow")


class SessionBootstrapTests(unittest.TestCase):
    def test_builds_compact_system_message_from_status(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            status_path = Path(tmp) / "docs" / "workflow" / "STATUS.md"
            status_path.parent.mkdir(parents=True)
            status_path.write_text("# Status\n- Fase Atual: Fase 1\n", encoding="utf-8")

            payload = build_bootstrap_payload(tmp)
            msg = payload["injectSteps"][0]["systemMessage"]["systemMessage"]
            self.assertIn("Fase Atual: Fase 1", msg)
            self.assertIn("TDD", msg)


class StopGateTests(unittest.TestCase):
    def test_never_loops_when_continuation_active(self) -> None:
        result = evaluate_stop({"continuationActive": True, "cwd": "."})
        self.assertNotEqual(result.get("decision"), "continue")

    def test_detects_untracked_status_file_inside_new_docs_dir(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            subprocess.run(["git", "init", "-q", str(root)], check=True)
            (root / "back").mkdir()
            (root / "back" / "app.py").write_text("x = 1\n", encoding="utf-8")
            (root / "docs" / "workflow").mkdir(parents=True)
            (root / "docs" / "workflow" / "STATUS.md").write_text("# OK\n", encoding="utf-8")

            result = evaluate_stop({"continuationActive": False, "cwd": str(root)})
            self.assertEqual(result.get("decision"), "allow")


if __name__ == "__main__":
    unittest.main()
