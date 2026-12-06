# Responsabilidade da pasta: implementa os endpoints serverless e feature flags executados na
# Vercel.
# Responsabilidade deste arquivo: expõe a API FastAPI para execução serverless na Vercel.
from __future__ import annotations

import sys
from pathlib import Path

BACK_DIR = str(Path(__file__).resolve().parents[1] / "back")
if BACK_DIR not in sys.path:
    sys.path.insert(0, BACK_DIR)

from app.main import app  # noqa: E402, F401
