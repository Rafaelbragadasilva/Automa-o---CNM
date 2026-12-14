/**
 * Geracao e validacao de CPF sintetico.
 *
 * Os digitos verificadores sao calculados de verdade, para que o CPF passe
 * na validacao do produto, mas a base e derivada de um contador/timestamp:
 * nao corresponde a nenhuma pessoa real.
 */

/** Digitos verificadores de um CPF a partir dos 9 primeiros digitos. */
export function cpfCheckDigits(base9: string): string {
  const base = base9.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += (base[i] ?? 0) * (10 - i);
  const d1 = sum % 11 < 2 ? 0 : 11 - (sum % 11);

  const withD1 = [...base, d1];
  sum = 0;
  for (let i = 0; i < 10; i++) sum += (withD1[i] ?? 0) * (11 - i);
  const d2 = sum % 11 < 2 ? 0 : 11 - (sum % 11);

  return `${d1}${d2}`;
}

/** CPF completo (11 digitos) a partir dos 9 primeiros. */
export function makeCpf(base9: string): string {
  return base9 + cpfCheckDigits(base9);
}

/** Formata no padrao do produto: 000.000.000-00 */
export function formatCpf(cpf: string): string {
  const s = cpf.replace(/\D/g, '').padStart(11, '0');
  return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9, 11)}`;
}

export function isValidCpf(cpf: string): boolean {
  const s = cpf.replace(/\D/g, '');
  if (s.length !== 11 || /^(\d)\1{10}$/.test(s)) return false;
  return cpfCheckDigits(s.slice(0, 9)) === s.slice(9);
}

/** Telefone BR no formato do produto: (92) 90000-0000 */
export function makePhone(ddd = '92', num = '900000000'): string {
  return `(${ddd}) ${num.slice(0, 5)}-${num.slice(5)}`;
}
