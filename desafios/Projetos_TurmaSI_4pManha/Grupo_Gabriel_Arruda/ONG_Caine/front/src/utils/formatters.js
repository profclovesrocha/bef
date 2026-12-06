// Responsabilidade da pasta: oferece funções auxiliares de formato e transformação.
// Responsabilidade deste arquivo: normaliza e formata CPF, texto copiado, URLs seguras e datas.

// Aplica a pontuação padrão ao CPF digitado e limita o valor a onze algarismos.
export function formatCpfInput(rawValue) {
  const digits = String(rawValue || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

// Remove pontuação e outros caracteres, retornando no máximo onze dígitos do CPF.
export function extractCpfDigits(formattedCpf) {
  return String(formattedCpf || '').replace(/\D/g, '').slice(0, 11);
}

// Valida onze dígitos, rejeitando repetições e conferindo os verificadores do CPF.
export function isValidCpfDigits(digits) {
  if (!/^\d{11}$/.test(digits)) return false;
  if (new Set(digits).size === 1) return false;

  for (const checkIndex of [9, 10]) {
    let total = 0;
    for (let i = 0; i < checkIndex; i += 1) {
      total += Number(digits[i]) * (checkIndex + 1 - i);
    }
    const expected = (total * 10) % 11 === 10 ? 0 : (total * 10) % 11;
    if (Number(digits[checkIndex]) !== expected) {
      return false;
    }
  }
  return true;
}

// Copia texto pela Clipboard API ou por fallback legado e informa se a operação foi bem-sucedida.
export async function copyTextToClipboard(text) {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let copied;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  document.body.removeChild(textarea);
  return copied;
}

// Aceita apenas URLs parseáveis cujo protocolo seja HTTPS.
export function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// Formata uma data ISO conforme o idioma solicitado; retorna vazio se a entrada não for válida.
export function formatPublicationDate(isoString, language = 'pt-BR') {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
