/**
 * Fichas de Pacientes no Supabase (migracao localStorage -> Postgres).
 *
 * Cenario: a aba Pacientes vivia 100% em `localStorage` (`of_patients`) e a
 * tabela `public.pacientes` ficava vazia ("No rows"). Esta camada liga a UI ao
 * banco com o mesmo padrao de `lib/consultas.ts` (update barrado pela RLS
 * devolve zero linhas, nao erro).
 *
 * Mapeamento - o schema (0001_init) tem so `nome | telefone | alertas_saude`:
 * - `nome` ⇄ `name`, `telefone` ⇄ `phone`;
 * - chaves clinicas (alergias, hipertensao, diabetes, medicacoes,
 *   observacoes) continuam no topo de `alertas_saude` para as views do
 *   Painel do Dia seguirem funcionando sem mudanca;
 * - demais campos da ficha (cpf, nascimento, genero, e-mail, notas clinicas,
 *   observacoes da anamnese) viajam num envelope `ficha` no mesmo jsonb -
 *   sem migracao de colunas, sem quebrar as views. Se um dia essas colunas
 *   forem promovidas, basta ajustar `linhaParaPaciente`/`pacienteParaLinha`
 *   aqui (o contrato com a UI nao muda).
 *
 * Permissoes (RLS 2A): `recepcionista` le/escreve tudo; `dentista` so le.
 * Se uma escrita for barrada, o retorno `semPermissao` explica em vez de
 * fingir "sucesso".
 *
 * Modo demonstracao: continua 100% local (mocks + localStorage) e nunca toca
 * o Supabase - ver `lib/painel-demo.ts` (decisao 7B).
 */
import { supabase } from './supabase';

/** Formato da ficha como a aba Pacientes (`app/painel/page.tsx`) a usa. */
export interface Paciente {
  id: string;
  name: string;
  cpf: string;
  dob: string;
  gender: string;
  phone: string;
  phone2?: string;
  phoneMother?: string;
  phoneFather?: string;
  email: string;
  medicalHistory: {
    allergies: string;
    hypertension: boolean;
    diabetes: boolean;
    meds: string;
    notes: string;
  };
  clinicalNotes: string;
}

/** Linha de `public.pacientes` (so as colunas que a UI le/escreve). */
export interface LinhaPaciente {
  id: string;
  nome: string;
  telefone: string | null;
  alertas_saude: Record<string, unknown> | null;
}

export interface ResultadoPacientes {
  ok: boolean;
  pacientes: Paciente[];
  mensagem: string | null;
}

export interface ResultadoEscritaPaciente {
  ok: boolean;
  paciente: Paciente | null;
  /** true quando a RLS impediu a escrita (ex.: perfil dentista). */
  semPermissao: boolean;
  mensagem: string | null;
}

const texto = (v: unknown): string => (typeof v === 'string' ? v : '');
const logico = (v: unknown): boolean => v === true;

function lerFicha(alertas: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!alertas) return {};
  const ficha = (alertas as Record<string, unknown>).ficha;
  return ficha && typeof ficha === 'object' ? (ficha as Record<string, unknown>) : {};
}

/** Banco -> UI. Tolera linhas legadas sem o envelope `ficha`. */
export function linhaParaPaciente(linha: LinhaPaciente): Paciente {
  const alertas = (linha.alertas_saude ?? {}) as Record<string, unknown>;
  const ficha = lerFicha(alertas);
  return {
    id: linha.id,
    name: linha.nome ?? '',
    cpf: texto(ficha.cpf),
    dob: texto(ficha.data_nascimento),
    gender: texto(ficha.genero),
    phone: linha.telefone ?? '',
    phone2: texto(ficha.telefone2),
    phoneMother: texto(ficha.telefoneMae),
    phoneFather: texto(ficha.telefonePai),
    email: texto(ficha.email),
    medicalHistory: {
      allergies: texto(alertas.alergias),
      hypertension: logico(alertas.hipertensao),
      diabetes: logico(alertas.diabetes),
      meds: texto(alertas.medicacoes),
      notes: texto(ficha.anamnese_observacoes ?? alertas.observacoes),
    },
    clinicalNotes: texto(ficha.notas_clinicas),
  };
}

