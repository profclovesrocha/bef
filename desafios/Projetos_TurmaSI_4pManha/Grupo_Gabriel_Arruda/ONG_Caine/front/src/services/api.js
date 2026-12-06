// Responsabilidade da pasta: centraliza chamadas HTTP e integração com a API.
// Responsabilidade: centraliza HTTP, tratamento de erros e operações públicas/administrativas.

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export const DEFAULT_FEATURE_FLAGS = {
  'publications-page': true,
  'food-donation-email': true,
  'asaas-pix-enabled': true,
};

// generateIdempotencyKey: Gera uma chave única para impedir o processamento duplicado da doação.
function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pix-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class ApiError extends Error {
  constructor(message, { code = '', status = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

// classifyErrorCode: Classifica o status HTTP e a mensagem da API em um código de erro traduzível.
function classifyErrorCode(status, rawMessage = '', firstDetail = null) {
  const loc = Array.isArray(firstDetail?.loc) ? firstDetail.loc.map(String) : [];
  const type = String(firstDetail?.type || '');
  const msg = String(rawMessage || '');

  if (status === 429 || /muitas requisi/i.test(msg)) return 'RATE_LIMIT';
  if (status === 401 || /credencial administrativa|autentica/i.test(msg)) return 'UNAUTHORIZED';

  if (loc.includes('amount_cents')) {
    if (type === 'less_than_equal' || /less than or equal to 1000000|m[aá]ximo|10\.000/i.test(msg)) {
      return 'MAX_DONATION_AMOUNT';
    }
    return 'MIN_DONATION_AMOUNT';
  }
  if (/valor m[ií]nimo|greater than or equal to 500|limites permitidos/i.test(msg)) {
    return 'MIN_DONATION_AMOUNT';
  }
  if (/valor m[aá]ximo|less than or equal to 1000000/i.test(msg)) {
    return 'MAX_DONATION_AMOUNT';
  }

  if (loc.includes('donor_cpf') || /cpf/i.test(msg)) {
    return /obrigat[oó]rio/i.test(msg) ? 'CPF_REQUIRED' : 'INVALID_CPF';
  }
  if (loc.includes('lgpd_consent') || /consentimento|lgpd/i.test(msg)) {
    return 'LGPD_CONSENT_REQUIRED';
  }
  if (loc.some((part) => ['sender_name', 'sender_contact', 'message'].includes(part))) {
    return 'INVALID_CONTACT_FIELDS';
  }
  if (status === 502 || status === 503 || /indispon[ií]vel|n[aã]o foi poss[ií]vel gerar/i.test(msg)) {
    return 'SERVICE_UNAVAILABLE';
  }
  return '';
}

// getTranslatedApiError: Recebe um erro da API e as traduções atuais; retorna a mensagem correta ao usuário.
export function getTranslatedApiError(err, t, scope = 'pix') {
  const rawMessage = err instanceof Error ? err.message : '';
  const code = err?.code || classifyErrorCode(err?.status || 0, rawMessage);

  const byCode = {
    MIN_DONATION_AMOUNT: t?.pix?.errMinAmount,
    MAX_DONATION_AMOUNT: t?.pix?.errMaxAmount,
    CPF_REQUIRED: t?.pix?.errCpf,
    INVALID_CPF: t?.pix?.errInvalidCpf,
    LGPD_CONSENT_REQUIRED: t?.contato?.errConsent,
    INVALID_CONTACT_FIELDS: t?.contato?.errFields,
    RATE_LIMIT: t?.apiErrors?.rateLimit,
    SERVICE_UNAVAILABLE: t?.apiErrors?.unavailable,
    UNAUTHORIZED: t?.apiErrors?.unauthorized,
  };
  if (code && byCode[code]) {
    return byCode[code];
  }
  const isRawPydanticMsg = /^(Input should|String should|Value error)/i.test(rawMessage);
  if (rawMessage && !isRawPydanticMsg) {
    return rawMessage;
  }
  return t?.[scope]?.errGeneric || t?.apiErrors?.generic || 'Erro inesperado.';
}

// parseError: Lê o JSON ou texto de uma resposta HTTP com falha; retorna uma instância ApiError.
async function parseError(response, fallbackMessage) {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string' && data.detail.trim()) {
      const msg = data.detail.trim();
      return new ApiError(msg, {
        code: classifyErrorCode(response.status, msg),
        status: response.status,
      });
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const first = data.detail[0];
      const firstMsg = first?.msg;
      if (typeof firstMsg === 'string' && firstMsg.trim()) {
        const cleaned = firstMsg.replace(/^Value error,\s*/i, '').trim();
        return new ApiError(cleaned, {
          code: classifyErrorCode(response.status, cleaned, first),
          status: response.status,
        });
      }
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return new ApiError(fallbackMessage, {
    code: classifyErrorCode(response.status, fallbackMessage),
    status: response.status,
  });
}

// requestJson: Executa uma requisição fetch e converte respostas válidas em JSON ou respostas inválidas em ApiError.
async function requestJson(path, options, fallbackMessage) {
  const response = await fetch(`${API_BASE}${path}`, options);
  if (!response.ok) {
    throw await parseError(response, fallbackMessage);
  }
  return response.json();
}

// adminRequest: Monta uma requisição administrativa autenticada por X-Admin-Key e envia o payload opcional.
function adminRequest(path, adminKey, { method = 'GET', payload } = {}, fallbackMessage) {
  const headers = { 'X-Admin-Key': adminKey };
  const init = { method, headers };
  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(payload);
  }
  return requestJson(path, init, fallbackMessage);
}

// fetchFeatureFlags: Consulta os feature flags; retorna os flags padrão mais os valores recebidos e a origem.
export async function fetchFeatureFlags() {
  try {
    const response = await fetch(`${API_BASE}/api/flags`);
    if (!response.ok) {
      return { flags: { ...DEFAULT_FEATURE_FLAGS }, source: 'fallback' };
    }
    const data = await response.json();
    const rawFlags = data?.flags && typeof data.flags === 'object' ? data.flags : data;
    return {
      flags: {
        ...DEFAULT_FEATURE_FLAGS,
        ...(rawFlags && typeof rawFlags === 'object' ? rawFlags : {}),
      },
      source: data?.source || 'vercel-flags',
    };
  } catch {
    return { flags: { ...DEFAULT_FEATURE_FLAGS }, source: 'fallback' };
  }
}

// createPixDonation: Recebe dados da doação; cria a cobrança Pix e retorna a resposta da API.
export function createPixDonation(payload) {
  return requestJson(
    '/api/v1/donations/pix',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': generateIdempotencyKey(),
      },
      body: JSON.stringify(payload),
    },
    'Não foi possível gerar o Pix agora.'
  );
}

