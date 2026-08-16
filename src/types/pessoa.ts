/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Entidade de Domínio
 * Pessoa
 * ==========================================================
 *
 * A Pessoa é a entidade central do GPV4.
 *
 * Esta entidade NÃO representa uma tabela do banco.
 * Ela representa a visão institucional da plataforma.
 */

import type { TipoPessoa } from "../constants/basePolitica";
import type { StatusPessoa } from "../constants/status";
import type { Role } from "../constants/roles";

/**
 * Identificação básica da Pessoa.
 */
export interface PessoaIdentificacao {
  id: string;
  nome: string;
  email: string;
  cpf?: string | null;
}

/**
 * Informações de contato.
 */
export interface PessoaContato {
  telefone?: string | null;
  celular?: string | null;
}

/**
 * Informações da estrutura institucional.
 */
export interface PessoaEstrutura {
  role?: Role | null;
  superiorId?: string | null;
  dataEntrada?: string | null;
}

/**
 * Localização institucional.
 */
export interface PessoaTerritorio {
  cidade?: string | null;
  bairro?: string | null;
  territorio?: string | null;
}

/**
 * Situação institucional da Pessoa.
 */
export interface PessoaSituacao {
  tipo: TipoPessoa;
  status: StatusPessoa;
  ativo: boolean;
}

/**
 * Entidade principal.
 */
export interface Pessoa {
  identificacao: PessoaIdentificacao;
  contato?: PessoaContato;
  estrutura?: PessoaEstrutura;
  territorio?: PessoaTerritorio;
  situacao: PessoaSituacao;
}