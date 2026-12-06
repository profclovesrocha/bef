// Responsabilidade da pasta: define as telas acessadas pelas rotas da aplicação.
// Responsabilidade: painel administrativo para doações, mensagens, projetos e publicações.

import { useEffect, useRef, useState } from 'react';
import ProjectForm from '../components/ProjectForm';
import PublicationForm from '../components/PublicationForm';
import { useAdminAuth } from '../context/AdminAuthContext';
import { usePreferences } from '../hooks/usePreferences';
import {
  confirmStaticPixDonation,
  createAdminProject,
  createAdminPublication,
  deleteAdminProject,
  deleteAdminPublication,
  fetchAdminDonations,
  fetchAdminMessages,
  fetchAdminProjects,
  fetchAdminPublications,
  fetchAdminSystemStatus,
  rejectStaticPixDonation,
  syncAsaasDonation,
  updateAdminProject,
  updateAdminPublication,
} from '../services/api';
import '../styles/pages.css';

// Converte um valor em centavos para uma quantia em reais com formatação brasileira.
function formatBrl(cents) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format((cents || 0) / 100);
}

// Carrega o painel em paralelo; mensagens/doações são essenciais e outros blocos são opcionais.
async function fetchAdminSnapshot(key) {
  const [msgResp, donResp] = await Promise.all([
    fetchAdminMessages(key),
    fetchAdminDonations(key),
  ]);
  const [statusRes, projRes, pubRes] = await Promise.allSettled([
    fetchAdminSystemStatus(key),
    fetchAdminProjects(key),
    fetchAdminPublications(key),
  ]);

  return {
    messages: msgResp.items || [],
    donations: donResp.items || [],
    systemStatus: statusRes.status === 'fulfilled' ? statusRes.value : null,
    projects: projRes.status === 'fulfilled' ? projRes.value.items || [] : [],
    publications: pubRes.status === 'fulfilled' ? pubRes.value.items || [] : [],
  };
}

