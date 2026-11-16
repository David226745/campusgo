// Date helpers for the admin revenue report.
// Dates are plain 'YYYY-MM-DD' strings for campus days (Asia/Beirut), the same days
// the server groups by (public.campus_day in the revenue migration).
// Today's campus date comes from campusToday() in time.js.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

// '2026-11-16' + 1 -> '2026-11-17'
export function shiftDay(iso, days) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

// First day of the month, moved by `months`: ('2026-11-16', -1) -> '2026-10-01'
export function shiftMonth(iso, months) {
  const d = parse(iso);
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1)));
}

export const monthStart = (iso) => shiftMonth(iso, 0);

// 'Mon 16 Nov 2026'
export function dayLabel(iso) {
  const d = parse(iso);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

// 'November 2026'
export function monthLabel(iso) {
  const d = parse(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// 'Mon 16'
export function shortDayLabel(iso) {
  const d = parse(iso);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
}
