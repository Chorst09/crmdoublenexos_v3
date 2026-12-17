import React, { useState, useEffect } from 'react';
import { Bell, Plus, Trash2, ShieldAlert } from 'lucide-react';
import { Alerta, AlertaEntrega } from './types';

// Helper para headers com autenticação
const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  };
};

export function AlertsPage() {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [entregas, setEntregas] = useState<AlertaEntrega[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form state
  const [termo, setTermo] = useState('');
  const [uf, setUf] = useState('');
  const [minValor, setMinValor] = useState('');

  useEffect(() => {
    fetchAlertas();
    fetchEntregas();
  }, []);

  const fetchEntregas = async () => {
    try {
      const res = await fetch('/api/b2g-licitacoes/alertas/entregas?limit=10', {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setEntregas(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
      setEntregas([]);
    }
  };

  const fetchAlertas = async () => {
    try {
      const res = await fetch('/api/b2g-licitacoes/alertas', {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setAlertas(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
      setAlertas([]);
    }
  };

  const handleCreateAlerta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!termo.trim()) return;
    
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/b2g-licitacoes/alertas', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          termo: termo.trim(),
          uf,
          min_valor: parseFloat(minValor) || 0
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData?.detail
            ? `${errData?.error || 'Erro'}: ${errData.detail}`
            : errData?.error || `Erro HTTP ${res.status}`
        );
      }
      setTermo('');
      setUf('');
      setMinValor('');
      setFeedback({ type: 'ok', text: 'Alerta salvo com sucesso!' });
      await fetchAlertas();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erro ao salvar alerta.' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/b2g-licitacoes/alertas/${id}`, { 
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      await fetchAlertas();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[rgb(var(--crm-surface-2-rgb)_/_1)]">
      <header className="px-8 py-6 bg-[rgb(var(--crm-surface-2-rgb)_/_1)] border-b border-[var(--crm-border)]">
        <div className="flex items-center gap-3">
          <div className="bg-amber-100 dark:bg-amber-950/60 p-2 rounded-lg border border-amber-200/50 dark:border-amber-800/60">
            <Bell className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[rgb(var(--crm-ink-rgb)_/_1)] dark:text-[rgb(var(--crm-ink-rgb)_/_1)] tracking-tight">Meus Alertas</h1>
            <p className="text-sm text-[rgb(var(--crm-muted-rgb)_/_1)] mt-1">
              Cadastre alertas por termo, UF e valor mínimo. A cada busca de editais, os alertas são verificados e novos editais que baterem com o filtro geram notificação no painel, sem repetir o mesmo edital.
            </p>
          </div>
        </div>
      </header>

      <div className="p-8 flex-1 overflow-y-auto max-w-4xl">
        <div className="bg-[rgb(var(--crm-surface-2-rgb)_/_1)] rounded-xl border border-[var(--crm-border)] shadow-sm overflow-hidden mb-8">
          <div className="px-6 py-4 border-b border-[var(--crm-border)] dark:border-[var(--crm-border)] bg-[rgb(var(--crm-surface-2-rgb)_/_1)]">
            <h2 className="font-semibold text-[rgb(var(--crm-ink-rgb)_/_1)]">Criar Novo Alerta</h2>
          </div>
          <form onSubmit={handleCreateAlerta} className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="col-span-1 md:col-span-3">
                <label className="block text-sm font-medium text-[rgb(var(--crm-ink-rgb)_/_1)] mb-2">Termo de Busca (Objeto ou Itens)</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: notebooks, servidores, merenda..."
                  className="w-full px-4 py-2 border border-[var(--crm-border)] dark:border-[var(--crm-border)] bg-[rgb(var(--crm-surface-rgb)_/_1)] dark:bg-[rgb(var(--crm-surface-rgb)_/_1)] text-[rgb(var(--crm-ink-rgb)_/_1)] dark:text-[rgb(var(--crm-ink-rgb)_/_1)] rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  value={termo}
                  onChange={(e) => setTermo(e.target.value)}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[rgb(var(--crm-ink-rgb)_/_1)] mb-2">Estado (UF)</label>
                <select
                  className="w-full px-4 py-2 border border-[var(--crm-border)] dark:border-[var(--crm-border)] bg-[rgb(var(--crm-surface-rgb)_/_1)] dark:bg-[rgb(var(--crm-surface-rgb)_/_1)] text-[rgb(var(--crm-ink-rgb)_/_1)] dark:text-[rgb(var(--crm-ink-rgb)_/_1)] rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                >
                  <option value="">Qualquer Estado</option>
                  {['AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO'].map((sigla) => (
                    <option key={sigla} value={sigla}>{sigla}</option>
                  ))}
                </select>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-[rgb(var(--crm-ink-rgb)_/_1)] mb-2">Valor Mínimo (R$)</label>
                <input
                  type="number"
                  placeholder="Ex: 50000"
                  className="w-full px-4 py-2 border border-[var(--crm-border)] dark:border-[var(--crm-border)] bg-[rgb(var(--crm-surface-rgb)_/_1)] dark:bg-[rgb(var(--crm-surface-rgb)_/_1)] text-[rgb(var(--crm-ink-rgb)_/_1)] dark:text-[rgb(var(--crm-ink-rgb)_/_1)] rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  value={minValor}
                  onChange={(e) => setMinValor(e.target.value)}
                />
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-2.5 bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-medium rounded-lg focus:ring-4 focus:ring-cyan-500/20 transition-all disabled:opacity-70 cursor-pointer shadow-sm shadow-[#00171d]"
            >
              <Plus className="w-4 h-4 mr-2" />
              Salvar Alerta
            </button>

            {feedback && (
              <div className={`mt-4 rounded-lg px-4 py-2.5 text-xs font-semibold border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}>
                {feedback.text}
              </div>
            )}
          </form>
        </div>

        <div>
          <h3 className="text-lg font-bold text-[rgb(var(--crm-ink-rgb)_/_1)] mb-4">Alertas Ativos</h3>
          {alertas.length === 0 ? (
            <div className="text-center py-12 bg-[rgb(var(--crm-surface-2-rgb)_/_1)] rounded-xl border border-[var(--crm-border)] border-dashed">
              <ShieldAlert className="w-12 h-12 text-[rgb(var(--crm-ink-rgb)_/_1)] dark:text-[rgb(var(--crm-muted-rgb)_/_1)] mx-auto mb-4" />
              <p className="text-[rgb(var(--crm-muted-rgb)_/_1)] font-medium">Você ainda não tem alertas cadastrados.</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {alertas.map((alerta) => (
                <div key={alerta.id} className="bg-[rgb(var(--crm-surface-2-rgb)_/_1)] p-5 rounded-xl border border-[var(--crm-border)] shadow-sm flex items-center justify-between group">
                  <div>
                    <h4 className="font-bold text-[rgb(var(--crm-ink-rgb)_/_1)] dark:text-[rgb(var(--crm-ink-rgb)_/_1)] text-lg">"{alerta.termo}"</h4>
                    <div className="flex gap-4 mt-2 text-sm text-[rgb(var(--crm-muted-rgb)_/_1)]">
                      <span className="flex items-center before:content-[''] before:w-1.5 before:h-1.5 before:bg-[rgb(var(--crm-surface-rgb)_/_1)] dark:before:bg-[rgb(var(--crm-surface-rgb)_/_1)] before:rounded-full before:mr-2">
                        {alerta.uf ? `Apenas ${alerta.uf}` : 'Brasil todo'}
                      </span>
                      {typeof alerta.entregas === 'number' && (
                        <span className="flex items-center before:content-[''] before:w-1.5 before:h-1.5 before:bg-[rgb(var(--crm-surface-rgb)_/_1)] dark:before:bg-[rgb(var(--crm-surface-rgb)_/_1)] before:rounded-full before:mr-2">
                          {alerta.entregas} {alerta.entregas === 1 ? 'notificação no painel' : 'notificações no painel'}
                        </span>
                      )}
                      {alerta.min_valor > 0 && (
                        <span className="flex items-center before:content-[''] before:w-1.5 before:h-1.5 before:bg-[rgb(var(--crm-surface-rgb)_/_1)] dark:before:bg-[rgb(var(--crm-surface-rgb)_/_1)] before:rounded-full before:mr-2">
                          Acima de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(alerta.min_valor)}
                        </span>
                      )}
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDelete(alerta.id)}
                    className="p-2 text-[rgb(var(--crm-muted-rgb)_/_1)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950 dark:hover:bg-red-50/40 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                    title="Remover alerta"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {entregas.length > 0 && (
          <div className="mt-10">
            <h3 className="text-lg font-bold text-[rgb(var(--crm-ink-rgb)_/_1)] mb-4">Últimas notificações no painel</h3>
            <div className="grid gap-3">
              {entregas.map((entrega) => (
                <div key={entrega.id} className="bg-[rgb(var(--crm-surface-2-rgb)_/_1)] p-4 rounded-xl border border-[var(--crm-border)] shadow-sm">
                  <p className="font-medium text-[rgb(var(--crm-ink-rgb)_/_1)]">
                    {entrega.link ? (
                      <a href={entrega.link} target="_blank" rel="noreferrer" className="hover:underline">{entrega.titulo || entrega.edital_key}</a>
                    ) : (entrega.titulo || entrega.edital_key)}
                  </p>
                  <p className="text-sm text-[rgb(var(--crm-muted-rgb)_/_1)] mt-1">
                    {[entrega.termo ? `Alerta "${entrega.termo}"` : null, entrega.orgao,
                      entrega.valor ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(entrega.valor)) : null,
                      new Date(entrega.created_at).toLocaleString('pt-BR')]
                      .filter(Boolean).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
