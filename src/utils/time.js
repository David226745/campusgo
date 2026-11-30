// Opening hours, delivery slots and date formatting.
//
// Store hours are campus hours (Asia/Beirut), whatever the time zone of the phone.
// The same opening rule runs on the server (public.is_store_open in
// supabase/migrations/20261117_revenue_and_open_mode.sql), which refuses orders
// for a closed store.

export const CAMPUS_TIME_ZONE = 'Asia/Beirut';
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Labels for store open modes. Linked to AdminStoresScreen and AdminStoreFormScreen. */
export const OPEN_MODES = {
  auto: 'Opening hours',
  always_open: 'Always open',
  always_closed: 'Always closed',
};

/** Current clock used for open-status refreshes. Linked to HomeScreen. */
export function getNow() {
  return new Date();
}

/** Converts "HH:MM" to minutes since midnight. Linked to AdminStoreFormScreen and slot checks. */
export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Campus weekday + minutes since midnight (Asia/Beirut). Helper for isStoreOpen and getSlotState. */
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

/** Today's campus date as YYYY-MM-DD. Linked to AdminRevenueScreen. */
export function campusToday(now = getNow()) {
  try {
    // en-CA formats dates as YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', { timeZone: CAMPUS_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}

/** Minutes since midnight on campus. Helper for nextAvailableSlot. */
export function minutesOfDay(date) {
  return campusClock(date).minutes;
}

/** Returns whether the store takes orders now. Linked to HomeScreen, CheckoutScreen, CartScreen, StoreMenuScreen. */
export function isStoreOpen(store, now = getNow()) {
  if (!store) return false;
  if (store.openMode === 'always_open') return true;
  if (store.openMode === 'always_closed') return false;
  const { day, minutes } = campusClock(now);
  if (!store.openDays.includes(day)) return false;
  return minutes >= toMinutes(store.open) && minutes < toMinutes(store.close);
}

/** Short hours label for a store card. Linked to HomeScreen, StoreMenuScreen, AdminStoresScreen. */
export function storeHoursLabel(store) {
  if (store.openMode === 'always_open') return 'Always open';
  if (store.openMode === 'always_closed') return 'Closed for now';
  const days = store.openDays;
  const range = `${DAY_NAMES[days[0]]}–${DAY_NAMES[days[days.length - 1]]}`;
  return `${range} · ${store.open}–${store.close}`;
}

/** Formats a delivery slot as "start–end". Linked to HomeScreen and CheckoutScreen. */
export function slotLabel(slot) {
  return `${slot.start}–${slot.end}`;
}

/** Whether a delivery slot can still be chosen. Linked to CheckoutScreen. */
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

/** First delivery slot still reachable today (~10 min prep). Linked to HomeScreen. */
export function nextAvailableSlot(slots, now = getNow()) {
  const nowM = minutesOfDay(now);
  return slots.find((s) => toMinutes(s.start) - nowM >= 10) || null;
}

/** Formats an ISO time as HH:MM:SS. Linked to OrderTrackingScreen. */
export function formatTime(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Formats an ISO datetime for lists and tickets. Linked to OrdersScreen, WalletScreen, OrderTrackingScreen. */
export function formatDate(iso) {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
