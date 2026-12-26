export function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? roundCents(value) : 0;
  return brlFormatter.format(safe);
}

export function formatBRLSigned(value: number, sign: '+' | '-' | 'auto' = 'auto'): string {
  const abs = formatBRL(Math.abs(value));
  if (sign === '+') return `+ ${abs}`;
  if (sign === '-') return `- ${abs}`;
  if (value > 0) return `+ ${abs}`;
  if (value < 0) return `- ${abs}`;
  return abs;
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals).replace('.', ',')}%`;
}

/**
 * Parses Brazilian or international currency strings safely.
 * Examples: "1.234,56" -> 1234.56 | "1234,56" -> 1234.56 | "1234.56" -> 1234.56 | "R$ 45,90" -> 45.9
 */
export function parseBRLInput(raw: string): number | null {
  const trimmed = raw.replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!trimmed) return null;

  let normalized = trimmed;
  const hasComma = trimmed.includes(',');
  const hasDot = trimmed.includes('.');

  if (hasComma && hasDot) {
    // Whichever appears last is the decimal separator
    if (trimmed.lastIndexOf(',') > trimmed.lastIndexOf('.')) {
      normalized = trimmed.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = trimmed.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = trimmed.replace(',', '.');
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return roundCents(num);
}

export function formatInputNumber(value: number): string {
  if (!Number.isFinite(value)) return '';
  return value.toFixed(2).replace('.', ',');
}

export function slugifyId(prefix: string, raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${prefix}_${clean || 'item'}`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
