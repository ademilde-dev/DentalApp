-- ============================================================================
-- DentalApp — Exclusão definitiva de registros por administrador (0007)
-- Escopo: DELETE em public.consultas e public.pacientes restrito a utilizadores
--         com public.fn_role_usuario() = 'admin', tratando vínculos com
--         public.retornos (remoção em cascata pelas FKs ON DELETE CASCADE).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Policies de DELETE restritas a admin (RLS)
--    A policy FOR ALL criada na 0006 já contempla DELETE; este bloco torna o
--    DELETE explícito, idempotente e focado na operação de saneamento.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS consultas_admin_delete ON public.consultas;
CREATE POLICY consultas_admin_delete
  ON public.consultas FOR DELETE TO authenticated
  USING (public.fn_role_usuario() = 'admin');

DROP POLICY IF EXISTS pacientes_admin_delete ON public.pacientes;
CREATE POLICY pacientes_admin_delete
  ON public.pacientes FOR DELETE TO authenticated
  USING (public.fn_role_usuario() = 'admin');

-- ----------------------------------------------------------------------------
-- 2) RPC SECURITY DEFINER: excluir consulta (apenas admin)
--    Remove a consulta. Os retornos que dela originaram
--    (retornos.consulta_origem_id) são removidos por ON DELETE CASCADE na FK.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_admin_excluir_consulta(p_consulta_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.fn_role_usuario() <> 'admin' THEN
    RAISE EXCEPTION 'Apenas administradores podem excluir consultas.';
  END IF;

  DELETE FROM public.consultas WHERE id = p_consulta_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_admin_excluir_consulta(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3) RPC SECURITY DEFINER: excluir paciente (apenas admin)
--    Remove o paciente. Por ON DELETE CASCADE nas FKs são removidos também:
--      - consultas.paciente_id (e, consequentemente, seus retornos via
--        retornos.consulta_origem_id)
--      - retornos.paciente_id
--    Resulta em exclusão definitiva (saneamento da base).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_admin_excluir_paciente(p_paciente_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.fn_role_usuario() <> 'admin' THEN
    RAISE EXCEPTION 'Apenas administradores podem excluir pacientes.';
  END IF;

  DELETE FROM public.pacientes WHERE id = p_paciente_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_admin_excluir_paciente(uuid) TO authenticated;

-- ============================================================================
-- FIM 0007_admin_exclusao_registros.sql
-- ============================================================================
