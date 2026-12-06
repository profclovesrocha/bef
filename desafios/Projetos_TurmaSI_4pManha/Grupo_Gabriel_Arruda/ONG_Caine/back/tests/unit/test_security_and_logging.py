# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade deste arquivo: verifica validação de CPF, minimização de dados e redação de
# logs.
import pytest

from app.core.logging import redact_pii
from app.core.security import hash_pii, mask_document, validate_cpf


# test_validate_cpf_accepts_valid_and_normalizes_digits: função; não recebe argumentos externos;
# retorna None.
def test_validate_cpf_accepts_valid_and_normalizes_digits() -> None:
    assert validate_cpf("529.982.247-25") == "52998224725"


# test_validate_cpf_rejects_invalid_values: função; recebe bad_cpf (str); retorna None.
@pytest.mark.parametrize("bad_cpf", ["", "11111111111", "12345678900", "52998224720", "abc"])
def test_validate_cpf_rejects_invalid_values(bad_cpf: str) -> None:
    with pytest.raises(ValueError):
        validate_cpf(bad_cpf)


# test_redact_pii_masks_cpf_email_and_secrets: função; não recebe argumentos externos; retorna
# None.
def test_redact_pii_masks_cpf_email_and_secrets() -> None:
    raw = "Donor 529.982.247-25 email maria@example.org key sk_" + "test_1234567890abcd"
    redacted = redact_pii(raw)
    assert "529.982.247-25" not in redacted
    assert "maria@example.org" not in redacted
    assert "1234567890abcd" not in redacted
    assert "[CPF_REDACTED]" in redacted
    assert "[EMAIL_REDACTED]" in redacted
    assert "[SECRET_REDACTED]" in redacted


# test_hash_pii_and_mask_document_hide_plaintext: função; não recebe argumentos externos;
# retorna None.
def test_hash_pii_and_mask_document_hide_plaintext() -> None:
    digest = hash_pii("52998224725", salt="test-salt")
    assert len(digest) == 64
    assert "52998224725" not in digest
    assert mask_document("52998224725") == "***.***.***-25"
