'use client';

import React, { useState, useEffect } from 'react';
import { Calendar, Search } from 'lucide-react';
import { carregarConsultas, type ConsultaAgenda, excluirConsulta } from '@/lib/consultas';

export default function AdminAgendamentosSection() {
  const [consultas, setConsultas] = useState<ConsultaAgenda[]>([]);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState<string>('');
  const [statusFiltro, setStatusFiltro] = useState<string>('todos');
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    setCarregando(true);
    const res = await carregarConsultas();
    if (res.ok) {
      setConsultas(res.consultas);
    } else {
      setErro(res.mensagem ?? 'Erro ao carregar agendamentos');
    }
    setCarregando(false);
  }

  async function confirmarExclusaoConsulta(id: string, pacienteNome: string | null) {
    if (
      !window.confirm(
        `Tem certeza de que deseja excluir definitivamente o agendamento de "${pacienteNome ?? '(sem nome)'}"? Esta ação não pode ser desfeita.`,
      )
    )
      return;
    setExcluindoId(id);
    const res = await excluirConsulta(id);
    setExcluindoId(null);
    if (res.ok) {
      setConsultas(consultas.filter((c) => c.id !== id));
    } else {
      alert(res.mensagem ?? 'Não foi possível excluir o agendamento.');
    }
  }

  const filtrados = consultas.filter((c) => {
    const termo = busca.toLowerCase();
    const matchBusca =
      c.pacienteNome?.toLowerCase().includes(termo) ||
      c.dentist.toLowerCase().includes(termo) ||
      c.procedimentoNome?.toLowerCase().includes(termo);
    const matchStatus = statusFiltro === 'todos' || c.status === statusFiltro;
    return matchBusca && matchStatus;
  });

  const statusOpcoes: { value: string; label: string }[] = [
    { value: 'todos', label: 'Todos' },
    { value: 'scheduled', label: 'Agendado' },
    { value: 'confirmed', label: 'Confirmado' },
    { value: 'completed', label: 'Concluído' },
    { value: 'missed', label: 'Faltou' },
    { value: 'canceled', label: 'Cancelado' },
  ];

  const statusCores: Record<string, string> = {
    scheduled: '#f1f5f9',
    confirmed: '#dbeafe',
    completed: '#dcfce7',
    missed: '#fee2e2',
    canceled: '#fee2e2',
    todos: '#f1f5f9',
  };

  const statusTextos: Record<string, string> = {
    scheduled: '#475569',
    confirmed: '#1d4ed8',
    completed: '#166534',
    missed: '#991b1b',
    canceled: '#991b1b',
    todos: '#475569',
  };

  return (
    <div style={{ background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={20} style={{ color: '#2563eb' }} />
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>Agendamentos — Auditoria Global</h2>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Search size={16} style={{ color: '#64748b' }} />
          <input type="text" placeholder="Buscar por paciente, dentista ou procedimento..." value={busca} onChange={(e) => setBusca(e.target.value)} style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem', border: '1px solid #cbd5e1', borderRadius: '6px', minWidth: '300px', color: '#0f172a' }} />
        </div>
        <select value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value)} style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#0f172a' }}>
          {statusOpcoes.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      {erro && <div style={{ color: '#dc2626', marginBottom: '1rem' }}>{erro}</div>}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Data / Hora</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Paciente</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Dentista</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Procedimento</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Status</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((c) => (
              <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '0.75rem', color: '#0f172a' }}>{c.date} {c.time}</td>
                <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{c.pacienteNome}</td>
                <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{c.dentist}</td>
                <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{c.procedimentoNome || '-'}</td>
                <td style={{ padding: '0.75rem' }}>
                  <span style={{ display: 'inline-block', padding: '0.125rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '600', background: statusCores[c.status] || '#f1f5f9', color: statusTextos[c.status] || '#475569' }}>{c.status}</span>
                </td>
                <td style={{ padding: '0.75rem' }}>
                  <button onClick={() => alert(`Edição de agendamento: ${c.pacienteNome} — ${c.date} ${c.time}. Use o modal de agendamento do painel para editar detalhes.`)} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Editar</button>
                  <button
                    onClick={() => confirmarExclusaoConsulta(c.id, c.pacienteNome)}
                    disabled={excluindoId === c.id}
                    style={{
                      padding: '0.25rem 0.6rem',
                      fontSize: '0.75rem',
                      background: '#dc2626',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      marginLeft: '0.25rem',
                    }}
                  >
                    {excluindoId === c.id ? 'Excluindo...' : 'Excluir'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtrados.length === 0 && (
        <p style={{ color: '#475569', marginTop: '1rem' }}>Nenhum agendamento encontrado.</p>
      )}
    </div>
  );
}