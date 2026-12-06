// Responsabilidade da pasta: define as telas acessadas pelas rotas da aplicação.
// Responsabilidade: lista publicações e permite gestão administrativa do conteúdo.

import { useEffect, useState } from 'react';
import PublicationForm from '../components/PublicationForm';
import { useAdminAuth } from '../context/AdminAuthContext';
import { usePreferences } from '../hooks/usePreferences';
import {
  createAdminPublication,
  deleteAdminPublication,
  fetchAdminPublications,
  fetchPublicPublications,
  updateAdminPublication,
} from '../services/api';
import { formatPublicationDate, isSafeHttpsUrl } from '../utils/formatters';
import '../styles/pages.css';

// Carrega publicações conforme perfil e controla carregamento, edição e erros.
export default function Publicacoes() {
  const { t, language } = usePreferences();
  const { adminKey, isAdmin } = useAdminAuth();
  const copy = t.publicacoes;

  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [editingPublication, setEditingPublication] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const request = isAdmin ? fetchAdminPublications(adminKey) : fetchPublicPublications();
    request
      .then((data) => {
        if (!active) return;
        setPublications(Array.isArray(data?.items) ? data.items : []);
        setLoadError('');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : copy.loadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, adminKey, copy.loadError]);

// Cria uma publicação ou salva as alterações da publicação selecionada e atualiza a lista.
  const handleSave = async (payload) => {
    setBusy(true);
    setActionError('');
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
      setActionError(err instanceof Error ? err.message : copy.errAction);
      return false;
    } finally {
      setBusy(false);
    }
  };

// Inverte o estado publicado da publicação na API e substitui o item atualizado na lista.
  const handleTogglePublish = async (publication) => {
    setBusy(true);
    setActionError('');
    try {
      const updated = await updateAdminPublication(
        publication.id,
        { is_published: !publication.is_published },
        adminKey
      );
      setPublications((prev) =>
        prev.map((item) => (item.id === publication.id ? updated : item))
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : copy.errAction);
    } finally {
      setBusy(false);
    }
  };

// Exclui a publicação informada e encerra sua edição caso ela estivesse selecionada.
  const handleDelete = async (publicationId) => {
    setBusy(true);
    setActionError('');
    try {
      await deleteAdminPublication(publicationId, adminKey);
      setPublications((prev) => prev.filter((item) => item.id !== publicationId));
      if (editingPublication?.id === publicationId) {
        setEditingPublication(null);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : copy.errAction);
    } finally {
      setBusy(false);
    }
  };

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
          {loadError && (
            <p className="pg-alert" role="alert">
              {loadError}
            </p>
          )}

          {loading ? (
            <p className="pg-empty">{copy.loading}</p>
          ) : publications.length === 0 ? (
            <p className="pg-empty">{copy.empty}</p>
          ) : (
            <div className="pg-grid">
              {publications.map((pub) => {
                const formattedDate = formatPublicationDate(
                  pub.published_at || pub.created_at,
                  language
                );
                const hasSafeImage = isSafeHttpsUrl(pub.cover_image_url);
                return (
                  <article key={pub.id} className="pg-card">
                    <div className="pg-card__meta">
                      <p className="eyebrow">{pub.category}</p>
                      {formattedDate && (
                        <time className="pg-date" dateTime={pub.published_at || pub.created_at}>
                          {formattedDate}
                        </time>
                      )}
                      {isAdmin && (
                        <span
                          className={`pg-badge${
                            pub.is_published ? ' pg-badge--ok' : ' pg-badge--muted'
                          }`}
                        >
                          {pub.is_published ? copy.publishedBadge : copy.draftBadge}
                        </span>
                      )}
                    </div>

                    {hasSafeImage && (
                      <img
                        className="pg-pub-img"
                        src={pub.cover_image_url}
                        alt={pub.title}
                        loading="lazy"
                      />
                    )}

                    <h2>{pub.title}</h2>
                    <p className="pg-pub-summary">{pub.summary}</p>
                    <p>{pub.content}</p>

                    {isAdmin && (
                      <div className="pg-inline-actions">
                        <button
                          type="button"
                          className="btn btn--navy btn--sm"
                          onClick={() => handleTogglePublish(pub)}
                          disabled={busy}
                        >
                          {pub.is_published ? copy.hideBtn : copy.publishBtn}
                        </button>
                        <button
                          type="button"
                          className="btn btn--blue btn--sm"
                          onClick={() => setEditingPublication(pub)}
                          disabled={busy}
                        >
                          {copy.editBtn}
                        </button>
                        <button
                          type="button"
                          className="btn btn--red btn--sm"
                          onClick={() => handleDelete(pub.id)}
                          disabled={busy}
                        >
                          {copy.deleteBtn}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {isAdmin && (
            <div className="pg-admin-panel">
              <h2>{copy.adminSectionTitle}</h2>
              {actionError && (
                <p className="pg-alert" role="alert">
                  {actionError}
                </p>
              )}
              <PublicationForm
                key={editingPublication?.id || 'new'}
                initialPublication={editingPublication}
                onSave={handleSave}
                onCancel={() => setEditingPublication(null)}
                copy={copy}
                busy={busy}
                idPrefix="pub-inline"
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
