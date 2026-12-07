/**
 * Utilitário de WhatsApp para o DentalApp.
 *
 * Normaliza telefones brasileiros e gera links https://wa.me/ com mensagens
 * prontas para confirmação de consulta e lembrete de retorno preventivo.
 *
 * Todas as funções são puras (sem chamada de rede): apenas constróem strings
 * de link que o cliente pode abrir em uma nova aba/janela.
 */

import { supabase } from './supabase';

/** Remove tudo que não é dígito. */
function apenasDigitos(v: string): string {
  return v.replace(/\D/g, '');
}

/**
 * Normaliza um telefone brasileiro para o formato internacional do WhatsApp.
 *
 * Regras:
 *  - Remove caracteres não numéricos.
 *  - Se já começar com '55', mantém; caso contrário prefixa com '55'.
 *  - Remove um eventual '0' à frente (prefixo de trunk nacional).
 *  - Valida que o número (sem o 55) tenha 10 ou 11 dígitos (DDD + 8 ou 9 dígitos).
 *
 * Retorna o número no formato '55XXXXXXXXXXX' ou null se inválido/ausente.
 */
export function normalizarTelefoneBR(
  telefone: string | null | undefined
): string | null {
  if (!telefone) return null;
  const d = apenasDigitos(telefone);
  if (!d) return null;
  let numero = d.startsWith('55') ? d.slice(2) : d;
  if (numero.startsWith('0')) numero = numero.slice(1);
  if (numero.length !== 10 && numero.length !== 11) return null;
  return `55${numero}`;
}

/**
 * Gera um link https://wa.me/55...?text=... a partir de um telefone e mensagem.
 * Retorna string vazia se o telefone for inválido.
 */
export function gerarLinkWhatsApp(telefone: string, mensagem: string): string {
  const numero = normalizarTelefoneBR(telefone);
  if (!numero) return '';
  const encoded = encodeURIComponent(mensagem);
  return `https://wa.me/${numero}?text=${encoded}`;
}

/** Mensagem de confirmação de consulta via WhatsApp. */
export function mensagemConfirmacaoConsulta(params: {
  pacienteNome: string;
  data: string; // 'YYYY-MM-DD'
  hora: string; // 'HH:MM'
  dentista: string;
  procedimento: string;
}): string {
  const dataBr = params.data.split('-').reverse().join('/');
  return (
    `Ola, ${params.pacienteNome}!\n\n` +
    `Confirmando sua consulta no consultorio:\n` +
    `Data: ${dataBr}\n` +
    `Horario: ${params.hora}\n` +
    `Dentista: ${params.dentista}\n` +
    `Procedimento: ${params.procedimento}\n\n` +
    `Responda esta mensagem para confirmar presenca. Obrigado!`
  );
}

/** Mensagem de lembrete de retorno preventivo via WhatsApp. */
export function mensagemLembreteRetorno(params: {
  pacienteNome: string;
  procedimento?: string;
  diasAtraso?: number;
}): string {
  const trechoProcedimento = params.procedimento
    ? ` (${params.procedimento})`
    : '';
  const trechoAtraso =
    params.diasAtraso !== undefined && params.diasAtraso > 0
      ? `\nEste retorno esta ${params.diasAtraso} dia(s) atrasado.`
      : '';
  return (
    `Ola, ${params.pacienteNome}!\n\n` +
    `E hora do seu retorno preventivo${trechoProcedimento}${trechoAtraso}\n\n` +
    `Entre em contato conosco para reagendar sua avaliacao. Obrigado!`
  );
}

/** Link pronto para confirmação de consulta (abre o WhatsApp). */
export function linkConfirmacaoConsulta(params: {
  telefone: string | null | undefined;
  pacienteNome: string;
  data: string;
  hora: string;
  dentista: string;
  procedimento: string;
}): string {
  if (!params.telefone) return '';
  return gerarLinkWhatsApp(
    params.telefone,
    mensagemConfirmacaoConsulta({
      pacienteNome: params.pacienteNome,
      data: params.data,
      hora: params.hora,
      dentista: params.dentista,
      procedimento: params.procedimento,
    })
  );
}

/** Link pronto para lembrete de retorno preventivo (abre o WhatsApp). */
export function linkLembreteRetorno(params: {
  telefone: string | null | undefined;
  pacienteNome: string;
  procedimento?: string;
  diasAtraso?: number;
}): string {
  if (!params.telefone) return '';
  return gerarLinkWhatsApp(
    params.telefone,
    mensagemLembreteRetorno({
      pacienteNome: params.pacienteNome,
      procedimento: params.procedimento,
      diasAtraso: params.diasAtraso,
    })
  );
}
