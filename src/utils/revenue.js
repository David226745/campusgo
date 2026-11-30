// Date helpers for AdminRevenueScreen (day/month navigation).

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** Moves a campus day by N days. Linked to AdminRevenueScreen prev/next day. */
export function shiftDay(iso, days) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** Moves to the first day of another month. Linked to AdminRevenueScreen month picker. */
export function shiftMonth(iso, months) {
  const d = parse(iso);
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1)));
}

/** First day of that month. Linked to month revenue RPC. */
export const monthStart = (iso) => shiftMonth(iso, 0);

/** Readable day title, e.g. "Mon 16 Nov 2026". Linked to AdminRevenueScreen. */
export function dayLabel(iso) {
  const d = parse(iso);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

/** Readable month title, e.g. "November 2026". Linked to AdminRevenueScreen. */
export function monthLabel(iso) {
  const d = parse(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Short day label for charts, e.g. "Mon 16". Linked to AdminRevenueScreen. */
export function shortDayLabel(iso) {
  const d = parse(iso);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
}
