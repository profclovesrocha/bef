// Responsabilidade da pasta: define as telas acessadas pelas rotas da aplicação.
// Responsabilidade: apresenta os totais de doações confirmadas consultados no endpoint público.

import { useEffect, useState } from 'react';
import { ROUTES } from '../config/siteConfig';
import { usePreferences } from '../hooks/usePreferences';
import { fetchTransparencySummary } from '../services/api';
import '../styles/pages.css';

// Converte centavos em valor monetário brasileiro para exibição no painel de transparência.
function formatBrl(cents) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format((cents || 0) / 100);
}

// Busca o resumo financeiro e mostra valores, quantidade de doações ou erro de carregamento.
export default function Transparencia() {
  const { t } = usePreferences();
  const copy = t.transparencia;
  const [summary, setSummary] = useState(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTransparencySummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setHasError(true);
      });
    return () => {
      active = false;
    };
  }, []);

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
          {hasError && (
            <p className="pg-alert" role="alert">
              {copy.loadError}
            </p>
          )}

          <div className="pg-grid" aria-live="polite">
            <article className="pg-card">
              <h2>{copy.totalRaisedTitle}</h2>
              <p className="pg-metric">
                {summary ? formatBrl(summary.total_confirmed_cents) : copy.loading}
              </p>
              <p>{copy.totalRaisedDesc}</p>
            </article>

            <article className="pg-card">
              <h2>{copy.confirmedTitle}</h2>
              <p className="pg-metric">
                {summary ? String(summary.total_confirmed_donations) : '—'}
              </p>
              <p>{copy.confirmedDesc}</p>
            </article>
          </div>

          <div className="pg-actions">
            <a className="btn btn--navy" href={`#${ROUTES.comoAjudar}`}>
              {copy.btnDonate}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