/** UI -> Banco. Clinico no topo (views do Painel); resto no envelope `ficha`. */
export function pacienteParaLinha(p: Omit<Paciente, 'id'> | Paciente): {
  nome: string;
  telefone: string | null;
  alertas_saude: Record<string, unknown>;
} {
  return {
    nome: p.name.trim(),
    telefone: p.phone.trim() || null,
    alertas_saude: {
      alergias: p.medicalHistory.allergies.trim(),
      hipertensao: p.medicalHistory.hypertension,
      diabetes: p.medicalHistory.diabetes,
      medicacoes: p.medicalHistory.meds.trim(),
      observacoes: p.medicalHistory.notes.trim(),
      ficha: {
        cpf: p.cpf.trim(),
        data_nascimento: p.dob,
        genero: p.gender,
        telefone2: (p.phone2 || '').trim(),
        telefoneMae: (p.phoneMother || '').trim(),
        telefonePai: (p.phoneFather || '').trim(),
        email: p.email.trim(),
        anamnese_observacoes: p.medicalHistory.notes.trim(),
        notas_clinicas: p.clinicalNotes,
      },
    },
  };
}

function erroSemPermissao(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42501' || /permission denied|row-level security/i.test(error.message || '');
}



/** Le todas as fichas, em ordem alfabetica (a busca textual segue client-side). */
export async function carregarPacientes(): Promise<ResultadoPacientes> {
  const { data, error } = await supabase
    .from('pacientes')
    .select('id, nome, telefone, alertas_saude')
    .order('nome');

  if (error) {
    return { ok: false, pacientes: [], mensagem: `Nao foi possivel carregar os pacientes: ${error.message}` };
  }
  return { ok: true, pacientes: (data ?? []).map(linhaParaPaciente), mensagem: null };
}

export async function criarPaciente(p: Omit<Paciente, 'id'>): Promise<ResultadoEscritaPaciente> {
  const { data, error } = await supabase
    .from('pacientes')
    .insert(pacienteParaLinha(p))
    .select('id, nome, telefone, alertas_saude')
    .single();

  if (error) {
    const semPermissao = erroSemPermissao(error);
    return {
      ok: false,
      paciente: null,
      semPermissao,
      mensagem: semPermissao
        ? 'Seu perfil nao tem permissao para cadastrar pacientes (apenas Recepcao).'
        : `Nao foi possivel cadastrar o paciente: ${error.message}`,
    };
  }
  return { ok: true, paciente: linhaParaPaciente(data as LinhaPaciente), semPermissao: false, mensagem: null };
}

export async function atualizarPaciente(p: Paciente): Promise<ResultadoEscritaPaciente> {
  const { data, error } = await supabase
    .from('pacientes')
    .update(pacienteParaLinha(p))
    .eq('id', p.id)
    .select('id, nome, telefone, alertas_saude');

  if (error) {
    const semPermissao = erroSemPermissao(error);
    return {
      ok: false,
      paciente: null,
      semPermissao,
      mensagem: semPermissao
        ? 'Seu perfil nao tem permissao para editar pacientes (apenas Recepcao).'
        : `Nao foi possivel salvar a ficha: ${error.message}`,
    };
  }
  // RLS barrando um update nao gera erro: gera zero linhas (cf. lib/consultas.ts).
  if (!data || data.length === 0) {
    return {
      ok: false,
      paciente: null,
      semPermissao: true,
      mensagem: 'Nenhuma ficha foi alterada - verifique o paciente e o seu perfil.',
    };
  }
  return { ok: true, paciente: linhaParaPaciente(data[0] as LinhaPaciente), semPermissao: false, mensagem: null };
}

/** Quantas consultas vinculadas existem (a FK e ON DELETE CASCADE: excluir apaga o historico). */
export async function contarConsultasDoPaciente(pacienteId: string): Promise<{ total: number; erro: string | null }> {
  const { count, error } = await supabase
    .from('consultas')
    .select('id', { count: 'exact', head: true })
    .eq('paciente_id', pacienteId);
  if (error) return { total: 0, erro: error.message };
  return { total: count ?? 0, erro: null };
}

// ============================================================================
// RETORNOS PREVENTIVOS (recall)
// ----------------------------------------------------------------------------
// Consulta public.retornos (criado na migração 0001) para listar retornos
// pendentes que estão vencidos ou vencem nos próximos 30 dias, trazendo os
// dados do paciente para o card de alertas do painel.
// ============================================================================

export interface RetornoPreventivo {
  id: string;
  pacienteId: string;
  pacienteNome: string;
  pacienteTelefone: string | null;
  consultaOrigemId: string | null;
  elegivelApos: string; // 'YYYY-MM-DD'
  status: string;
  /** Dias de atraso (0 se ainda não venceu). */
  diasAtraso: number;
}

export interface RetornosPreventivosResultado {
  ok: boolean;
  retornos: RetornoPreventivo[];
  mensagem: string | null;
}

