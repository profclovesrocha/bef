// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade: coleta conteúdo editorial e valida HTTPS antes do envio.

import { useState } from 'react';
import { isSafeHttpsUrl } from '../utils/formatters';

const EMPTY_FORM = {
  title: '',
  category: '',
  summary: '',
  content: '',
  cover_image_url: '',
  is_published: true,
};

// buildInitialState: Recebe o registro opcional; cria o estado inicial do formulário administrativo.
function buildInitialState(initialPublication) {
  if (!initialPublication) return EMPTY_FORM;
  return {
    title: initialPublication.title || '',
    category: initialPublication.category || '',
    summary: initialPublication.summary || '',
    content: initialPublication.content || '',
    cover_image_url: initialPublication.cover_image_url || '',
    is_published: Boolean(initialPublication.is_published),
  };
}

/**
 * Accessible form for creating or editing an NGO publication.
 * Pass key={initialPublication?.id || 'new'} when switching between publications.
 */
// PublicationForm: Gerencia criação/edição de publicações e envia os dados ao painel administrativo.
export default function PublicationForm({
  initialPublication,
  onSave,
  onCancel,
  copy,
  busy = false,
  idPrefix = 'pub',
}) {
  const [form, setForm] = useState(() => buildInitialState(initialPublication));
  const [formError, setFormError] = useState('');

// handleSubmit: Recebe o envio do formulário, valida CPF/valor e cria a cobrança Pix.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (
      !form.title.trim() ||
      !form.category.trim() ||
      !form.summary.trim() ||
      !form.content.trim()
    ) {
      setFormError(copy.errRequired);
      return;
    }
    const cleanImage = form.cover_image_url.trim();
    if (cleanImage && !isSafeHttpsUrl(cleanImage)) {
      setFormError(copy.errImageUrl);
      return;
    }

    const ok = await onSave({
      title: form.title.trim(),
      category: form.category.trim(),
      summary: form.summary.trim(),
      content: form.content.trim(),
      cover_image_url: cleanImage,
      is_published: Boolean(form.is_published),
    });
    if (ok && !initialPublication) {
      setForm(EMPTY_FORM);
    }
  };

  return (
    <form className="pg-admin-form pg-admin-form--wide" onSubmit={handleSubmit} noValidate>
      <div className="pg-form-grid">
        <label htmlFor={`${idPrefix}-title`}>
          {copy.fieldTitle}
          <input
            id={`${idPrefix}-title`}
            type="text"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            required
          />
        </label>

        <label htmlFor={`${idPrefix}-category`}>
          {copy.fieldCategory}
          <input
            id={`${idPrefix}-category`}
            type="text"
            value={form.category}
            onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            required
          />
        </label>
      </div>

      <label htmlFor={`${idPrefix}-summary`}>
        {copy.fieldSummary}
        <input
          id={`${idPrefix}-summary`}
          type="text"
          value={form.summary}
          onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
          required
        />
      </label>

      <label htmlFor={`${idPrefix}-content`}>
        {copy.fieldContent}
        <textarea
          id={`${idPrefix}-content`}
          rows={4}
          value={form.content}
          onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
          required
        />
      </label>

      <label htmlFor={`${idPrefix}-image`}>
        {copy.fieldImage}
        <input
          id={`${idPrefix}-image`}
          type="url"
          placeholder="https://..."
          value={form.cover_image_url}
          onChange={(e) => setForm((prev) => ({ ...prev, cover_image_url: e.target.value }))}
        />
      </label>

      <label className="pg-checkbox" htmlFor={`${idPrefix}-published`}>
        <input
          id={`${idPrefix}-published`}
          type="checkbox"
          checked={form.is_published}
          onChange={(e) => setForm((prev) => ({ ...prev, is_published: e.target.checked }))}
        />
        <span>{copy.fieldPublished}</span>
      </label>

      {formError && (
        <p className="pg-alert" role="alert">
          {formError}
        </p>
      )}

      <div className="pg-inline-actions">
        <button type="submit" className="btn btn--navy" disabled={busy}>
          {initialPublication ? copy.saveBtn : copy.addBtn}
        </button>
        {initialPublication && onCancel && (
          <button type="button" className="btn btn--blue" onClick={onCancel}>
            {copy.cancelBtn}
          </button>
        )}
      </div>
    </form>
  );
}
