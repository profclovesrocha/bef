// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Responsabilidade deste arquivo: cobre tradução de erros da API e variantes de respostas remotas.

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createPixDonation,
  fetchFeatureFlags,
  fetchOrgInfo,
  getTranslatedApiError,
  submitContactMessage,
} from '../services/api';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const translations = {
  pix: {
    errMinAmount: 'Valor minimo',
    errMaxAmount: 'Valor maximo',
    errCpf: 'CPF obrigatorio',
    errInvalidCpf: 'CPF invalido',
  },
  contato: {
    errConsent: 'Consentimento',
    errFields: 'Campos invalidos',
  },
  apiErrors: {
    rateLimit: 'Muitas requisicoes',
    unauthorized: 'Nao autorizado',
    unavailable: 'Servico indisponivel',
    generic: 'Erro generico',
  },
};

// Reúne os testes que garantem mensagens amigáveis e respostas seguras em diferentes cenários da API.
describe('API error translation and fallback branches', () => {
  // Confere tradução direta e por inferência para os códigos de negócio conhecidos.
  it('maps explicit and inferred API error codes to translated messages', () => {
    expect(getTranslatedApiError({ code: 'MIN_DONATION_AMOUNT' }, translations)).toBe('Valor minimo');
    expect(getTranslatedApiError({ code: 'MAX_DONATION_AMOUNT' }, translations)).toBe('Valor maximo');
    expect(getTranslatedApiError({ code: 'CPF_REQUIRED' }, translations)).toBe('CPF obrigatorio');
    expect(getTranslatedApiError({ code: 'INVALID_CPF' }, translations)).toBe('CPF invalido');
    expect(getTranslatedApiError({ code: 'LGPD_CONSENT_REQUIRED' }, translations)).toBe('Consentimento');
    expect(getTranslatedApiError({ code: 'INVALID_CONTACT_FIELDS' }, translations)).toBe('Campos invalidos');
    expect(getTranslatedApiError({ code: 'RATE_LIMIT' }, translations)).toBe('Muitas requisicoes');
    expect(getTranslatedApiError({ code: 'UNAUTHORIZED' }, translations)).toBe('Nao autorizado');
    expect(getTranslatedApiError({ code: 'SERVICE_UNAVAILABLE' }, translations)).toBe('Servico indisponivel');

    expect(getTranslatedApiError(new Error('Detalhe amigavel'), translations)).toBe('Detalhe amigavel');
    expect(getTranslatedApiError(new Error('Input should be valid'), translations)).toBe('Erro generico');
  });

  it('infers amount, CPF, LGPD, contact, HTTP and unavailable errors', () => {
    expect(getTranslatedApiError(
      new Error('O valor minimo da doacao'),
      translations
    )).toBe('Valor minimo');
    expect(getTranslatedApiError(
      new Error('O valor maximo permitido'),
      translations
    )).toBe('Valor maximo');
    expect(getTranslatedApiError(
      new Error('CPF obrigatorio'),
      translations
    )).toBe('CPF obrigatorio');
    expect(getTranslatedApiError(
      new Error('Consentimento LGPD necessario'),
      translations
    )).toBe('Consentimento');
    expect(getTranslatedApiError(
      { status: 429, message: 'Muitas requisicoes' },
      translations
    )).toBe('Muitas requisicoes');
  });

  it('returns remote flags, defaults, and fallback flags for response variants', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          flags: { 'publications-page': false, 'asaas-pix-enabled': false },
          source: 'remote',
        }),
      }));
    await expect(fetchFeatureFlags()).resolves.toMatchObject({
      source: 'remote',
      flags: { 'publications-page': false, 'asaas-pix-enabled': false },
    });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({}),
    }));
    await expect(fetchFeatureFlags()).resolves.toMatchObject({
      source: 'fallback',
      flags: { 'asaas-pix-enabled': true },
    });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(fetchFeatureFlags()).resolves.toMatchObject({
      source: 'fallback',
      flags: { 'publications-page': true, 'food-donation-email': true },
    });
  });

  it('parses string, Pydantic-array, and non-JSON API errors', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({ detail: 'CPF invalido' }),
      }));
    await expect(createPixDonation({ amount_cents: 5000 })).rejects.toMatchObject({
      status: 422,
      message: 'CPF invalido',
    });

    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({
          detail: [{ loc: ['body', 'amount_cents'], type: 'less_than', msg: 'Value error, valor minimo' }],
        }),
      }));
    await expect(createPixDonation({ amount_cents: 100 })).rejects.toMatchObject({
      code: 'MIN_DONATION_AMOUNT',
      message: 'valor minimo',
    });

    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => { throw new Error('invalid json'); },
      }));
    await expect(submitContactMessage({})).rejects.toMatchObject({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
    });
  });

  it('returns successful JSON and handles a fallback org response', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ name: 'ONG CAINE', public_email: 'contato@ong.org' }),
      }));
    await expect(fetchOrgInfo()).resolves.toMatchObject({ name: 'ONG CAINE' });

    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ detail: 'Erro ao carregar' }),
      }));
    await expect(fetchOrgInfo()).rejects.toBeInstanceOf(Error);
  });
});
