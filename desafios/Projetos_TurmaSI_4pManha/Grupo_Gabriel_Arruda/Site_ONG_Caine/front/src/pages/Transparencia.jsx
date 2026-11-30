import { useEffect, useState } from 'react';
import { ROUTES } from '../config/siteConfig';
import { fetchTransparencySummary } from '../services/api';
import '../styles/pages.css';

function formatBrl(cents) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format((cents || 0) / 100);
}

export default function Transparencia() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchTransparencySummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar os dados de transparência no momento.');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">Prestação de contas</p>
          <h1 className="pg-title">Transparência e Impacto</h1>
          <p className="pg-lead">
            Acompanhe os resultados agregados das doações confirmadas via Pix. Em respeito à
            LGPD, nenhum dado pessoal de doadores é exibido publicamente.
          </p>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          {error && (
            <p className="pg-alert" role="alert">
              {error}
            </p>
          )}

          <div className="pg-grid" aria-live="polite">
            <article className="pg-card">
              <h2>Total arrecadado confirmado</h2>
              <p className="pg-metric">
                {summary ? formatBrl(summary.total_confirmed_cents) : 'Carregando...'}
              </p>
              <p>Somatório de contribuições confirmadas em reais (BRL).</p>
            </article>

            <article className="pg-card">
              <h2>Doações confirmadas</h2>
              <p className="pg-metric">
                {summary ? String(summary.total_confirmed_donations) : '—'}
              </p>
              <p>Quantidade total de repasses validados pelo sistema.</p>
            </article>
          </div>

          <div className="pg-actions">
            <a className="btn btn--navy" href={`#${ROUTES.comoAjudar}`}>
              Fazer uma doação Pix
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
