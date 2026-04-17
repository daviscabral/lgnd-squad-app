export function maskCpf(cpf: string): string {
  const digits = cpf.replace(/\D/g, '');

  if (digits.length < 2) return cpf;

  const visibleDigits = digits.slice(-2);
  const maskedPrefix = '*'.repeat(digits.length - 2);

  return `${maskedPrefix}${visibleDigits}`;
}
