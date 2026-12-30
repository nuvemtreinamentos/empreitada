const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

export function maskPhone(value: string): string {
  const d = digits(value, 11);
  if (d.length <= 2) return d && `(${d}`;
  const split = d.length > 10 ? 7 : 6;
  const rest = d.slice(split);
  return `(${d.slice(0, 2)}) ${d.slice(2, split)}${rest && `-${rest}`}`;
}

export const maskCpf = (value: string): string =>
  digits(value, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');

export const maskCnpj = (value: string): string =>
  digits(value, 14)
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');

export const formatBRL = (value: number): string =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

/** Currency typed as cents, so the field stays formatted while the user types. */
export function parseCurrencyInput(value: string): number | '' {
  const d = digits(value, 13);
  return d ? Number(d) / 100 : '';
}
