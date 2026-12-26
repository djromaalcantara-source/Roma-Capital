export const FORTALEZA_TZ = 'America/Fortaleza';

/** Returns today's calendar date in America/Fortaleza strictly as YYYY-MM-DD (no UTC shift). */
export function getTodayFortaleza(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: FORTALEZA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(new Date());
  const year = parts.find((p) => p.type === 'year')?.value ?? '2027';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthFortaleza(): string {
  return getTodayFortaleza().slice(0, 7);
}

export function daysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split('-').map(Number);
  return { year: y || 2027, month: m || 1 };
}

export function formatMonthKey(year: number, month1To12: number): string {
  return `${year}-${pad2(month1To12)}`;
}

export function shiftMonth(ym: string, delta: number): string {
  const { year, month } = parseMonth(ym);
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return formatMonthKey(nextYear, nextMonth);
}

export function prevMonth(ym: string): string {
  return shiftMonth(ym, -1);
}

export function nextMonth(ym: string): string {
  return shiftMonth(ym, 1);
}

export function monthCompact(ym: string): string {
  return ym.replace('-', '');
}

/** Clamps a fixed day (1..31) to the last day of the given YYYY-MM month, returning YYYY-MM-DD. */
export function buildClampedDate(ym: string, desiredDay: number): string {
  const { year, month } = parseMonth(ym);
  const maxDay = daysInMonth(year, month);
  const clamped = Math.max(1, Math.min(Math.floor(desiredDay), maxDay));
  return `${year}-${pad2(month)}-${pad2(clamped)}`;
}

/**
 * Computes the closing date (YYYY-MM-DD) for an invoice due in `dueMonth` (YYYY-MM).
 * If dueDay < closingDay, the closing happens in the previous month.
 */
export function computeInvoiceClosingDate(dueMonth: string, closingDay: number, dueDay: number): string {
  const closingMonth = dueDay < closingDay ? prevMonth(dueMonth) : dueMonth;
  return buildClampedDate(closingMonth, closingDay);
}

/** Given today's date (YYYY-MM-DD), calculates the next upcoming due date for a card. */
export function computeNextCardDates(
  today: string,
  closingDay: number,
  dueDay: number
): { nextDueDate: string; nextClosingDate: string; dueMonth: string } {
  const currentYm = today.slice(0, 7);
  let candidateMonth = currentYm;
  let dueDate = buildClampedDate(candidateMonth, dueDay);
  if (dueDate < today) {
    candidateMonth = nextMonth(currentYm);
    dueDate = buildClampedDate(candidateMonth, dueDay);
  }
  const closingDate = computeInvoiceClosingDate(candidateMonth, closingDay, dueDay);
  return {
    nextDueDate: dueDate,
    nextClosingDate: closingDate,
    dueMonth: candidateMonth,
  };
}

/** Lists all months inclusive between startYm and endYm (YYYY-MM). */
export function listMonthsBetween(startYm: string, endYm: string): string[] {
  if (startYm > endYm) return [];
  const result: string[] = [];
  let cursor = startYm;
  let guard = 0;
  while (cursor <= endYm && guard < 240) {
    result.push(cursor);
    cursor = nextMonth(cursor);
    guard += 1;
  }
  return result;
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function formatMonthLabel(ym: string): string {
  const { year, month } = parseMonth(ym);
  const name = MONTH_NAMES_PT[month - 1] ?? '';
  return `${name} de ${year}`;
}

export function formatMonthShort(ym: string): string {
  const { year, month } = parseMonth(ym);
  const name = MONTH_SHORT_PT[month - 1] ?? '';
  return `${name}/${String(year).slice(-2)}`;
}

export function formatMonthNameOnly(month1To12: number): string {
  return MONTH_NAMES_PT[month1To12 - 1] ?? '';
}

export function formatMonthShortOnly(month1To12: number): string {
  return MONTH_SHORT_PT[month1To12 - 1] ?? '';
}

/** Formats YYYY-MM-DD strictly as DD/MM/YYYY without timezone conversion. */
export function formatDateBR(dateStr: string): string {
  if (!dateStr || dateStr.length !== 10) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

/** Formats YYYY-MM-DD strictly as DD/MM without timezone conversion. */
export function formatDayMonthBR(dateStr: string): string {
  if (!dateStr || dateStr.length !== 10) return '';
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function compareDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  return d <= daysInMonth(y, m);
}
