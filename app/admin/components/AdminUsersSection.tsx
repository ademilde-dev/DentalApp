'use client';

import React, { useState, useEffect } from 'react';
import { Users } from 'lucide-react';
import {
  listarUsuariosAdmin,
  atualizarPerfilAdmin,
  excluirUsuarioAdmin,
  type UsuarioAdmin,
} from '@/lib/usuarios';

export default function AdminUsersSection() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    setCarregando(true);
    const res = await listarUsuariosAdmin();
    if (res.ok) {
      setUsuarios(res.usuarios);
    } else {
      setErro(res.mensagem ?? 'Erro ao carregar utilizadores');
    }
    setCarregando(false);
  }

  async function salvarPerfil() {
    if (!editando) return;
    setSalvando(editando.user_id);
    const res = await atualizarPerfilAdmin(editando.user_id, {
      role: editando.role,
      ativo: editando.ativo,
      nome_completo: editando.nome_completo ?? undefined,
    });
    setSalvando(null);
    if (res.ok) {
      setEditando(null);
      carregar();
    } else {
      alert(res.mensagem);
    }
  }

  async function confirmarExclusao(userId: string) {
    if (
      !window.confirm(
        'Tem certeza de que deseja excluir este utilizador? Esta ação não pode ser desfeita.'
      )
    )
      return;
    setExcluindo(userId);
    const res = await excluirUsuarioAdmin(userId);
    setExcluindo(null);
    if (res.ok) {
      carregar();
    } else {
      alert(res.mensagem);
    }
  }

  if (carregando) return <div style={{ color: '#0f172a' }}>Carregando utilizadores...</div>;
  if (erro) return <div style={{ color: '#dc2626' }}>{erro}</div>;

  const papelCores: Record<string, string> = {
    admin: '#2563eb',
    recepcionista: '#059669',
    dentista: '#7c3aed',
    'sem_perfil': '#64748b',
  };
  return (
    <div style={{ background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Users size={20} style={{ color: '#2563eb' }} />
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>Gestão de Utilizadores</h2>
        </div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>E-mail</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Nome</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Papel</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Status</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Criado em</th>
              <th style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const isEdit = editando?.user_id === u.user_id;
              return (
                <tr key={u.user_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '0.75rem', color: '#0f172a' }}>{u.email}</td>
                  <td style={{ padding: '0.75rem', color: '#0f172a' }}>
                    {isEdit ? (
                      <input type="text" value={u.nome_completo ?? ''} onChange={(e) => setEditando({ ...editando!, nome_completo: e.target.value })} style={{ padding: '0.25rem', fontSize: '0.85rem', color: '#0f172a' }} />
                    ) : (
                      u.nome_completo || '-'
                    )}
                  </td>
                  <td style={{ padding: '0.75rem' }}>
                    {isEdit ? (
                      <select value={u.role} onChange={(e) => setEditando({ ...editando!, role: e.target.value })} style={{ padding: '0.25rem', fontSize: '0.85rem', color: '#0f172a' }}><option value="recepcionista">Rececionista</option><option value="dentista">Dentista</option><option value="admin">Administrador</option></select>
                    ) : (
                      <span style={{ textTransform: 'capitalize', fontWeight: u.role === 'admin' ? '600' : '400', color: papelCores[u.role] || '#334155' }}>{u.role}</span>
                    )}
                  </td>
                  <td style={{ padding: '0.75rem' }}>
                    {isEdit ? (
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: '#0f172a' }}><input type="checkbox" checked={u.ativo} onChange={(e) => setEditando({ ...editando!, ativo: e.target.checked })} /> {u.ativo ? 'Ativo' : 'Inativo'}</label>
                    ) : (
                      <span style={{ display: 'inline-block', padding: '0.125rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '600', background: u.ativo ? '#dcfce7' : '#fee2e2', color: u.ativo ? '#166534' : '#991b1b' }}>{u.ativo ? 'Ativo' : 'Inativo'}</span>
                    )}
                  </td>
                  <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>{u.criado_em ? new Date(u.criado_em).toLocaleDateString('pt-BR') : '-'}</td>
                  <td style={{ padding: '0.75rem' }}>
                    {salvando === u.user_id ? (
                      <span style={{ fontSize: '0.8rem', color: '#475569' }}>Salvando...</span>
                    ) : isEdit ? (
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button onClick={salvarPerfil} disabled={!editando} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Salvar</button>
                        <button onClick={() => setEditando(null)} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button onClick={() => setEditando(u)} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Editar</button>
                        <button onClick={() => confirmarExclusao(u.user_id)} disabled={excluindo === u.user_id} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Excluir</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {usuarios.length === 0 && (
        <p style={{ color: '#475569', marginTop: '1rem' }}>Nenhum utilizador encontrado.</p>
      )}
    </div>
  );
}
