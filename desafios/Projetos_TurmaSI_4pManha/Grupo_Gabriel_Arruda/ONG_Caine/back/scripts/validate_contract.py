# Responsabilidade da pasta: contém scripts auxiliares de validação e manutenção.
# Responsabilidade: confere rotas OpenAPI exigidas e a coleção Postman.
from __future__ import annotations

import json
import sys
from pathlib import Path

BACK_ROOT = Path(__file__).resolve().parents[1]
if str(BACK_ROOT) not in sys.path:
    sys.path.insert(0, str(BACK_ROOT))

from app.main import create_app  # noqa: E402


# Monta o esquema da API, compara contratos exigidos e encerra com erro se houver rota ausente.
def main() -> None:
    app = create_app()
    schema = app.openapi()
    paths = set(schema.get("paths", {}).keys())

    required_paths = {
        "/api/v1/health",
        "/api/v1/donations/pix",
        "/api/v1/donations/{donation_id}/status",
        "/api/v1/webhooks/asaas",
        "/api/v1/contact",
        "/api/v1/org/info",
        "/api/v1/projects",
        "/api/v1/publications",
        "/api/v1/transparency/summary",
        "/api/v1/admin/system-status",
        "/api/v1/admin/messages",
        "/api/v1/admin/donations",
        "/api/v1/admin/donations/{donation_id}/confirm",
        "/api/v1/admin/donations/{donation_id}/reject",
        "/api/v1/admin/donations/{donation_id}/sync",
        "/api/v1/admin/projects",
        "/api/v1/admin/projects/{project_id}",
        "/api/v1/admin/publications",
        "/api/v1/admin/publications/{publication_id}",
    }
    missing = required_paths - paths
    if missing:
        raise SystemExit(f"Missing OpenAPI paths: {sorted(missing)}")

    collection_path = BACK_ROOT.parent / "postman" / "ong-caine.collection.json"
    collection = json.loads(collection_path.read_text(encoding="utf-8"))
    if not collection.get("item"):
        raise SystemExit("Postman collection has no items.")

    print(
        f"Contract check passed: {len(paths)} OpenAPI routes "
        f"and {len(collection['item'])} Postman requests."
    )


if __name__ == "__main__":
    main()
