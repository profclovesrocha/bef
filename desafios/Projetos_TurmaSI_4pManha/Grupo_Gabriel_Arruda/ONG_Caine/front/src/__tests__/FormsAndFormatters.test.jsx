// Responsabilidade da pasta: contém testes de componentes, acessibilidade e integração do front-end.
// Responsabilidade deste arquivo: cobre formatação, validação de CPF, URLs e formulários administrativos.

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProjectForm from '../components/ProjectForm';
import PublicationForm from '../components/PublicationForm';
import {
  copyTextToClipboard,
  extractCpfDigits,
  formatCpfInput,
  formatPublicationDate,
  isSafeHttpsUrl,
  isValidCpfDigits,
} from '../utils/formatters';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Verifica utilitários puros usados pelas telas e pelas interações administrativas.
describe('formatting and CPF utilities', () => {
  it('formats every CPF digit-length branch and extracts only digits', () => {
    expect(formatCpfInput()).toBe('');
    expect(formatCpfInput('abc12')).toBe('12');
    expect(formatCpfInput('123456')).toBe('123.456');
    expect(formatCpfInput('123456789')).toBe('123.456.789');
    expect(formatCpfInput('12345678901')).toBe('123.456.789-01');
    expect(formatCpfInput('123456789011234')).toBe('123.456.789-01');
    expect(extractCpfDigits('529.982.247-25')).toBe('52998224725');
    expect(extractCpfDigits()).toBe('');
  });

  it('rejects malformed, repeated, and invalid CPF values and accepts a valid CPF', () => {
    expect(isValidCpfDigits('123')).toBe(false);
    expect(isValidCpfDigits('11111111111')).toBe(false);
    expect(isValidCpfDigits('52998224724')).toBe(false);
    expect(isValidCpfDigits('52998224725')).toBe(true);
  });

  it('copies through the Clipboard API and falls back safely', async () => {
    expect(await copyTextToClipboard('')).toBe(false);

    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copyTextToClipboard('pix-code')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('pix-code');

    writeText.mockRejectedValueOnce(new Error('blocked'));
    document.execCommand = vi.fn(() => true);
    expect(await copyTextToClipboard('fallback-code')).toBe(true);
    expect(document.execCommand).toHaveBeenCalledWith('copy');

    document.execCommand = vi.fn(() => false);
    writeText.mockRejectedValueOnce(new Error('blocked'));
    expect(await copyTextToClipboard('failed-fallback')).toBe(false);
  });

  it('accepts only usable HTTPS URLs and formats or rejects publication dates', () => {
    expect(isSafeHttpsUrl()).toBe(false);
    expect(isSafeHttpsUrl(123)).toBe(false);
    expect(isSafeHttpsUrl('http://example.org/image.png')).toBe(false);
    expect(isSafeHttpsUrl('not-a-url')).toBe(false);
    expect(isSafeHttpsUrl('https://example.org/image.png')).toBe(true);

    expect(formatPublicationDate()).toBe('');
    expect(formatPublicationDate('invalid')).toBe('');
    expect(formatPublicationDate('2026-12-02T12:00:00Z')).not.toBe('');
    expect(formatPublicationDate('2026-12-02T12:00:00Z', '!!')).toBe('2026-12-02');
  });
});

const projectCopy = {
  fieldTitle: 'Titulo',
  fieldTag: 'Rotulo',
  fieldStatus: 'Status',
  statusActive: 'Ativo',
  statusArchived: 'Arquivado',
  fieldOrder: 'Ordem',
  fieldDesc: 'Descricao',
  errRequired: 'Preencha todos os campos.',
  saveBtn: 'Salvar projeto',
  addBtn: 'Adicionar projeto',
  cancelBtn: 'Cancelar',
};

const publicationCopy = {
  fieldTitle: 'Titulo',
  fieldCategory: 'Categoria',
  fieldSummary: 'Resumo',
  fieldContent: 'Conteudo',
  fieldImage: 'Imagem',
  fieldPublished: 'Publicado',
  errRequired: 'Preencha todos os campos.',
  errImageUrl: 'Informe uma URL HTTPS valida.',
  saveBtn: 'Salvar publicacao',
  addBtn: 'Adicionar publicacao',
  cancelBtn: 'Cancelar',
};

describe('admin forms', () => {
  it('validates required project fields and submits normalized project payload', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(true);
    render(<ProjectForm onSave={onSave} onCancel={vi.fn()} copy={projectCopy} />);

    await user.click(screen.getByRole('button', { name: 'Adicionar projeto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Preencha todos os campos.');

    await user.type(screen.getByLabelText('Titulo'), 'Projeto Teste');
    await user.type(screen.getByLabelText('Rotulo'), 'Inclusao');
    await user.selectOptions(screen.getByLabelText('Status'), 'archived');
    fireEvent.change(screen.getByLabelText('Ordem'), { target: { value: '' } });
    await user.type(screen.getByLabelText('Descricao'), 'Descricao do projeto.');
    await user.click(screen.getByRole('button', { name: 'Adicionar projeto' }));

    expect(onSave).toHaveBeenCalledWith({
      title: 'Projeto Teste',
      tag: 'Inclusao',
      description: 'Descricao do projeto.',
      status: 'archived',
      display_order: 0,
    });
  });

  it('supports editing project fields and cancellation', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onSave = vi.fn().mockResolvedValue(false);
    render(
      <ProjectForm
        initialProject={{
          id: 'p1',
          title: 'Inicial',
          tag: 'Tag',
          description: 'Descricao',
          status: 'active',
          display_order: 3,
        }}
        onSave={onSave}
        onCancel={onCancel}
        copy={projectCopy}
      />
    );

    await user.clear(screen.getByLabelText('Titulo'));
    await user.type(screen.getByLabelText('Titulo'), 'Atualizado');
    await user.click(screen.getByRole('button', { name: 'Salvar projeto' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Atualizado',
      display_order: 3,
    }));

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('validates publication required fields and HTTPS image URLs', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(true);
    render(<PublicationForm onSave={onSave} onCancel={vi.fn()} copy={publicationCopy} />);

    await user.click(screen.getByRole('button', { name: 'Adicionar publicacao' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Preencha todos os campos.');

    await user.type(screen.getByLabelText('Titulo'), 'Publicacao');
    await user.type(screen.getByLabelText('Categoria'), 'Noticias');
    await user.type(screen.getByLabelText('Resumo'), 'Resumo curto');
    await user.type(screen.getByLabelText('Conteudo'), 'Conteudo completo');
    fireEvent.change(screen.getByLabelText('Imagem'), { target: { value: 'http://unsafe.example' } });
    await user.click(screen.getByRole('button', { name: 'Adicionar publicacao' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('URL HTTPS valida');
  });

  it('submits a valid publication and supports editing/cancellation', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(true);
    const onCancel = vi.fn();
    render(
      <PublicationForm
        initialPublication={{
          id: 'pub1',
          title: 'Inicial',
          category: 'Categoria',
          summary: 'Resumo',
          content: 'Conteudo',
          cover_image_url: 'https://example.org/cover.png',
          is_published: false,
        }}
        onSave={onSave}
        onCancel={onCancel}
        copy={publicationCopy}
      />
    );

    await user.clear(screen.getByLabelText('Titulo'));
    await user.type(screen.getByLabelText('Titulo'), 'Atualizada');
    await user.click(screen.getByLabelText('Publicado'));
    await user.click(screen.getByRole('button', { name: 'Salvar publicacao' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Atualizada',
      is_published: true,
    }));

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
