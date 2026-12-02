/**
 * Gestão de utilizadores da área de Administrador (0006).
 *
 * Todas as operações passam por funções SECURITY DEFINER no banco
 * (fn_admin_listar_usuarios, fn_admin_atualizar_perfil, fn_admin_excluir_usuario)
 * porque a anon key não lê auth.users diretamente e a RLS de perfis restringe
 * a escrita. Cada função valida internamente que o chamador tem role 'admin'.
 */
import { supabase } from './supabase';

export type UsuarioAdmin = {
  user_id: string;
  email: string | null;
  role: string;
  ativo: boolean;
  nome_completo: string | null;
  criado_em: string | null;
};

export type ResultadoUsuariosAdmin = {
  ok: boolean;
  usuarios: UsuarioAdmin[];
  mensagem: string | null;
};

export async function listarUsuariosAdmin(): Promise<ResultadoUsuariosAdmin> {
  const { data, error } = await supabase.rpc('fn_admin_listar_usuarios');

  if (error) {
    return {
      ok: false,
      usuarios: [],
      mensagem:
        error.code === '42501' || /permission denied|row-level security/i.test(error.message || '')
          ? 'Seu perfil não tem permissão para listar utilizadores (apenas Administrador).'
          : `Não foi possível listar os utilizadores: ${error.message}`,
    };
  }

  return {
    ok: true,
    usuarios: (data ?? []).map((u: any) => ({
      user_id: u.user_id,
      email: u.email,
      role: u.role,
      ativo: u.ativo === true,
      nome_completo: u.nome_completo,
      criado_em: u.criado_em,
    })),
    mensagem: null,
  };
}

export type ResultadoAtualizarPerfilAdmin = {
  ok: boolean;
  mensagem: string | null;
};

export async function atualizarPerfilAdmin(
  userId: string,
  updates: { role?: string; ativo?: boolean; nome_completo?: string }
): Promise<ResultadoAtualizarPerfilAdmin> {
  const { error } = await supabase.rpc('fn_admin_atualizar_perfil', {
    p_user_id: userId,
    p_role: updates.role ?? null,
    p_ativo: updates.ativo ?? null,
    p_nome_completo: updates.nome_completo ?? null,
  });

  if (error) {
    return {
      ok: false,
      mensagem:
        error.code === '42501' ||
        /permission denied|row-level security|Apenas administradores/i.test(error.message || '')
          ? 'Seu perfil não tem permissão para alterar este utilizador (apenas Administrador).'
          : `Não foi possível atualizar o perfil: ${error.message}`,
    };
  }

  return { ok: true, mensagem: null };
}

export type ResultadoExcluirUsuarioAdmin = {
  ok: boolean;
  mensagem: string | null;
};

export async function excluirUsuarioAdmin(
  userId: string
): Promise<ResultadoExcluirUsuarioAdmin> {
  const { error } = await supabase.rpc('fn_admin_excluir_usuario', {
    p_user_id: userId,
  });

  if (error) {
    return {
      ok: false,
      mensagem:
        error.code === '42501' ||
        /permission denied|row-level security|Apenas administradores/i.test(error.message || '')
          ? 'Seu perfil não tem permissão para excluir este utilizador (apenas Administrador).'
          : `Não foi possível excluir o utilizador: ${error.message}`,
    };
  }

  return { ok: true, mensagem: null };
}