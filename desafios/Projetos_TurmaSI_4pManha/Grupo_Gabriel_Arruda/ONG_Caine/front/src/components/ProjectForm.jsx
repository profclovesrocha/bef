// Responsabilidade da pasta: define componentes React reutilizáveis da interface.
// Responsabilidade: coleta e valida dados de projeto para criação/edição administrativa.

import { useState } from 'react';

const EMPTY_FORM = {
  title: '',
  tag: '',
  description: '',
  status: 'active',
  display_order: 1,
};

// buildInitialState: Recebe o registro opcional; cria o estado inicial do formulário administrativo.
function buildInitialState(initialProject) {
  if (!initialProject) return EMPTY_FORM;
  return {
    title: initialProject.title || '',
    tag: initialProject.tag || '',
    description: initialProject.description || '',
    status: initialProject.status || 'active',
    display_order: Number(initialProject.display_order ?? 1),
  };
}

/**
 * Accessible form for creating or editing an NGO project.
 * Pass key={initialProject?.id || 'new'} when switching between projects.
 */
// ProjectForm: Gerencia criação/edição de projetos e envia os dados ao painel administrativo.
export default function ProjectForm({
  initialProject,
  onSave,
  onCancel,
  copy,
  busy = false,
  idPrefix = 'proj',
}) {
  const [form, setForm] = useState(() => buildInitialState(initialProject));
  const [formError, setFormError] = useState('');

// handleSubmit: Recebe o envio do formulário, valida CPF/valor e cria a cobrança Pix.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.tag.trim() || !form.description.trim()) {
      setFormError(copy.errRequired);
      return;
    }
    const orderNum = Number.parseInt(String(form.display_order), 10);
    const ok = await onSave({
      title: form.title.trim(),
      tag: form.tag.trim(),
      description: form.description.trim(),
      status: form.status === 'archived' ? 'archived' : 'active',
      display_order: Number.isFinite(orderNum) && orderNum >= 0 ? orderNum : 0,
    });
    if (ok && !initialProject) {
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

        <label htmlFor={`${idPrefix}-tag`}>
          {copy.fieldTag}
          <input
            id={`${idPrefix}-tag`}
            type="text"
            value={form.tag}
            onChange={(e) => setForm((prev) => ({ ...prev, tag: e.target.value }))}
            required
          />
        </label>

        <label htmlFor={`${idPrefix}-status`}>
          {copy.fieldStatus}
          <select
            id={`${idPrefix}-status`}
            value={form.status}
            onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
          >
            <option value="active">{copy.statusActive}</option>
            <option value="archived">{copy.statusArchived}</option>
          </select>
        </label>

        <label htmlFor={`${idPrefix}-order`}>
          {copy.fieldOrder}
          <input
            id={`${idPrefix}-order`}
            type="number"
            min="0"
            value={form.display_order}
            onChange={(e) => setForm((prev) => ({ ...prev, display_order: e.target.value }))}
          />
        </label>
      </div>

      <label htmlFor={`${idPrefix}-desc`}>
        {copy.fieldDesc}
        <textarea
          id={`${idPrefix}-desc`}
          rows={3}
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          required
        />
      </label>

      {formError && (
        <p className="pg-alert" role="alert">
          {formError}
        </p>
      )}

      <div className="pg-inline-actions">
        <button type="submit" className="btn btn--navy" disabled={busy}>
          {initialProject ? copy.saveBtn : copy.addBtn}
        </button>
        {initialProject && onCancel && (
          <button type="button" className="btn btn--blue" onClick={onCancel}>
            {copy.cancelBtn}
          </button>
        )}
      </div>
    </form>
  );
}
