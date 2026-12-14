/**
 * Dados sintéticos da execução no tenant Novo Airão.
 *
 * Determinísticos de propósito: as fases da execução são scripts separados
 * e precisam concordar sobre nomes, CPFs e protocolos.
 *
 * Todos os registros levam o prefixo "QA AUTO" para a limpeza posterior.
 * Os CPFs têm dígitos verificadores válidos e não correspondem a nenhuma
 * pessoa real.
 */

/** Dígitos verificadores de um CPF a partir dos 9 primeiros dígitos. */
export function cpfCompleto(base9) {
  const d = base9.split('').map(Number);
  let soma = 0;
  d.forEach((x, i) => (soma += x * (10 - i)));
  const d1 = soma % 11 < 2 ? 0 : 11 - (soma % 11);

  const comD1 = [...d, d1];
  soma = 0;
  comD1.forEach((x, i) => (soma += x * (11 - i)));
  const d2 = soma % 11 < 2 ? 0 : 11 - (soma % 11);

  return `${base9}${d1}${d2}`;
}

/** Formata no padrão do produto: 000.000.000-00 */
export function formatarCpf(cpf) {
  const s = cpf.padStart(11, '0');
  return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9, 11)}`;
}

export const TAG = 'AIR';

/**
 * Alunos da execução.
 *
 * AIR1..AIR3 serão aprovados (ficam matriculados e alimentam as
 * rematrículas e transferências); AIR4 e AIR5 serão rejeitados.
 */
export const ALUNOS = [1, 2, 3, 4, 5].map((n) => {
  const tag = `${TAG}${n}`;
  return {
    tag,
    nome: `QA AUTO Aluno ${tag}`,
    cpf: formatarCpf(cpfCompleto(`3${String(n).padStart(8, '0')}`)),
    responsavel: `QA AUTO Responsavel ${tag}`,
    cpfResponsavel: formatarCpf(cpfCompleto(`4${String(n).padStart(8, '0')}`)),
    telefone: `(92) 9000${String(n).padStart(4, '0')}`,
    nascimento: `201${n}-0${n}-1${n}`,
    logradouro: `Rua QA AUTO ${tag}`,
    numero: String(100 + n),
    bairro: `Bairro QA AUTO ${tag}`,
    cep: '69200-000',
    cidade: 'Borba',
  };
});

/** Responsável novo, que será vinculado a dois alunos. */
export const RESPONSAVEL_VINCULO = {
  nome: `QA AUTO Responsavel ${TAG}VINC`,
  cpf: formatarCpf(cpfCompleto('590000001')),
  telefone: '(92) 90000-9999',
  email: 'qa.responsavel@example.invalid',
  nascimento: '1987-07-07',
  logradouro: 'Rua QA AUTO VINC',
  numero: '999',
  cep: '69200-000',
  cidade: 'Borba',
};

/** Unidade nova (ativa), com turmas em 2026 e 2027. */
export const UNIDADE = {
  nome: `QA AUTO Unidade ${TAG}`,
  tipo: 'EMEF',
  zona: 'Urbana',
  diretor: 'QA AUTO Diretor AIR',
  inep: '25000001',
  email: 'qa.responsavel@example.invalid',
  logradouro: 'Rua QA AUTO Unidade AIR',
  numero: '100',
  cep: '69200-000',
  cidade: 'Borba',
  serie: '1º ano',
  turno: 'Matutino',
  capacidade: 25,
  anoMatricula: '2026',
  anoRematricula: '2027',
};

/** Unidade de destino das transferências (a escola que já existe). */
export const UNIDADE_DESTINO = 'Escola da silva de teste';
