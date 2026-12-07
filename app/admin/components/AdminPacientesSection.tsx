'use client';

import React, { useState, useEffect } from 'react';
import { User, Search } from 'lucide-react';
import { carregarPacientes, type Paciente, excluirPacienteAdmin } from '@/lib/pacientes';
import { atualizarPaciente } from '@/lib/pacientes';

export default function AdminPacientesSection() {
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState<string>('');
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);
  const [editData, setEditData] = useState<{ name: string; cpf: string; dob: string; gender: string; phone: string; email: string } | null>(null);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    setCarregando(true);
    const res = await carregarPacientes();
    if (res.ok) {
      setPacientes(res.pacientes);
    } else {
      setErro(res.mensagem ?? 'Erro ao carregar pacientes');
    }
    setCarregando(false);
  }

  const filtrados = pacientes.filter((p) => {
    const termo = busca.toLowerCase();
    return (
      p.name.toLowerCase().includes(termo) ||
      p.cpf.toLowerCase().includes(termo) ||
      p.email.toLowerCase().includes(termo) ||
      p.phone.toLowerCase().includes(termo)
    );
  });

  function abrirEdicao(p: Paciente) {
    setEditData({
      name: p.name,
      cpf: p.cpf,
      dob: p.dob,
      gender: p.gender,
      phone: p.phone,
      email: p.email,
    });
    setEditandoId(p.id);
  }

  async function salvarPaciente() {
    if (!editandoId || !editData) return;
    setSalvando(editandoId);
    const res = await atualizarPaciente({
      id: editandoId,
      name: editData.name,
      cpf: editData.cpf,
      dob: editData.dob,
      gender: editData.gender,
      phone: editData.phone,
      phone2: '',
      phoneMother: '',
      phoneFather: '',
      email: editData.email,
      medicalHistory: { allergies: '', hypertension: false, diabetes: false, meds: '', notes: '' },
      clinicalNotes: '',
    });
    setSalvando(null);
    if (res.ok) {
      setEditandoId(null);
      setEditData(null);
      carregar();
    } else {
      alert(res.mensagem);
    }
  }

  async function confirmarExclusaoPaciente(id: string, name: string) {
    if (
      !window.confirm(
        `Tem certeza de que deseja excluir definitivamente o paciente "${name}"? Esta ação remove também as consultas e retornos vinculados e não pode ser desfeita.`,
      )
    )
      return;
    setExcluindoId(id);
    const res = await excluirPacienteAdmin(id);
    setExcluindoId(null);
    if (res.ok) {
      setPacientes(pacientes.filter((p) => p.id !== id));
    } else {
      alert(res.mensagem ?? 'Não foi possível excluir o paciente.');
    }
  }
  if (carregando) return <div style={{ color: '#0f172a' }}>Carregando pacientes...</div>;
  if (erro) return <div style={{ color: '#dc2626' }}>{erro}</div>;

  return (
    <div style={{ background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <User size={20} style={{ color: '#059669' }} />
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>Pacientes — Auditoria Global</h2>
        </div>
      </div>
      <div style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Search size={16} style={{ color: '#64748b' }} />
          <input type="text" placeholder="Buscar por nome, CPF, e-mail ou telefone..." value={busca} onChange={(e) => setBusca(e.target.value)} style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem', border: '1px solid #cbd5e1', borderRadius: '6px', width: '100%', maxWidth: '400px', color: '#0f172a' }} />
        </div>
      </div>
      {erro && <div style={{ color: '#dc2626', marginBottom: '1rem' }}>{erro}</div>}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Nome</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>CPF</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>E-mail</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Telefone</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Nascimento</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Gênero</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((p) => {
              const isEdit = editandoId === p.id;
              return (
                <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '0.75rem', fontWeight: '500', color: '#0f172a' }}>{p.name}</td>
                  <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{p.cpf || '-'}</td>
                  <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{p.email || '-'}</td>
                  <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{p.phone || '-'}</td>
                  <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{p.dob || '-'}</td>
                  <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#0f172a' }}>{p.gender || '-'}</td>
                  <td style={{ padding: '0.75rem' }}>
                    {salvando === p.id ? (
                      <span style={{ fontSize: '0.8rem', color: '#475569' }}>Salvando...</span>
                    ) : isEdit && editData ? (
                      <div style={{ display: 'flex', gap: '0.25rem', flexDirection: 'column' }}>
                        <input value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} style={{ padding: '0.2rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '3px', color: '#0f172a' }} />
                        <input value={editData.cpf} onChange={(e) => setEditData({ ...editData, cpf: e.target.value })} style={{ padding: '0.2rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '3px', color: '#0f172a' }} />
                        <input value={editData.email} onChange={(e) => setEditData({ ...editData, email: e.target.value })} style={{ padding: '0.2rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '3px', color: '#0f172a' }} />
                        <button onClick={salvarPaciente} disabled={!editandoId} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Salvar</button>
                        <button onClick={() => { setEditandoId(null); setEditData(null); }} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                      </div>
                    ) : (
                      <button onClick={() => abrirEdicao(p)} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Editar</button>
                    )}
                    {!salvando && !isEdit && (
                      <button
                        onClick={() => confirmarExclusaoPaciente(p.id, p.name)}
                        disabled={excluindoId === p.id}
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
                        {excluindoId === p.id ? 'Excluindo...' : 'Excluir'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filtrados.length === 0 && (
        <p style={{ color: '#475569', marginTop: '1rem' }}>Nenhum paciente encontrado.</p>
      )}
    </div>
  );
}
