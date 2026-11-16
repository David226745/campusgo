// Opening hours, delivery slots and date formatting.
//
// Store hours are campus hours (Asia/Beirut), whatever the time zone of the phone.
// The same opening rule runs on the server (public.is_store_open in
// supabase/migrations/20261117_revenue_and_open_mode.sql), which refuses orders
// for a closed store.

export const CAMPUS_TIME_ZONE = 'Asia/Beirut';
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Open modes of a store (stores.open_mode)
export const OPEN_MODES = {
  auto: 'Opening hours',
  always_open: 'Always open',
  always_closed: 'Always closed',
};

export function getNow() {
  return new Date();
}

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// Day of the week (0 = Sunday) and minutes since midnight on campus at `date`
let campusFormat;
export function campusClock(date) {
  try {
    campusFormat =
      campusFormat ||
      new Intl.DateTimeFormat('en-US', { timeZone: CAMPUS_TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const parts = Object.fromEntries(campusFormat.formatToParts(date).map((p) => [p.type, p.value]));
    return { day: DAY_NAMES.indexOf(parts.weekday), minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute) };
  } catch {
    // time zones not supported on this device: use its own clock
    return { day: date.getDay(), minutes: date.getHours() * 60 + date.getMinutes() };
  }
}

// Today's date on campus, e.g. '2026-11-16'
export function campusToday(now = getNow()) {
  try {
    // en-CA formats dates as YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', { timeZone: CAMPUS_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}

export function minutesOfDay(date) {
  return campusClock(date).minutes;
}

/**
 * The one rule that decides whether a store takes orders.
 *   always_open   -> open at any time (for testing)
 *   always_closed -> closed
 *   auto          -> open on its open days, between its opening and closing time
 */
export function isStoreOpen(store, now = getNow()) {
  if (!store) return false;
  if (store.openMode === 'always_open') return true;
  if (store.openMode === 'always_closed') return false;
  const { day, minutes } = campusClock(now);
  if (!store.openDays.includes(day)) return false;
  return minutes >= toMinutes(store.open) && minutes < toMinutes(store.close);
}

export function storeHoursLabel(store) {
  if (store.openMode === 'always_open') return 'Always open';
  if (store.openMode === 'always_closed') return 'Closed for now';
  const days = store.openDays;
  const range = `${DAY_NAMES[days[0]]}–${DAY_NAMES[days[days.length - 1]]}`;
  return `${range} · ${store.open}–${store.close}`;
}

export function slotLabel(slot) {
  return `${slot.start}–${slot.end}`;
}

// Decide whether a delivery slot can still be chosen for a given store.
export function getSlotState(slot, store, now = getNow()) {
  if (store?.openMode === 'always_open') return { disabled: false, reason: '' }; // testing: any slot, any hour
  if (store?.openMode === 'always_closed') return { disabled: true, reason: 'Store closed' };

  const { day, minutes: nowM } = campusClock(now);
  const start = toMinutes(slot.start);
  const prep = store ? store.prepTime : 0;

  if (store && !store.openDays.includes(day)) {
    return { disabled: true, reason: 'Store closed today' };
  }
  if (start <= nowM) return { disabled: true, reason: 'Passed' };
  if (start - nowM < prep) return { disabled: true, reason: `Needs ${prep} min prep` };
  if (store && (start < toMinutes(store.open) || start >= toMinutes(store.close))) {
    return { disabled: true, reason: 'Store closed' };
  }
  return { disabled: false, reason: '' };
}

// First slot that is still reachable today (assuming ~10 min of preparation).
export function nextAvailableSlot(slots, now = getNow()) {
  const nowM = minutesOfDay(now);
  return slots.find((s) => toMinutes(s.start) - nowM >= 10) || null;
}

// "12:04:37"
export function formatTime(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatDate(iso) {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