/**
 * Lista retornos pendentes com `elegivel_apos` <= hoje + 30 dias (vencidos ou
 * previstos nos próximos 30 dias), ordenados por data de elegibilidade.
 */
export async function carregarRetornosPreventivos(): Promise<RetornosPreventivosResultado> {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const limite = new Date(hoje);
  limite.setDate(limite.getDate() + 30);
  const limiteStr = limite.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('retornos')
    .select(
      `id, paciente_id, consulta_origem_id, elegivel_apos, status,
       pacientes(id, nome, telefone)`
    )
    .eq('status', 'pendente')
    .lte('elegivel_apos', limiteStr)
    .order('elegivel_apos');

  if (error) {
    return { ok: false, retornos: [], mensagem: `Não foi possível carregar os retornos: ${error.message}` };
  }

  const retornos: RetornoPreventivo[] = (data ?? []).map((r: any) => {
    const elegivel = new Date(r.elegivel_apos);
    const diasAtraso = Math.max(
      0,
      Math.ceil((hoje.getTime() - elegivel.getTime()) / (1000 * 60 * 60 * 24))
    );
    return {
      id: r.id,
      pacienteId: r.paciente_id,
      pacienteNome: r.pacientes?.nome ?? '(sem nome)',
      pacienteTelefone: r.pacientes?.telefone ?? null,
      consultaOrigemId: r.consulta_origem_id,
      elegivelApos: r.elegivel_apos,
      status: r.status,
      diasAtraso,
    };
  });

  return { ok: true, retornos, mensagem: null };
}

export async function excluirPaciente(pacienteId: string): Promise<ResultadoEscritaPaciente> {
  const vinculo = await contarConsultasDoPaciente(pacienteId);
  if (vinculo.erro) {
    return { ok: false, paciente: null, semPermissao: false, mensagem: `Nao foi possivel verificar as consultas do paciente: ${vinculo.erro}` };
  }
  if (vinculo.total > 0) {
    return {
      ok: false,
      paciente: null,
      semPermissao: false,
      mensagem: `Nao e possivel remover este paciente pois ele possui ${vinculo.total} consulta(s) vinculada(s) no Supabase (a exclusao apagaria o historico).`,
    };
  }

  const { data, error } = await supabase.from('pacientes').delete().eq('id', pacienteId).select('id');
  if (error) {
    const semPermissao = erroSemPermissao(error);
    return {
      ok: false,
      paciente: null,
      semPermissao,
      mensagem: semPermissao
        ? 'Seu perfil nao tem permissao para excluir pacientes (apenas Recepcao).'
        : `Nao foi possivel excluir o paciente: ${error.message}`,
    };
  }
  if (!data || data.length === 0) {
    return {
      ok: false,
      paciente: null,
      semPermissao: true,
      mensagem: 'Nenhuma ficha foi excluida - verifique se o paciente ainda existe e se o seu perfil tem permissao.',
    };
  }
  return { ok: true, paciente: null, semPermissao: false, mensagem: null };
}

/** Exclusão definitiva de um paciente (apenas administrador). Remove também as
 *  consultas e retornos vinculados via ON DELETE CASCADE em public.consultas e
 *  public.retornos. */
export async function excluirPacienteAdmin(
  pacienteId: string
): Promise<ResultadoEscritaPaciente> {
  const { error } = await supabase.rpc('fn_admin_excluir_paciente', {
    p_paciente_id: pacienteId,
  });

  if (error) {
    const semPermissao =
      error.code === '42501' ||
      /permission denied|row-level security|Apenas administradores/i.test(error.message || '');
    return {
      ok: false,
      paciente: null,
      semPermissao,
      mensagem: semPermissao
        ? 'Seu perfil não tem permissão para excluir pacientes (apenas Administrador).'
        : `Não foi possível excluir o paciente: ${error.message}`,
    };
  }
  return { ok: true, paciente: null, semPermissao: false, mensagem: null };
}

/** Busca o retorno preventivo vinculado a uma consulta de origem. */
export async function buscarRetornoPorConsulta(
  consultaOrigemId: string
): Promise<{
  ok: boolean;
  retorno: { id: string; elegivel_apos: string; status: string } | null;
  mensagem: string | null;
}> {
  const { data, error } = await supabase
    .from('retornos')
    .select('id, elegivel_apos, status')
    .eq('consulta_origem_id', consultaOrigemId)
    .maybeSingle();

  if (error) {
    return { ok: false, retorno: null, mensagem: `Não foi possível buscar o retorno: ${error.message}` };
  }
  return { ok: true, retorno: data ?? null, mensagem: null };
}

