import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

/**
 * Layout da área de Administrador.
 *
 * Verifica no servidor (antes de renderizar) se o utilizador tem role 'admin'.
 * Se não for admin, redireciona para /painel com um aviso. Se não houver sessão,
 * o proxy.ts já encaminha para /login.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // Server Component não pode escrever cookies na resposta.
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const usuario = data?.user;
  if (!usuario) {
    // Não autenticado: o proxy.ts já trata o redirect para /login.
    return null;
  }

  const { data: papel } = await supabase.rpc('fn_role_usuario');
  const isAdmin = papel === 'admin';

  if (!isAdmin) {
    return (
      <main style={{ padding: '2rem', maxWidth: 600, margin: '0 auto' }}>
        <h1>Acesso restrito</h1>
        <p>
          Esta área é exclusiva para utilizadores com perfil de
          <strong>Administrador</strong>. O seu perfil atual não tem essa
          permissão.
        </p>
        <p>
          Se acredita que deveria ter acesso, peça à administradora para
          alterar o seu papel na tabela <code>public.perfis</code>.
        </p>
      </main>
    );
  }

  return <>{children}</>;
}