// fetchDonationStatus: Recebe o ID da doação; consulta e retorna seu status atual.
export function fetchDonationStatus(donationId) {
  return requestJson(
    `/api/v1/donations/${donationId}/status`,
    undefined,
    'Erro ao consultar status da doação.'
  );
}

// submitContactMessage: Recebe os dados validados do formulário; envia a mensagem e retorna a resposta.
export function submitContactMessage(payload) {
  return requestJson(
    '/api/v1/contact',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Não foi possível enviar sua mensagem.'
  );
}

// fetchOrgInfo: Busca as informações públicas da ONG; retorna o objeto recebido da API.
export function fetchOrgInfo() {
  return requestJson('/api/v1/org/info', undefined, 'Erro ao carregar informações da ONG.');
}

// fetchTransparencySummary: Busca o resumo público de transparência; retorna os dados financeiros divulgados.
export function fetchTransparencySummary() {
  return requestJson(
    '/api/v1/transparency/summary',
    undefined,
    'Erro ao carregar resumo de transparência.'
  );
}

// fetchPublicProjects: Busca os projetos públicos; retorna a lista recebida da API.
export function fetchPublicProjects() {
  return requestJson('/api/v1/projects', undefined, 'Erro ao carregar projetos.');
}

// fetchPublicPublications: Busca as publicações públicas; retorna a lista recebida da API.
export function fetchPublicPublications() {
  return requestJson('/api/v1/publications', undefined, 'Erro ao carregar publicações.');
}

