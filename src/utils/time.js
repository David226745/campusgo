import config from '../config';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Current time, optionally overridden by the demo clock in config.js
export function getNow() {
  const d = new Date();
  if (config.DEMO_TIME) {
    const [h, m] = config.DEMO_TIME.split(':').map(Number);
    d.setHours(h, m, 0, 0);
  }
  if (config.DEMO_DAY !== null && config.DEMO_DAY !== undefined) {
    d.setDate(d.getDate() + (config.DEMO_DAY - d.getDay()));
  }
  return d;
}

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

export function isStoreOpen(store, now = getNow()) {
  if (!store.openDays.includes(now.getDay())) return false;
  const m = minutesOfDay(now);
  return m >= toMinutes(store.open) && m < toMinutes(store.close);
}

export function storeHoursLabel(store) {
  const days = store.openDays;
  const range = `${DAY_NAMES[days[0]]}–${DAY_NAMES[days[days.length - 1]]}`;
  return `${range} · ${store.open}–${store.close}`;
}

export function slotLabel(slot) {
  return `${slot.start}–${slot.end}`;
}

// Decide whether a delivery slot can still be chosen for a given store.
export function getSlotState(slot, store, now = getNow()) {
  const nowM = minutesOfDay(now);
  const start = toMinutes(slot.start);
  const prep = store ? store.prepTime : 0;

  if (store && !store.openDays.includes(now.getDay())) {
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

// "12:04:37" — seconds shown because the simulated steps are only a few seconds apart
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