// Controla autenticação e sincroniza listas/formulários com a API administrativa.
export default function Equipe() {
  const { t } = usePreferences();
  const { adminKey, isAdmin, setSessionAdminKey, clearAdminSession } = useAdminAuth();
  const copy = t.equipe;
  const projCopy = t.projetos;
  const pubCopy = t.publicacoes;

  const [keyInput, setKeyInput] = useState(adminKey || '');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('donations');
  const [systemStatus, setSystemStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [donations, setDonations] = useState([]);
  const [projects, setProjects] = useState([]);
  const [publications, setPublications] = useState([]);
  const [editingProject, setEditingProject] = useState(null);
  const [editingPublication, setEditingPublication] = useState(null);
  const tabRefs = useRef([]);

  const tabs = [
    { id: 'donations', label: copy.tabDonations },
    { id: 'messages', label: copy.tabMessages },
    { id: 'projects', label: copy.tabProjects },
    { id: 'publications', label: copy.tabPublications },
  ];

// Distribui o retrato carregado do painel pelos estados locais de mensagens, doações e conteúdo.
  const applySnapshot = (snapshot) => {
    setMessages(snapshot.messages);
    setDonations(snapshot.donations);
    setSystemStatus(snapshot.systemStatus);
    setProjects(snapshot.projects);
    setPublications(snapshot.publications);
  };

  useEffect(() => {
    if (!isAdmin || !adminKey) return undefined;
    let active = true;
    fetchAdminSnapshot(adminKey)
      .then((snapshot) => {
        if (!active) return;
        applySnapshot(snapshot);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        clearAdminSession();
        setError(err instanceof Error ? err.message : copy.errAuth);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, adminKey, clearAdminSession, copy.errAuth]);

// Busca dados administrativos, inicia a sessão ou apresenta erro de autenticação.
  const loadData = async (key) => {
    setLoading(true);
    setError('');
    try {
      const snapshot = await fetchAdminSnapshot(key);
      applySnapshot(snapshot);
      setSessionAdminKey(key);
    } catch (err) {
      clearAdminSession();
      setError(err instanceof Error ? err.message : copy.errAuth);
    } finally {
      setLoading(false);
    }
  };

// Valida a chave digitada e inicia o carregamento autenticado do painel.
  const handleLogin = async (event) => {
    event.preventDefault();
    if (!keyInput.trim()) {
      setError(copy.errMissingKey);
      return;
    }
    await loadData(keyInput.trim());
  };

// Encerra a sessão administrativa e limpa os dados e formulários carregados no painel.
  const handleLogout = () => {
    clearAdminSession();
    setKeyInput('');
    setMessages([]);
    setDonations([]);
    setProjects([]);
    setPublications([]);
    setSystemStatus(null);
    setEditingProject(null);
    setEditingPublication(null);
    setError('');
  };

// Executa uma ação administrativa sobre a doação e atualiza seu status local ou informa a falha.
  const handleDonationAction = async (donationId, actionFn, fallbackErr) => {
    setError('');
    setBusy(true);
    try {
      const updated = await actionFn(donationId, adminKey);
      setDonations((prev) =>
        prev.map((item) =>
          item.id === donationId ? { ...item, status: updated.status } : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : fallbackErr);
    } finally {
      setBusy(false);
    }
  };

// Cria ou atualiza um projeto e substitui a lista local pela versão retornada pela API.
  const handleSaveProject = async (payload) => {
    setBusy(true);
    setError('');
    try {
      if (editingProject) {
        const updated = await updateAdminProject(editingProject.id, payload, adminKey);
        setProjects((prev) =>
          prev.map((item) => (item.id === editingProject.id ? updated : item))
        );
        setEditingProject(null);
      } else {
        const created = await createAdminProject(payload, adminKey);
        setProjects((prev) => [...prev, created]);
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : projCopy.errAction);
      return false;
    } finally {
      setBusy(false);
    }
  };

// Alterna o projeto entre ativo e arquivado e atualiza o item correspondente na lista.
  const handleToggleProjectStatus = async (project) => {
    setBusy(true);
    setError('');
    try {
      const nextStatus = project.status === 'active' ? 'archived' : 'active';
      const updated = await updateAdminProject(project.id, { status: nextStatus }, adminKey);
      setProjects((prev) => prev.map((item) => (item.id === project.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : projCopy.errAction);
    } finally {
      setBusy(false);
    }
  };

// Exclui o projeto e remove da interface também a seleção de edição correspondente.
  const handleDeleteProject = async (projectId) => {
    setBusy(true);
    setError('');
    try {
      await deleteAdminProject(projectId, adminKey);
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      if (editingProject?.id === projectId) setEditingProject(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : projCopy.errAction);
    } finally {
      setBusy(false);
    }
  };

// Cria ou atualiza uma publicação e reflete a resposta da API na lista administrativa.
  const handleSavePublication = async (payload) => {
    setBusy(true);
    setError('');
    try {
      if (editingPublication) {
        const updated = await updateAdminPublication(editingPublication.id, payload, adminKey);
        setPublications((prev) =>
          prev.map((item) => (item.id === editingPublication.id ? updated : item))
        );
        setEditingPublication(null);
      } else {
        const created = await createAdminPublication(payload, adminKey);
        setPublications((prev) => [created, ...prev]);
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : pubCopy.errAction);
      return false;
    } finally {
      setBusy(false);
    }
  };

// Alterna a visibilidade pública da publicação e substitui o item atualizado na lista.
  const handleTogglePublication = async (pub) => {
    setBusy(true);
    setError('');
    try {
      const updated = await updateAdminPublication(
        pub.id,
        { is_published: !pub.is_published },
        adminKey
      );
      setPublications((prev) => prev.map((item) => (item.id === pub.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : pubCopy.errAction);
    } finally {
      setBusy(false);
    }
  };

// Exclui a publicação e limpa o formulário de edição se ele estiver aberto para esse item.
  const handleDeletePublication = async (publicationId) => {
    setBusy(true);
    setError('');
    try {
      await deleteAdminPublication(publicationId, adminKey);
      setPublications((prev) => prev.filter((item) => item.id !== publicationId));
      if (editingPublication?.id === publicationId) setEditingPublication(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : pubCopy.errAction);
    } finally {
      setBusy(false);
    }
  };

// Navega entre abas por setas/Home/End e move o foco para a aba selecionada.
  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const isEphemeralDb = systemStatus?.database_mode === 'ephemeral';

  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 className="pg-title">{copy.title}</h1>
          <p className="pg-lead">{copy.lead}</p>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          {!isAdmin ? (
            <form className="pg-admin-form" onSubmit={handleLogin} noValidate>
              <label htmlFor="admin-key-input">
                {copy.keyLabel}
                <input
                  id="admin-key-input"
                  type="password"
                  autoComplete="off"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  required
                />
              </label>

              {error && (
                <p className="pg-alert" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn--navy" disabled={loading}>
                {loading ? copy.validating : copy.loginBtn}
              </button>
            </form>
          ) : (
            <div>
              <div className="pg-actions">
                <button
                  type="button"
                  className="btn btn--navy"
                  onClick={() => loadData(adminKey)}
                  disabled={loading}
                >
                  {copy.refreshBtn}
                </button>
                <button type="button" className="btn btn--red" onClick={handleLogout}>
                  {copy.logoutBtn}
                </button>
              </div>

              {systemStatus && (
                <div
                  className={`pg-status-banner ${
                    isEphemeralDb ? 'pg-status-banner--warn' : 'pg-status-banner--ok'
                  }`}
                  role="status"
                >
                  <p>
                    <strong>{copy.statusBannerTitle}</strong>{' '}
                    {isEphemeralDb ? copy.dbEphemeral : copy.dbPersistent}
                  </p>
                  <div className="pg-status-meta">
                    <span className="pg-badge pg-badge--muted">
                      {systemStatus.payment_provider || 'asaas'}
                    </span>
                    <span
                      className={`pg-badge ${
                        systemStatus.email_configured ? 'pg-badge--ok' : 'pg-badge--warn'
                      }`}
                    >
                      {systemStatus.email_configured
                        ? copy.emailConfigured
                        : copy.emailNotConfigured}
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <p className="pg-alert" role="alert">
                  {error}
                </p>
              )}

              <div className="pg-tabs" role="tablist" aria-label={copy.tabsAria}>
                {tabs.map((tab, idx) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`tab-${tab.id}`}
                      type="button"
                      role="tab"
                      className="pg-tab"
                      aria-selected={selected}
                      aria-controls={`panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                id="panel-donations"
                role="tabpanel"
                aria-labelledby="tab-donations"
                className="pg-tabpanel"
                tabIndex={0}
                hidden={activeTab !== 'donations'}
              >
                <h2 className="ct-channels__title">{copy.donationsTitle}</h2>
                <div className="pg-table-wrap">
                  <table className="pg-table">
                    <thead>
                      <tr>
                        <th>{copy.colAmount}</th>
                        <th>{copy.colProvider}</th>
                        <th>{copy.colStatus}</th>
                        <th>{copy.colDonor}</th>
                        <th>{copy.colDocument}</th>
                        <th>{copy.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {donations.length === 0 ? (
                        <tr>
                          <td colSpan={6}>{copy.emptyDonations}</td>
                        </tr>
                      ) : (
                        donations.map((don) => (
                          <tr key={don.id}>
                            <td>{formatBrl(don.amount_cents)}</td>
                            <td>{don.provider_label || don.provider}</td>
                            <td>{don.status}</td>
                            <td>{don.donor_name || copy.anonymous}</td>
                            <td>{don.donor_doc_masked || '—'}</td>
                            <td>
                              {don.provider === 'static_pix' && don.status === 'pending' ? (
                                <div className="pg-inline-actions">
                                  <button
                                    type="button"
                                    className="btn btn--blue btn--sm"
                                    disabled={busy}
                                    onClick={() =>
                                      handleDonationAction(
                                        don.id,
                                        confirmStaticPixDonation,
                                        copy.errConfirm
                                      )
                                    }
                                  >
                                    {copy.confirmPixBtn}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--red btn--sm"
                                    disabled={busy}
                                    onClick={() =>
                                      handleDonationAction(
                                        don.id,
                                        rejectStaticPixDonation,
                                        copy.errReject
                                      )
                                    }
                                  >
                                    {copy.rejectPixBtn}
                                  </button>
                                </div>
                              ) : don.provider === 'asaas' && don.status === 'pending' ? (
                                <button
                                  type="button"
                                  className="btn btn--navy btn--sm"
                                  disabled={busy}
                                  onClick={() =>
                                    handleDonationAction(don.id, syncAsaasDonation, copy.errSync)
                                  }
                                >
                                  {copy.syncAsaasBtn}
                                </button>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div
                id="panel-messages"
                role="tabpanel"
                aria-labelledby="tab-messages"
                className="pg-tabpanel"
                tabIndex={0}
                hidden={activeTab !== 'messages'}
              >
                <h2 className="ct-channels__title">{copy.messagesTitle}</h2>
                <div className="pg-table-wrap">
                  <table className="pg-table">
                    <thead>
                      <tr>
                        <th>{copy.colCategory}</th>
                        <th>{copy.colName}</th>
                        <th>{copy.colContact}</th>
                        <th>{copy.colMessage}</th>
                        <th>{copy.colEmailNotified}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {messages.length === 0 ? (
                        <tr>
                          <td colSpan={5}>{copy.emptyMessages}</td>
                        </tr>
                      ) : (
                        messages.map((msg) => (
                          <tr key={msg.id}>
                            <td>{msg.category}</td>
                            <td>{msg.sender_name}</td>
                            <td>{msg.sender_contact_masked}</td>
                            <td>{msg.message}</td>
                            <td>
                              {msg.email_notified ? (
                                <span className="pg-badge pg-badge--ok">{copy.emailSent}</span>
                              ) : (
                                <span className="pg-badge pg-badge--muted">
                                  {copy.emailNotSent}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div
                id="panel-projects"
                role="tabpanel"
                aria-labelledby="tab-projects"
                className="pg-tabpanel"
                tabIndex={0}
                hidden={activeTab !== 'projects'}
              >
                <h2 className="ct-channels__title">{copy.projectsTitle}</h2>
                <div className="pg-admin-panel">
                  <ProjectForm
                    key={editingProject?.id || 'new'}
                    initialProject={editingProject}
                    onSave={handleSaveProject}
                    onCancel={() => setEditingProject(null)}
                    copy={projCopy}
                    busy={busy}
                    idPrefix="equipe-proj"
                  />
                </div>
                <div className="pg-table-wrap">
                  <table className="pg-table">
                    <thead>
                      <tr>
                        <th>{projCopy.fieldTitle}</th>
                        <th>{projCopy.fieldTag}</th>
                        <th>{copy.colOrder}</th>
                        <th>{projCopy.fieldStatus}</th>
                        <th>{copy.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projects.length === 0 ? (
                        <tr>
                          <td colSpan={5}>{copy.emptyProjects}</td>
                        </tr>
                      ) : (
                        projects.map((proj) => (
                          <tr key={proj.id}>
                            <td>{proj.title}</td>
                            <td>{proj.tag}</td>
                            <td>{proj.display_order}</td>
                            <td>
                              {proj.status === 'archived'
                                ? projCopy.statusArchived
                                : projCopy.statusActive}
                            </td>
                            <td>
                              <div className="pg-inline-actions">
                                <button
                                  type="button"
                                  className="btn btn--navy btn--sm"
                                  disabled={busy}
                                  onClick={() => handleToggleProjectStatus(proj)}
                                >
                                  {proj.status === 'active'
                                    ? copy.archiveBtn
                                    : copy.activateBtn}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--blue btn--sm"
                                  disabled={busy}
                                  onClick={() => setEditingProject(proj)}
                                >
                                  {projCopy.editBtn}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--red btn--sm"
                                  disabled={busy}
                                  onClick={() => handleDeleteProject(proj.id)}
                                >
                                  {projCopy.deleteBtn}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div
                id="panel-publications"
                role="tabpanel"
                aria-labelledby="tab-publications"
                className="pg-tabpanel"
                tabIndex={0}
                hidden={activeTab !== 'publications'}
              >
                <h2 className="ct-channels__title">{copy.publicationsTitle}</h2>
                <div className="pg-admin-panel">
                  <PublicationForm
                    key={editingPublication?.id || 'new'}
                    initialPublication={editingPublication}
                    onSave={handleSavePublication}
                    onCancel={() => setEditingPublication(null)}
                    copy={pubCopy}
                    busy={busy}
                    idPrefix="equipe-pub"
                  />
                </div>
                <div className="pg-table-wrap">
                  <table className="pg-table">
                    <thead>
                      <tr>
                        <th>{pubCopy.fieldTitle}</th>
                        <th>{pubCopy.fieldCategory}</th>
                        <th>{copy.colStatus}</th>
                        <th>{copy.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {publications.length === 0 ? (
                        <tr>
                          <td colSpan={4}>{copy.emptyPublications}</td>
                        </tr>
                      ) : (
                        publications.map((pub) => (
                          <tr key={pub.id}>
                            <td>{pub.title}</td>
                            <td>{pub.category}</td>
                            <td>
                              {pub.is_published ? pubCopy.publishedBadge : pubCopy.draftBadge}
                            </td>
                            <td>
                              <div className="pg-inline-actions">
                                <button
                                  type="button"
                                  className="btn btn--navy btn--sm"
                                  disabled={busy}
                                  onClick={() => handleTogglePublication(pub)}
                                >
                                  {pub.is_published ? pubCopy.hideBtn : pubCopy.publishBtn}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--blue btn--sm"
                                  disabled={busy}
                                  onClick={() => setEditingPublication(pub)}
                                >
                                  {pubCopy.editBtn}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--red btn--sm"
                                  disabled={busy}
                                  onClick={() => handleDeletePublication(pub.id)}
                                >
                                  {pubCopy.deleteBtn}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
