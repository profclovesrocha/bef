# Responsabilidade da pasta: implementa integrações externas de pagamento e notificação.
# Responsabilidade deste arquivo: compõe e envia notificações internas por Resend ou SMTP.
from __future__ import annotations

import asyncio
import html
import logging
import smtplib
from email.message import EmailMessage
from typing import Literal, Protocol

import httpx

from app.core.config import Settings

logger = logging.getLogger(__name__)


# Contrato para notificar a equipe sobre ofertas de doação de alimentos.
class EmailNotifier(Protocol):
    """Port for notifying the ONG team about food donations."""

# Envia os dados da oferta e informa se a notificação foi concluída com sucesso.
    async def send_food_donation_notification(
        self,
        *,
        sender_name: str,
        sender_contact: str,
        message: str,
    ) -> bool: ...


# Escapa os dados para HTML e cria versões HTML e texto simples do mesmo aviso.
def _build_html_and_text(*, sender_name: str, sender_contact: str, message: str) -> tuple[str, str]:
    safe_name = html.escape(sender_name, quote=True)
    safe_contact = html.escape(sender_contact, quote=True)
    safe_message = html.escape(message, quote=True).replace("\n", "<br>")

    html_body = (
        "<h2>Nova oferta de doacao de alimentos - ONG CAINE</h2>"
        f"<p><strong>Nome:</strong> {safe_name}</p>"
        f"<p><strong>Contato para retorno:</strong> {safe_contact}</p>"
        f"<p><strong>Mensagem:</strong><br>{safe_message}</p>"
    )
    text_body = (
        "Nova oferta de doacao de alimentos - ONG CAINE\n\n"
        f"Nome: {sender_name}\n"
        f"Contato para retorno: {sender_contact}\n"
        f"Mensagem:\n{message}\n"
    )
    return html_body, text_body


# Envia notificações pelo provedor configurado sem expor falhas ao formulário público.
class ConfiguredEmailNotifier:
    """Email notifier supporting Resend HTTP API and SMTP with auto-detection."""

# Guarda as configurações usadas para escolher e autenticar o transporte de e-mail.
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

# Resolve provedor explícito ou detecta Resend/SMTP pelas credenciais disponíveis.
    def resolved_provider(self) -> Literal["none", "resend", "smtp"]:
        explicit = self._settings.email_provider
        has_resend = bool(self._settings.resend_api_key.strip())
        has_smtp = bool(
            self._settings.smtp_host.strip()
            and self._settings.smtp_user.strip()
            and self._settings.smtp_password.strip()
        )
        if explicit == "resend":
            return "resend" if has_resend else "none"
        if explicit == "smtp":
            return "smtp" if has_smtp else "none"
        if has_resend:
            return "resend"
        if has_smtp:
            return "smtp"
        return "none"

# Informa se há transporte e destinatário prontos para receber notificações.
    @property
    def is_configured(self) -> bool:
        return self.resolved_provider() != "none" and bool(
            self._settings.food_donation_notify_email.strip()
        )

# Monta e envia o aviso pelo provedor resolvido; registra falha sem incluir conteúdo pessoal.
    async def send_food_donation_notification(
        self,
        *,
        sender_name: str,
        sender_contact: str,
        message: str,
    ) -> bool:
        provider = self.resolved_provider()
        recipient = self._settings.food_donation_notify_email.strip()
        if provider == "none" or not recipient:
            return False

        subject = "ONG CAINE — Nova oferta de doacao de alimentos"
        html_body, text_body = _build_html_and_text(
            sender_name=sender_name,
            sender_contact=sender_contact,
            message=message,
        )

        try:
            if provider == "resend":
                await self._send_via_resend(
                    recipient=recipient,
                    subject=subject,
                    html_body=html_body,
                    text_body=text_body,
                )
            else:
                await asyncio.to_thread(
                    self._send_via_smtp,
                    recipient=recipient,
                    subject=subject,
                    html_body=html_body,
                    text_body=text_body,
                )
            return True
        except Exception as exc:
            logger.warning(
                "Food donation email notification failed via %s (%s).",
                provider,
                type(exc).__name__,
            )
            return False

# Envia a mensagem HTML/texto pelo endpoint HTTP do Resend e propaga erros de transporte.
    async def _send_via_resend(
        self,
        *,
        recipient: str,
        subject: str,
        html_body: str,
        text_body: str,
    ) -> None:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {self._settings.resend_api_key.strip()}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": self._settings.email_from,
                    "to": [recipient],
                    "subject": subject,
                    "html": html_body,
                    "text": text_body,
                },
            )
            resp.raise_for_status()

# Envia a mensagem por SMTP, iniciando TLS quando configurado e autenticando com credenciais.
    def _send_via_smtp(
        self,
        *,
        recipient: str,
        subject: str,
        html_body: str,
        text_body: str,
    ) -> None:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = self._settings.email_from
        msg["To"] = recipient
        msg.set_content(text_body)
        msg.add_alternative(html_body, subtype="html")

        host = self._settings.smtp_host.strip()
        with smtplib.SMTP(host, self._settings.smtp_port, timeout=10) as smtp_conn:
            if self._settings.smtp_use_tls:
                smtp_conn.starttls()
            smtp_conn.login(self._settings.smtp_user.strip(), self._settings.smtp_password)
            smtp_conn.send_message(msg)
