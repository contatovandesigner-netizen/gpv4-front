/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Pessoa Mapper
 * ==========================================================
 */

import { TIPO_PESSOA } from "../../constants/basePolitica";
import { STATUS_PESSOA } from "../../constants/status";
import type { Pessoa } from "../../types/pessoa";
import type { Role } from "../../constants/roles";

export type PessoaRawData = {
  id?: string | null;
  user_id?: string | null;
  usuario_id?: string | null;

  nome?: string | null;
  full_name?: string | null;

  email?: string | null;
  phone?: string | null;
  telefone?: string | null;
  celular?: string | null;
  cpf?: string | null;

  cidade_nome?: string | null;
  cidade?: string | null;
  bairro?: string | null;
  territorio?: string | null;

  role_atual?: string | null;
  role?: string | null;
  superior_id?: string | null;

  possui_role_ativa?: boolean | null;
  possui_auth?: boolean | null;
  is_indicado?: boolean | null;

  created_at?: string | null;
};

function texto(value: unknown): string {
  return String(value ?? "").trim();
}

function valorOuNull(value: unknown): string | null {
  const clean = texto(value);
  return clean.length > 0 ? clean : null;
}

function definirStatus(raw: PessoaRawData) {
  if (raw.possui_role_ativa) return STATUS_PESSOA.ROLE_ATIVA;
  if (raw.possui_auth) return STATUS_PESSOA.AUTENTICADA;
  if (raw.is_indicado) return STATUS_PESSOA.INDICADA;
  return STATUS_PESSOA.PUBLICA;
}

function definirTipo(raw: PessoaRawData) {
  return raw.possui_role_ativa || raw.is_indicado
    ? TIPO_PESSOA.ESTRUTURA_INTERNA
    : TIPO_PESSOA.PATRIMONIO_POLITICO;
}

export class PessoaMapper {
  static fromRaw(raw: PessoaRawData): Pessoa {
    const id =
      valorOuNull(raw.usuario_id) ??
      valorOuNull(raw.user_id) ??
      valorOuNull(raw.id) ??
      "SEM_ID";

    const nome =
      valorOuNull(raw.full_name) ??
      valorOuNull(raw.nome) ??
      valorOuNull(raw.email) ??
      "Nome não informado";

    const email = valorOuNull(raw.email) ?? "";

    const role = valorOuNull(raw.role_atual) ?? valorOuNull(raw.role);

    return {
      identificacao: {
        id,
        nome,
        email,
        cpf: valorOuNull(raw.cpf),
      },

      contato: {
        telefone: valorOuNull(raw.phone) ?? valorOuNull(raw.telefone),
        celular: valorOuNull(raw.celular),
      },

      estrutura: {
        role: role as Role | null,
        superiorId: valorOuNull(raw.superior_id),
        dataEntrada: valorOuNull(raw.created_at),
      },

      territorio: {
        cidade: valorOuNull(raw.cidade_nome) ?? valorOuNull(raw.cidade),
        bairro: valorOuNull(raw.bairro),
        territorio: valorOuNull(raw.territorio),
      },

      situacao: {
        tipo: definirTipo(raw),
        status: definirStatus(raw),
        ativo: Boolean(raw.possui_role_ativa || raw.possui_auth),
      },
    };
  }
}
