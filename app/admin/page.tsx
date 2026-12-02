'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, LogOut } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { carregarMeuPerfil, encerrarSessao, type Perfil } from '@/lib/perfil';
import AdminUsersSection from './components/AdminUsersSection';
import AdminPacientesSection from './components/AdminPacientesSection';
import AdminAgendamentosSection from './components/AdminAgendamentosSection';

type Tab = 'usuarios' | 'pacientes' | 'agendamentos';

export default function AdminPage() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('usuarios');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const resultado = await carregarMeuPerfil();
      if (cancelado) return;
      if (resultado.ok) {
        setPerfil(resultado.perfil);
      } else {
        await encerrarSessao();
        router.replace('/login');
      }
      setLoading(false);
    })();
    return () => {
      cancelado = true;
    };
  }, [router]);

  if (loading) return null;

  const sair = async () => {
    await encerrarSessao();
    router.replace('/login');
  };

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: 'usuarios', label: 'Utilizadores', icon: Shield },
    { key: 'pacientes', label: 'Pacientes', icon: Shield },
    { key: 'agendamentos', label: 'Agendamentos', icon: Shield },
  ];

  return (
    <div className="admin-shell" style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      <aside style={{ width: '220px', background: '#1e293b', color: '#fff', padding: '1.5rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ paddingBottom: '1rem', borderBottom: '1px solid #334155', marginBottom: '1rem' }}>
          <Shield size={24} style={{ marginRight: '0.5rem' }} />
          <strong style={{ fontSize: '1.1rem' }}>Admin</strong>
        </div>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              width: '100%',
              padding: '0.6rem 0.8rem',
              borderRadius: '6px',
              border: 'none',
              background: activeTab === t.key ? '#3b82f6' : 'transparent',
              color: activeTab === t.key ? '#fff' : '#cbd5e1',
              cursor: 'pointer',
              fontSize: '0.9rem',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid #334155' }}>
          <button
            onClick={sair}
            style={{
              width: '100%',
              padding: '0.6rem 0.8rem',
              borderRadius: '6px',
              border: '1px solid #ef4444',
              background: 'transparent',
              color: '#ef4444',
              cursor: 'pointer',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <LogOut size={16} /> Sair
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, padding: '2rem' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem', color: '#0f172a' }}>Área do Administrador</h1>
            <p style={{ margin: '0.25rem 0 0', color: '#64748b' }}>
              Bem-vindo, {perfil?.nome_completo || perfil?.user_id} ({perfil?.role})
            </p>
          </div>
        </header>

        {activeTab === 'usuarios' && <AdminUsersSection />}
        {activeTab === 'pacientes' && <AdminPacientesSection />}
        {activeTab === 'agendamentos' && <AdminAgendamentosSection />}
      </main>
    </div>
  );
}