// Consulta o status operacional do sistema usando a chave administrativa.
export function fetchAdminSystemStatus(adminKey) {
  return adminRequest(
    '/api/v1/admin/system-status',
    adminKey,
    {},
    'Falha ao carregar status do sistema.'
  );
}

// Lista mensagens de contato disponíveis no painel administrativo.
export function fetchAdminMessages(adminKey) {
  return adminRequest('/api/v1/admin/messages', adminKey, {}, 'Falha ao carregar mensagens.');
}

// Lista doações para revisão e acompanhamento no painel administrativo.
export function fetchAdminDonations(adminKey) {
  return adminRequest('/api/v1/admin/donations', adminKey, {}, 'Falha ao carregar doações.');
}

// Confirma manualmente uma doação Pix estática e retorna o registro atualizado.
export function confirmStaticPixDonation(donationId, adminKey) {
  return adminRequest(
    `/api/v1/admin/donations/${donationId}/confirm`,
    adminKey,
    { method: 'PATCH' },
    'Não foi possível confirmar a doação.'
  );
}

// Rejeita manualmente uma doação Pix estática e retorna o registro atualizado.
export function rejectStaticPixDonation(donationId, adminKey) {
  return adminRequest(
    `/api/v1/admin/donations/${donationId}/reject`,
    adminKey,
    { method: 'PATCH' },
    'Não foi possível rejeitar a doação.'
  );
}

// Consulta/sincroniza no Asaas o estado do pagamento vinculado à doação informada.
export function syncAsaasDonation(donationId, adminKey) {
  return adminRequest(
    `/api/v1/admin/donations/${donationId}/sync`,
    adminKey,
    { method: 'POST' },
    'Não foi possível sincronizar a doação no Asaas.'
  );
}

// Lista todos os projetos disponíveis para gestão administrativa.
export function fetchAdminProjects(adminKey) {
  return adminRequest('/api/v1/admin/projects', adminKey, {}, 'Falha ao carregar projetos.');
}

// Envia os dados do novo projeto autenticando a solicitação com a chave administrativa.
export function createAdminProject(payload, adminKey) {
  return adminRequest(
    '/api/v1/admin/projects',
    adminKey,
    { method: 'POST', payload },
    'Não foi possível criar o projeto.'
  );
}

// Atualiza parcialmente o projeto identificado e retorna o registro atualizado.
export function updateAdminProject(id, payload, adminKey) {
  return adminRequest(
    `/api/v1/admin/projects/${id}`,
    adminKey,
    { method: 'PATCH', payload },
    'Não foi possível atualizar o projeto.'
  );
}

// Solicita a remoção do projeto identificado no painel administrativo.
export function deleteAdminProject(id, adminKey) {
  return adminRequest(
    `/api/v1/admin/projects/${id}`,
    adminKey,
    { method: 'DELETE' },
    'Não foi possível remover o projeto.'
  );
}

// Lista todas as publicações, inclusive as ainda não publicadas, para gestão administrativa.
export function fetchAdminPublications(adminKey) {
  return adminRequest(
    '/api/v1/admin/publications',
    adminKey,
    {},
    'Falha ao carregar publicações.'
  );
}

// Envia os dados de uma nova publicação usando autenticação administrativa.
export function createAdminPublication(payload, adminKey) {
  return adminRequest(
    '/api/v1/admin/publications',
    adminKey,
    { method: 'POST', payload },
    'Não foi possível criar a publicação.'
  );
}

// Atualiza parcialmente a publicação identificada, inclusive seu estado de publicação.
export function updateAdminPublication(id, payload, adminKey) {
  return adminRequest(
    `/api/v1/admin/publications/${id}`,
    adminKey,
    { method: 'PATCH', payload },
    'Não foi possível atualizar a publicação.'
  );
}

// Solicita a remoção da publicação identificada no painel administrativo.
export function deleteAdminPublication(id, adminKey) {
  return adminRequest(
    `/api/v1/admin/publications/${id}`,
    adminKey,
    { method: 'DELETE' },
    'Não foi possível remover a publicação.'
  );
}
