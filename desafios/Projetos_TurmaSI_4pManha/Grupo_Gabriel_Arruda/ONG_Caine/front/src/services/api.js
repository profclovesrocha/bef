const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pix-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function parseError(response, fallbackMessage) {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string' && data.detail.trim()) {
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const firstMsg = data.detail[0]?.msg;
      if (typeof firstMsg === 'string' && firstMsg.trim()) {
        return firstMsg.replace(/^Value error,\s*/i, '');
      }
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return fallbackMessage;
}

export async function createPixDonation(payload) {
  const response = await fetch(`${API_BASE}/api/v1/donations/pix`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': generateIdempotencyKey(),
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'Não foi possível gerar o Pix agora.'));
  }
  return response.json();
}

export async function fetchDonationStatus(donationId) {
  const response = await fetch(`${API_BASE}/api/v1/donations/${donationId}/status`);
  if (!response.ok) {
    throw new Error(await parseError(response, 'Erro ao consultar status da doação.'));
  }
  return response.json();
}

export async function submitContactMessage(payload) {
  const response = await fetch(`${API_BASE}/api/v1/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'Não foi possível enviar sua mensagem.'));
  }
  return response.json();
}

export async function fetchOrgInfo() {
  const response = await fetch(`${API_BASE}/api/v1/org/info`);
  if (!response.ok) {
    throw new Error('Erro ao carregar informações da ONG.');
  }
  return response.json();
}

export async function fetchTransparencySummary() {
  const response = await fetch(`${API_BASE}/api/v1/transparency/summary`);
  if (!response.ok) {
    throw new Error('Erro ao carregar resumo de transparência.');
  }
  return response.json();
}

export async function fetchAdminMessages(adminKey) {
  const response = await fetch(`${API_BASE}/api/v1/admin/messages`, {
    headers: { 'X-Admin-Key': adminKey },
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'Falha ao carregar mensagens.'));
  }
  return response.json();
}

export async function fetchAdminDonations(adminKey) {
  const response = await fetch(`${API_BASE}/api/v1/admin/donations`, {
    headers: { 'X-Admin-Key': adminKey },
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'Falha ao carregar doações.'));
  }
  return response.json();
}

export async function confirmStaticPixDonation(donationId, adminKey) {
  const response = await fetch(`${API_BASE}/api/v1/admin/donations/${donationId}/confirm`, {
    method: 'PATCH',
    headers: { 'X-Admin-Key': adminKey },
  });
  if (!response.ok) {
    throw new Error(await parseError(response, 'Não foi possível confirmar a doação.'));
  }
  return response.json();
}
