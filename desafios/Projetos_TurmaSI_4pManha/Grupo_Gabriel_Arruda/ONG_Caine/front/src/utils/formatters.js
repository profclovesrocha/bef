export function formatCpfInput(rawValue) {
  const digits = String(rawValue || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function extractCpfDigits(formattedCpf) {
  return String(formattedCpf || '').replace(/\D/g, '').slice(0, 11);
}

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
