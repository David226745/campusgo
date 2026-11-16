// Unit tests for the store opening rule and the revenue date helpers.
// Run: npm test   (uses Node's built-in test runner, no extra packages)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campusClock, campusToday, getSlotState, isStoreOpen, storeHoursLabel } from '../src/utils/time.js';
import { dayLabel, monthLabel, monthStart, shiftDay, shiftMonth } from '../src/utils/revenue.js';

// Monday to Friday, 08:00–16:00 (campus time)
const store = { id: 's', name: 'Cafe', openDays: [1, 2, 3, 4, 5], open: '08:00', close: '16:00', prepTime: 10, openMode: 'auto' };
// Times are given in UTC; Beirut is UTC+2 in winter (November) and UTC+3 in summer.
const at = (iso) => new Date(iso);

test('campus clock uses Beirut time, not the device time zone', () => {
  assert.deepEqual(campusClock(at('2026-11-16T10:30:00Z')), { day: 1, minutes: 12 * 60 + 30 }); // Mon 12:30 Beirut
  assert.deepEqual(campusClock(at('2026-11-15T22:30:00Z')), { day: 1, minutes: 30 }); // Sun 22:30 UTC = Mon 00:30 Beirut
  assert.deepEqual(campusClock(at('2026-07-15T05:00:00Z')), { day: 3, minutes: 8 * 60 }); // summer time: UTC+3
});

test('auto: open on open days between opening and closing time', () => {
  assert.equal(isStoreOpen(store, at('2026-11-16T10:00:00Z')), true); // Mon 12:00
  assert.equal(isStoreOpen(store, at('2026-11-16T06:00:00Z')), true); // Mon 08:00 exactly
  assert.equal(isStoreOpen(store, at('2026-11-16T05:59:00Z')), false); // Mon 07:59
  assert.equal(isStoreOpen(store, at('2026-11-16T14:00:00Z')), false); // Mon 16:00 exactly = closed
  assert.equal(isStoreOpen(store, at('2026-11-16T13:59:00Z')), true); // Mon 15:59
  assert.equal(isStoreOpen(store, at('2026-11-15T10:00:00Z')), false); // Sunday
  assert.equal(isStoreOpen(store, at('2026-11-21T10:00:00Z')), false); // Saturday
});

test('auto is the default when openMode is missing (stores from before the migration)', () => {
  const old = { ...store, openMode: undefined };
  assert.equal(isStoreOpen(old, at('2026-11-16T10:00:00Z')), true);
  assert.equal(isStoreOpen(old, at('2026-11-15T10:00:00Z')), false);
});

test('always_open ignores days and hours', () => {
  const s = { ...store, openMode: 'always_open' };
  assert.equal(isStoreOpen(s, at('2026-11-15T21:00:00Z')), true); // Sunday 23:00
  assert.equal(isStoreOpen(s, at('2026-11-17T01:00:00Z')), true); // Tue 03:00
  assert.equal(storeHoursLabel(s), 'Always open');
});

test('always_closed is closed even during opening hours', () => {
  const s = { ...store, openMode: 'always_closed' };
  assert.equal(isStoreOpen(s, at('2026-11-16T10:00:00Z')), false);
  assert.equal(storeHoursLabel(s), 'Closed for now');
});

test('no store means closed', () => {
  assert.equal(isStoreOpen(null), false);
});

test('delivery slots follow the open mode', () => {
  const slot = { start: '09:00', end: '09:30' };
  const night = at('2026-11-15T21:00:00Z'); // Sunday 23:00 Beirut
  assert.equal(getSlotState(slot, store, night).disabled, true);
  assert.equal(getSlotState(slot, { ...store, openMode: 'always_open' }, night).disabled, false);
  assert.equal(getSlotState(slot, { ...store, openMode: 'always_closed' }, at('2026-11-16T05:00:00Z')).disabled, true);
  // auto, Monday 07:00: the 09:00 slot can still be chosen
  assert.equal(getSlotState(slot, store, at('2026-11-16T05:00:00Z')).disabled, false);
});

test('campusToday gives the Beirut date', () => {
  assert.equal(campusToday(at('2026-11-16T10:00:00Z')), '2026-11-16');
  assert.equal(campusToday(at('2026-11-16T22:30:00Z')), '2026-11-17'); // already the next day in Beirut
});

test('revenue date helpers', () => {
  assert.equal(shiftDay('2026-11-30', 1), '2026-12-01');
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDay('2028-03-01', -1), '2028-02-29'); // leap year
  assert.equal(shiftMonth('2026-11-16', -1), '2026-10-01');
  assert.equal(shiftMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-01-15', -1), '2025-12-01');
  assert.equal(monthStart('2026-11-16'), '2026-11-01');
  assert.equal(dayLabel('2026-11-16'), 'Mon 16 Nov 2026');
  assert.equal(monthLabel('2026-11-16'), 'November 2026');
});
