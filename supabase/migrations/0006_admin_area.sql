-- ============================================================================
-- DentalApp — Área do Administrador (0006)
-- Escopo: papel admin, RLS para admin, listagem/edição/exclusão de utilizadores
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Estende o CHECK de role para incluir 'admin'
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_constraint_name text;
BEGIN
  SELECT conname INTO v_constraint_name
  FROM pg_constraint
  WHERE conrelid = 'public.perfis'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%role%';

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.perfis DROP CONSTRAINT %I', v_constraint_name);
  END IF;

  ALTER TABLE public.perfis
    ADD CONSTRAINT perfis_role_check CHECK (role IN ('recepcionista', 'dentista', 'admin'));
END $$;

-- ----------------------------------------------------------------------------
-- 2) RLS: admin lê todos os perfis (além da leitura própria já existente)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS perfis_admin_leitura ON public.perfis;
CREATE POLICY perfis_admin_leitura
  ON public.perfis FOR SELECT TO authenticated
  USING (public.fn_role_usuario() = 'admin');

-- ----------------------------------------------------------------------------
-- 3) RLS: admin tem acesso total nas demais tabelas (igual à recepcionista)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS pacientes_admin_all ON public.pacientes;
CREATE POLICY pacientes_admin_all
  ON public.pacientes FOR ALL TO authenticated
  USING (public.fn_role_usuario() = 'admin')
  WITH CHECK (public.fn_role_usuario() = 'admin');

DROP POLICY IF EXISTS procedimentos_admin_all ON public.procedimentos;
CREATE POLICY procedimentos_admin_all
  ON public.procedimentos FOR ALL TO authenticated
  USING (public.fn_role_usuario() = 'admin')
  WITH CHECK (public.fn_role_usuario() = 'admin');

DROP POLICY IF EXISTS dentistas_admin_all ON public.dentistas;
CREATE POLICY dentistas_admin_all
  ON public.dentistas FOR ALL TO authenticated
  USING (public.fn_role_usuario() = 'admin')
  WITH CHECK (public.fn_role_usuario() = 'admin');

DROP POLICY IF EXISTS consultas_admin_all ON public.consultas;
CREATE POLICY consultas_admin_all
  ON public.consultas FOR ALL TO authenticated
  USING (public.fn_role_usuario() = 'admin')
  WITH CHECK (public.fn_role_usuario() = 'admin');

DROP POLICY IF EXISTS retornos_admin_all ON public.retornos;
CREATE POLICY retornos_admin_all
  ON public.retornos FOR ALL TO authenticated
  USING (public.fn_role_usuario() = 'admin')
  WITH CHECK (public.fn_role_usuario() = 'admin');

-- ----------------------------------------------------------------------------
-- 4) Função SECURITY DEFINER: lista todos os utilizadores do Auth com perfis
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_admin_listar_usuarios()
RETURNS TABLE (
  user_id       uuid,
  email         text,
  role          text,
  ativo         boolean,
  nome_completo text,
  criado_em     timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.id            AS user_id,
    u.email         AS email,
    COALESCE(p.role, 'sem_perfil') AS role,
    COALESCE(p.ativo, false)       AS ativo,
    p.nome_completo               AS nome_completo,
    u.created_at                  AS criado_em
  FROM auth.users u
  LEFT JOIN public.perfis p ON p.user_id = u.id
  ORDER BY u.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_admin_listar_usuarios() TO authenticated;

-- ----------------------------------------------------------------------------
-- 5) Função SECURITY DEFINER: atualiza perfil (role / ativo / nome) — apenas admin
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_admin_atualizar_perfil(
  p_user_id        uuid,
  p_role           text,
  p_ativo          boolean,
  p_nome_completo  text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.fn_role_usuario() <> 'admin' THEN
    RAISE EXCEPTION 'Apenas administradores podem alterar perfis.';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Não é possível alterar o próprio perfil.';
  END IF;

  UPDATE public.perfis
  SET role           = p_role,
      ativo          = p_ativo,
      nome_completo  = COALESCE(NULLIF(p_nome_completo, ''), nome_completo),
      atualizado_em  = now()
  WHERE user_id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_admin_atualizar_perfil(uuid, text, boolean, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6) Função SECURITY DEFINER: exclui utilizador (auth.users + perfil em cascata)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_admin_excluir_usuario(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.fn_role_usuario() <> 'admin' THEN
    RAISE EXCEPTION 'Apenas administradores podem excluir utilizadores.';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Não é possível excluir o próprio utilizador.';
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_admin_excluir_usuario(uuid) TO authenticated;

-- ============================================================================
-- FIM 0006_admin_area.sql
-- ============================================================================
