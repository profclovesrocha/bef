import { useState } from 'react';
import {
  confirmStaticPixDonation,
  fetchAdminDonations,
  fetchAdminMessages,
} from '../services/api';
import '../styles/pages.css';

function formatBrl(cents) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format((cents || 0) / 100);
}

export default function Equipe() {
  const [adminKey, setAdminKey] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [donations, setDonations] = useState([]);

  const loadData = async (key) => {
    setLoading(true);
    setError('');
    try {
      const [msgResp, donResp] = await Promise.all([
        fetchAdminMessages(key),
        fetchAdminDonations(key),
      ]);
      setMessages(msgResp.items || []);
      setDonations(donResp.items || []);
      setAuthenticated(true);
    } catch (err) {
      setAuthenticated(false);
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!adminKey.trim()) {
      setError('Informe a chave de acesso da equipe.');
      return;
    }
    await loadData(adminKey.trim());
  };

  const handleConfirmPix = async (donationId) => {
    setError('');
    try {
      const updated = await confirmStaticPixDonation(donationId, adminKey.trim());
      setDonations((prev) =>
        prev.map((item) =>
          item.id === donationId ? { ...item, status: updated.status } : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao confirmar doação.');
    }
  };

  const handleLogout = () => {
    setAdminKey('');
    setAuthenticated(false);
    setMessages([]);
    setDonations([]);
  };

  return (
    <>
      <section className="pg-hero">
        <div className="container">
          <p className="eyebrow">Gestão interna</p>
          <h1 className="pg-title">Painel da Equipe</h1>
          <p className="pg-lead">
            Acesso restrito para acompanhamento de mensagens, doações de alimentos e
            contribuições Pix com dados mascarados conforme a LGPD.
          </p>
        </div>
      </section>

      <section className="pg-section">
        <div className="container">
          {!authenticated ? (
            <form className="pg-admin-form" onSubmit={handleLogin} noValidate>
              <label htmlFor="admin-key-input">
                Chave de acesso da equipe
                <input
                  id="admin-key-input"
                  type="password"
                  autoComplete="off"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  required
                />
              </label>

              {error && (
                <p className="pg-alert" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn--navy" disabled={loading}>
                {loading ? 'Validando...' : 'Entrar no painel'}
              </button>
            </form>
          ) : (
            <div>
              <div className="pg-actions">
                <button
                  type="button"
                  className="btn btn--navy"
                  onClick={() => loadData(adminKey.trim())}
                >
                  Atualizar dados
                </button>
                <button type="button" className="btn btn--red" onClick={handleLogout}>
                  Sair com segurança
                </button>
              </div>

              {error && (
                <p className="pg-alert" role="alert">
                  {error}
                </p>
              )}

              <h2 className="ct-channels__title">Mensagens e doações de alimentos</h2>
              <div className="pg-table-wrap">
                <table className="pg-table">
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      <th>Nome</th>
                      <th>Contato (LGPD)</th>
                      <th>Mensagem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {messages.length === 0 ? (
                      <tr>
                        <td colSpan={4}>Nenhuma mensagem registrada.</td>
                      </tr>
                    ) : (
                      messages.map((msg) => (
                        <tr key={msg.id}>
                          <td>{msg.category}</td>
                          <td>{msg.sender_name}</td>
                          <td>{msg.sender_contact_masked}</td>
                          <td>{msg.message}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <h2 className="ct-channels__title">Doações Pix registradas</h2>
              <div className="pg-table-wrap">
                <table className="pg-table">
                  <thead>
                    <tr>
                      <th>Valor</th>
                      <th>Provedor</th>
                      <th>Status</th>
                      <th>Doador</th>
                      <th>Documento</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donations.length === 0 ? (
                      <tr>
                        <td colSpan={6}>Nenhuma doação registrada.</td>
                      </tr>
                    ) : (
                      donations.map((don) => (
                        <tr key={don.id}>
                          <td>{formatBrl(don.amount_cents)}</td>
                          <td>{don.provider}</td>
                          <td>{don.status}</td>
                          <td>{don.donor_name || 'Anônimo'}</td>
                          <td>{don.donor_doc_masked || '—'}</td>
                          <td>
                            {don.provider === 'static_pix' && don.status === 'pending' ? (
                              <button
                                type="button"
                                className="btn btn--blue"
                                onClick={() => handleConfirmPix(don.id)}
                              >
                                Confirmar Pix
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
          )}
        </div>
      </section>
    </>
  );
}