/** Cria ou atualiza um retorno preventivo para uma consulta de origem.
 *
 * Estratégia para evitar duplicidade com o trigger `fn_gerenciar_retorno()`:
 * 1. Remove qualquer retorno existente para a mesma `consulta_origem_id`;
 * 2. Se `elegivelApos` for null (opcao "Sem retorno"), apenas removeu e retorna;
 * 3. Insere o novo retorno com status 'pendente'.
 *
 * Assim nunca ficam duas linhas para a mesma consulta de origem.
 */
export async function criarOuAtualizarRetornoPreventivo(params: {
  pacienteId: string;
  consultaOrigemId: string | null;
  elegivelApos: string | null; // null = remove retorno existente (Sem retorno)
}): Promise<ResultadoEscritaPaciente> {
  // 1. Remove retorno existente para esta consulta_origem_id (evita duplicidade)
  if (params.consultaOrigemId) {
    const { error: delError } = await supabase
      .from('retornos')
      .delete()
      .eq('consulta_origem_id', params.consultaOrigemId);
    if (delError) {
      const semPermissao = erroSemPermissao(delError);
      return {
        ok: false,
        paciente: null,
        semPermissao,
        mensagem: semPermissao
          ? 'Seu perfil não tem permissão para remover retornos preventivos.'
          : `Não foi possível remover o retorno existente: ${delError.message}`,
      };
    }
  }

  // 2. Sem retorno: apenas removeu (ja feito acima)
  if (!params.elegivelApos) {
    return { ok: true, paciente: null, semPermissao: false, mensagem: null };
  }

  // 3. Insere o novo retorno com o prazo escolhido pelo usuario
    const { error } = await supabase
      .from('retornos')
      .insert({
        paciente_id: params.pacienteId,
        consulta_origem_id: params.consultaOrigemId,
        elegivel_apos: params.elegivelApos,
        status: 'pendente',
      });

    if (error) {
      const semPermissao = erroSemPermissao(error);
      const isDuplicatePending =
        error.code === '23505' ||
        error.message?.includes('retornos_paciente_pendente_uidx');

      if (!semPermissao && isDuplicatePending) {
        const { error: updateError } = await supabase
          .from('retornos')
          .update({
            consulta_origem_id: params.consultaOrigemId,
            elegivel_apos: params.elegivelApos,
            atualizado_em: new Date().toISOString(),
          })
          .eq('paciente_id', params.pacienteId)
          .eq('status', 'pendente');

        if (!updateError) {
          return { ok: true, paciente: null, semPermissao: false, mensagem: null };
        }
      }

      return {
        ok: false,
        paciente: null,
        semPermissao,
        mensagem: semPermissao
          ? 'Seu perfil não tem permissão para criar retornos preventivos.'
          : 'Não foi possível atualizar o retorno preventivo do paciente. Tente novamente.',
      };
    }
  return { ok: true, paciente: null, semPermissao: false, mensagem: null };
}

/** Atualiza o status de um retorno preventivo (ex.: 'reagendado' quando o
 *  usuario agendar uma nova consulta a partir do card de alertas). */
export async function atualizarStatusRetorno(
  retornoId: string,
  novoStatus: 'pendente' | 'contatado' | 'reagendado' | 'sem_interesse'
): Promise<ResultadoEscritaPaciente> {
  const { error } = await supabase
    .from('retornos')
    .update({
      status: novoStatus,
      atualizado_em: new Date().toISOString(),
    })
    .eq('id', retornoId);

  if (error) {
    const semPermissao = erroSemPermissao(error);
    return {
      ok: false,
      paciente: null,
      semPermissao,
      mensagem: semPermissao
        ? 'Seu perfil não tem permissão para atualizar este retorno.'
        : `Não foi possível atualizar o retorno: ${error.message}`,
    };
  }
  return { ok: true, paciente: null, semPermissao: false, mensagem: null };
}

/** Migracao do cache legado (`of_patients`, formato da UI) para o Supabase, uma ficha por vez. */
export async function importarPacientesLocais(
  fichas: Paciente[]
): Promise<{ importados: number; falhas: string[] }> {
  let importados = 0;
  const falhas: string[] = [];
  for (const ficha of fichas) {
    const { id: _ignorado, ...semId } = ficha;
    void _ignorado;
    const res = await criarPaciente(semId);
    if (res.ok) importados += 1;
    else falhas.push(`${ficha.name || '(sem nome)'}: ${res.mensagem ?? 'falha desconhecida'}`);
  }
  return { importados, falhas };
}
