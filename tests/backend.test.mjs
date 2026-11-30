/**
 * CampusGo – end-to-end test of the Supabase backend.
 *
 * Runs every scenario through the same API the app uses (publishable key + sign-in),
 * with two students (like two teammates on two phones) and the admin.
 * It creates its own test accounts and data, and removes them at the end.
 *
 *   npm run test:backend
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { campusToday } from '../src/utils/time.js';

// ---------- settings (read from the app's .env) ----------
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(root, '.env'), 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const URL = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const ADMIN = { email: 'admin@ua.edu.lb', password: 'admin1234' }; // demo admin (seed data)

// Each test client gets its own session key: several clients run in this one process,
// and with a shared key, signing out one of them would sign out the others.
let clientCount = 0;
const client = () =>
  createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: `campusgo-test-${++clientCount}` } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = Date.now().toString().slice(-6); // makes test emails / IDs unique
const testStudent = (n) => ({
  email: `test.${run}.${n}@ua.edu.lb`,
  password: `pass${run}1`,
  fullName: `Test Student ${n}`,
  studentId: `9${run}${n}`.slice(0, 8).padEnd(8, '0'),
  faculty: 'Engineering',
  phone: '71000000',
});

// ---------- tiny test framework ----------
let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push({ name, error: e.message });
    console.log(`  ✗ ${name}\n      ${e.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
// The call must fail, with an error message containing `part`
async function refused(promise, part) {
  const { error, data } = await promise;
  assert(error, `expected an error containing "${part}", but it succeeded (${JSON.stringify(data)?.slice(0, 120)})`);
  if (part) assert(error.message.toLowerCase().includes(part.toLowerCase()), `wrong error: "${error.message}" (expected "${part}")`);
}
// The call must succeed; returns its data
async function ok(promise) {
  const { error, data } = await promise;
  if (error) throw new Error(error.message);
  return data;
}
const section = (title) => console.log(`\n${title}`);

// ---------- helpers ----------
async function signUp(c, s) {
  return c.rpc('register_user', {
    p_email: s.email,
    p_password: s.password,
    p_full_name: s.fullName,
    p_student_id: s.studentId,
    p_faculty: s.faculty,
    p_phone: s.phone,
  });
}
async function signIn(c, email, password) {
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in ${email}: ${error.message}`);
  return data.user;
}
const stockOf = async (c, id) => (await ok(c.from('products').select('stock').eq('id', id).single())).stock;
const balanceOf = async (c, userId) => Number((await ok(c.from('profiles').select('wallet_balance').eq('id', userId).single())).wallet_balance);
const line = (product, qty, unitPrice = product.price) => ({
  key: `${product.id}|`,
  productId: product.id,
  name: product.name,
  emoji: '🧪',
  details: '',
  unitPrice: Number(unitPrice),
  qty,
});
const order = (c, storeId, items, payment = 'wallet') =>
  c.rpc('place_order', { p_store_id: storeId, p_items: items, p_building: 'Building B', p_room: 'B2.4', p_slot: '15:45–16:00', p_payment: payment });

// ======================================================================
const guest = client(); // not signed in
const a = client(); // student A (you)
const b = client(); // student B (your teammate)
const admin = client();
const A = testStudent(1);
const B = testStudent(2);
let userA;
let userB;
const TEST_STORE = `test-store-${run}`;
const createdUsers = [];

console.log(`CampusGo backend test – ${URL}`);

section('1. Sign-up');
await test('rejects an email that is not @ua.edu.lb', () => refused(signUp(guest, { ...A, email: `x${run}@gmail.com` }), 'ua.edu.lb'));
await test('rejects a short password', () => refused(signUp(guest, { ...A, password: 'abc1' }), 'at least 8'));
await test('rejects a password without a number', () => refused(signUp(guest, { ...A, password: 'abcdefghij' }), 'number'));
await test('rejects an ID that is not 8 digits', () => refused(signUp(guest, { ...A, studentId: '123' }), '8 digits'));
await test('rejects an invalid phone number', () => refused(signUp(guest, { ...A, phone: '12' }), 'Lebanese'));
await test('creates student A', async () => {
  await ok(signUp(guest, A));
  createdUsers.push(A.email);
});
await test('creates student B (teammate)', async () => {
  await ok(signUp(guest, B));
  createdUsers.push(B.email);
});
await test('rejects the same email twice', () => refused(signUp(guest, { ...A, studentId: '88888888' }), 'already exists'));
await test('rejects the same student ID twice', () => refused(signUp(guest, { ...A, email: `other.${run}@ua.edu.lb` }), 'already registered'));

section('2. Sign-in');
await test('rejects a wrong password', async () => {
  const { error } = await client().auth.signInWithPassword({ email: A.email, password: 'wrongpass1' });
  assert(error, 'wrong password was accepted');
});
await test('student A signs in', async () => {
  userA = await signIn(a, A.email, A.password);
});
await test('student B signs in', async () => {
  userB = await signIn(b, B.email, B.password);
});
await test('admin signs in', () => signIn(admin, ADMIN.email, ADMIN.password));
await test('new account has a profile, $20 and a welcome credit', async () => {
  const p = await ok(a.from('profiles').select('*').eq('id', userA.id).single());
  assert(p.full_name === A.fullName && p.role === 'student', `profile: ${JSON.stringify(p)}`);
  assert(Number(p.wallet_balance) === 20, `balance ${p.wallet_balance}`);
  const tx = await ok(a.from('wallet_transactions').select('*').eq('user_id', userA.id));
  assert(tx.length === 1 && tx[0].label === 'Welcome credit', `transactions: ${tx.length}`);
});

section('3. Catalog (shared by everyone)');
let products;
await test('a signed-out visitor can read stores, products and settings', async () => {
  const stores = await ok(guest.from('stores').select('*'));
  products = await ok(guest.from('products').select('*'));
  const settings = await ok(guest.from('settings').select('*'));
  assert(stores.length >= 4, `stores: ${stores.length}`);
  assert(products.length >= 28, `products: ${products.length}`);
  const keys = settings.map((s) => s.key);
  for (const k of ['printPrices', 'faculties', 'heroImage']) assert(keys.includes(k), `missing setting ${k}`);
});
await test('buildings and delivery slots are available', async () => {
  // the 7 campus buildings on the map (A, B, C, D, G, H, K) + the Green Field; E and F were removed
  const places = await ok(guest.from('buildings').select('id, description').order('id'));
  assert(places.map((p) => p.id).join() === 'A,B,C,D,G,GF,H,K,X', `buildings: ${places.map((p) => p.id)}`);
  const desc = Object.fromEntries(places.map((p) => [p.id, p.description]));
  assert(desc.A === 'Admission building' && desc.B === 'Nursing building' && desc.C === 'Engineering building' && desc.D === 'Engineering building', JSON.stringify(desc));
  assert(desc.G === 'Business building' && desc.H === 'Sports Science building' && desc.K === 'Main building', JSON.stringify(desc));
  assert((await ok(guest.from('delivery_slots').select('*'))).length === 6, 'slots');
});
await test('a signed-out visitor cannot see accounts, orders, wallets or carts', async () => {
  for (const t of ['profiles', 'orders', 'wallet_transactions', 'carts', 'saved_locations']) {
    const rows = await ok(guest.from(t).select('*'));
    assert(rows.length === 0, `${t} visible to a visitor (${rows.length} rows)`);
  }
});
await test('a signed-out visitor cannot change the catalog', async () => {
  await refused(guest.from('stores').insert({ id: `hack-${run}`, name: 'Hack', category: 'X' }));
  const rows = await ok(guest.from('products').update({ stock: 999 }).eq('id', 'p17').select());
  assert(rows.length === 0, 'stock changed by a visitor');
});

section('4. Admin: stores, products, couriers');
await test('admin creates a test store', () =>
  ok(admin.from('stores').insert({ id: TEST_STORE, name: `Test Store ${run}`, category: 'Test', open_days: [0, 1, 2, 3, 4, 5, 6], open: '00:00', close: '23:59', open_mode: 'always_open' })));
await test('admin creates test products', () =>
  ok(
    admin.from('products').insert([
      { id: `${TEST_STORE}-cheap`, store_id: TEST_STORE, category: 'Test', name: 'Cheap item', price: 1, stock: 10 },
      { id: `${TEST_STORE}-pricey`, store_id: TEST_STORE, category: 'Test', name: 'Pricey item', price: 30, stock: 5 },
      { id: `${TEST_STORE}-last`, store_id: TEST_STORE, category: 'Test', name: 'Last item', price: 3, stock: 1 },
    ])
  ));
await test('admin edits a product quantity', async () => {
  await ok(admin.from('products').update({ stock: 8 }).eq('id', `${TEST_STORE}-cheap`));
  assert((await stockOf(guest, `${TEST_STORE}-cheap`)) === 8, 'stock not saved');
});
await test('the new store and products are visible to the students', async () => {
  const rows = await ok(b.from('products').select('id').eq('store_id', TEST_STORE));
  assert(rows.length === 3, `B sees ${rows.length} products`);
});
await test('a quantity cannot be negative', () => refused(admin.from('products').update({ stock: -1 }).eq('id', `${TEST_STORE}-cheap`), 'check'));
await test('the Printing Office cannot be deleted', async () => {
  const rows = await ok(admin.from('stores').delete().eq('id', 'printing').select());
  assert(rows.length === 0, 'printing store was deleted');
});
await test('admin adds and removes a courier', async () => {
  await ok(admin.from('couriers').insert({ name: `Test Courier ${run}` }));
  assert((await ok(a.from('couriers').select('*').eq('name', `Test Courier ${run}`))).length === 1, 'courier not visible');
  await ok(admin.from('couriers').delete().eq('name', `Test Courier ${run}`));
});
const cheap = { id: `${TEST_STORE}-cheap`, name: 'Cheap item', price: 1 };
const pricey = { id: `${TEST_STORE}-pricey`, name: 'Pricey item', price: 30 };
const last = { id: `${TEST_STORE}-last`, name: 'Last item', price: 3 };

section('5. Students cannot do admin things');
await test('student cannot add a store', () => refused(a.from('stores').insert({ id: `hack2-${run}`, name: 'Hack', category: 'X' })));
await test('student cannot change a quantity', async () => {
  const rows = await ok(a.from('products').update({ stock: 999 }).eq('id', cheap.id).select());
  assert(rows.length === 0, 'student changed the stock');
});
await test('student cannot delete a product', async () => {
  const rows = await ok(a.from('products').delete().eq('id', cheap.id).select());
  assert(rows.length === 0, 'student deleted a product');
});
await test('student cannot add a courier', () => refused(a.from('couriers').insert({ name: 'Hacker' })));
await test('student cannot create accounts', () =>
  refused(a.rpc('admin_create_user', { p_email: `h${run}@ua.edu.lb`, p_password: 'pass12345', p_full_name: 'Hack Er', p_student_id: '77777777', p_faculty: 'Business', p_phone: '71000000', p_role: 'admin' }), 'Only an admin'));
await test('student cannot reset the catalog', () => refused(a.rpc('reset_catalog'), 'Only an admin'));
await test('student cannot delete accounts', () => refused(a.rpc('admin_delete_user', { p_user_id: userB.id }), 'Only an admin'));

section('6. Profile and privacy');
await test('student edits name, faculty and phone', async () => {
  await ok(a.from('profiles').update({ full_name: 'Test Student One', faculty: 'Business', phone: '76000000' }).eq('id', userA.id));
  const p = await ok(a.from('profiles').select('full_name, faculty').eq('id', userA.id).single());
  assert(p.full_name === 'Test Student One' && p.faculty === 'Business', 'not saved');
});
await test('dark mode is saved with the account', async () => {
  await ok(a.from('profiles').update({ dark_mode: true }).eq('id', userA.id));
  assert((await ok(a.from('profiles').select('dark_mode').eq('id', userA.id).single())).dark_mode === true, 'not saved');
});
await test('student cannot give themselves money', () => refused(a.from('profiles').update({ wallet_balance: 1000 }).eq('id', userA.id), 'only change'));
await test('student cannot make themselves admin', () => refused(a.from('profiles').update({ role: 'admin' }).eq('id', userA.id), 'only change'));
await test('student cannot change their email or ID', () => refused(a.from('profiles').update({ student_id: '11111111' }).eq('id', userA.id), 'only change'));
await test("student B cannot see or edit student A's profile", async () => {
  assert((await ok(b.from('profiles').select('*').eq('id', userA.id))).length === 0, 'B sees A');
  const rows = await ok(b.from('profiles').update({ full_name: 'Hacked' }).eq('id', userA.id).select());
  assert(rows.length === 0, 'B edited A');
});
await test('admin sees all accounts', async () => {
  const rows = await ok(admin.from('profiles').select('email'));
  const emails = rows.map((r) => r.email);
  assert(emails.includes(A.email) && emails.includes(B.email), 'test accounts missing');
});

section('7. Cart (saved online)');
await test('student A saves a cart', () =>
  ok(a.from('carts').upsert({ user_id: userA.id, store_id: TEST_STORE, items: [line(cheap, 2)] })));
await test('the cart is there after signing in again (another phone)', async () => {
  const other = client();
  await signIn(other, A.email, A.password);
  const row = await ok(other.from('carts').select('*').eq('user_id', userA.id).single());
  assert(row.items.length === 1 && row.items[0].qty === 2, `cart: ${JSON.stringify(row.items)}`);
  await other.auth.signOut({ scope: 'local' }); // like the app: sign out this phone only
});
await test("student B cannot see student A's cart", async () => {
  assert((await ok(b.from('carts').select('*').eq('user_id', userA.id))).length === 0, 'B sees A’s cart');
});
await test("student B cannot write into student A's cart", () => refused(b.from('carts').upsert({ user_id: userA.id, items: [] })));

section('8. Placing orders');
await test('refuses an order under the $2 minimum', () => refused(order(a, TEST_STORE, [line(cheap, 1)]), 'Minimum order'));
await test('refuses more than the available quantity', () => refused(order(a, TEST_STORE, [line(cheap, 9)]), 'Not enough in stock'));
await test('refuses a wallet payment above the balance', () => refused(order(a, TEST_STORE, [line(pricey, 1)]), 'Insufficient wallet'));
await test('refuses an empty cart', () => refused(order(a, TEST_STORE, []), 'empty'));
await test('refuses a product from another store', () => refused(order(a, 'cafeteria', [line(cheap, 3)]), 'no longer available'));
await test('refuses a negative quantity', () => refused(order(a, TEST_STORE, [line(cheap, -5)]), 'Invalid item'));
await test('refuses an order when signed out', () => refused(order(guest, TEST_STORE, [line(cheap, 3)])));
const orderTo = (room, building = 'Building B') =>
  a.rpc('place_order', { p_store_id: TEST_STORE, p_items: [line(cheap, 3)], p_building: building, p_room: room, p_slot: '15:45–16:00', p_payment: 'cash' });
await test('the list of rooms is shared in the settings', async () => {
  const s = await ok(guest.from('settings').select('value').eq('key', 'rooms').single());
  assert(JSON.stringify(s.value) === JSON.stringify([['1.1', '1.4', '1.5', '1.6', '1.7'], ['2.1', '2.4', '2.5', '2.6', '2.7'], ['3.1', '3.4', '3.5', '3.6', '3.7']]), JSON.stringify(s.value));
});
await test('refuses a room that does not exist (D1.2, 204)', async () => {
  await refused(orderTo('B1.2'), 'Choose a room');
  await refused(orderTo('204'), 'Choose a room');
});
await test('refuses a room of another building (D1.1 in Building B)', () => refused(orderTo('D1.1'), 'Choose a room'));
await test('accepts a room of the building (Building D, room D3.7)', async () => {
  const o = await ok(orderTo('D3.7', 'Building D'));
  assert(o.room === 'D3.7' && o.building === 'Building D', `${o.building} ${o.room}`);
  await ok(a.rpc('cancel_order', { p_order_id: o.id }));
});
let orderA;
await test('places a wallet order: stock and wallet go down, history updated', async () => {
  const before = await stockOf(a, cheap.id);
  orderA = await ok(order(a, TEST_STORE, [line(cheap, 3)]));
  assert(orderA.status === 'Received' && Number(orderA.total) === 3.5, `order: ${orderA.status} ${orderA.total}`);
  assert((await stockOf(a, cheap.id)) === before - 3, 'stock not reduced');
  assert((await balanceOf(a, userA.id)) === 16.5, `balance ${await balanceOf(a, userA.id)}`);
  const tx = await ok(a.from('wallet_transactions').select('*').eq('user_id', userA.id).eq('type', 'debit'));
  assert(tx.length === 1 && Number(tx[0].amount) === 3.5, 'payment not recorded');
});
await test('the teammate sees the new quantity right away (shared database)', async () => {
  assert((await stockOf(b, cheap.id)) === 5, `B sees stock ${await stockOf(b, cheap.id)}`);
});
await test('free delivery from $10', async () => {
  const o = await ok(order(b, TEST_STORE, [line(cheap, 1, 10)], 'cash'));
  assert(Number(o.fee) === 0, `fee ${o.fee}`);
  await ok(b.rpc('cancel_order', { p_order_id: o.id }));
});
await test('a cash order does not touch the wallet', async () => {
  const before = await balanceOf(b, userB.id);
  const o = await ok(order(b, TEST_STORE, [line(cheap, 2)], 'cash'));
  assert((await balanceOf(b, userB.id)) === before, 'wallet changed');
  await ok(b.rpc('cancel_order', { p_order_id: o.id }));
});
await test('a printing job has no stock to check', async () => {
  // the Printing Office follows its opening hours: open it for this test (any time of day), then restore it
  const { open_mode: mode } = await ok(admin.from('stores').select('open_mode').eq('id', 'printing').single());
  await ok(admin.from('stores').update({ open_mode: 'always_open' }).eq('id', 'printing'));
  try {
    const job = { key: 'print-1', productId: 'print-job', name: 'Notes.pdf', details: '10 pages', unitPrice: 2.5, qty: 1 };
    const o = await ok(order(b, 'printing', [job], 'cash'));
    assert(o.service_type === 'printing', `service ${o.service_type}`);
    await ok(b.rpc('cancel_order', { p_order_id: o.id }));
  } finally {
    await ok(admin.from('stores').update({ open_mode: mode }).eq('id', 'printing'));
  }
});
await test('two students ordering the last item at the same time: only one gets it', async () => {
  const [r1, r2] = await Promise.all([order(a, TEST_STORE, [line(last, 1)], 'cash'), order(b, TEST_STORE, [line(last, 1)], 'cash')]);
  const wins = [r1, r2].filter((r) => !r.error);
  assert(wins.length === 1, `${wins.length} orders succeeded`);
  const loser = [r1, r2].find((r) => r.error);
  assert(/Not enough in stock/.test(loser.error.message), `loser error: ${loser.error.message}`);
  assert((await stockOf(a, last.id)) === 0, 'stock should be 0');
});

section('8b. Store open mode (checked by the server too)');
await test('every store has an open mode and a service type', async () => {
  const rows = await ok(guest.from('stores').select('id, open_mode, service_type'));
  assert(rows.every((r) => ['auto', 'always_open', 'always_closed'].includes(r.open_mode)), 'bad open_mode');
  const svc = Object.fromEntries(rows.map((r) => [r.id, r.service_type]));
  assert(svc.cafeteria === 'cafeteria' && svc.coffee === 'cafeteria' && svc.printing === 'printing', JSON.stringify(svc));
});
await test('the old "Always Open Test Shop" was removed', async () => {
  assert((await ok(guest.from('stores').select('id').eq('id', 'test-shop'))).length === 0, 'test shop still there');
  assert((await ok(guest.from('products').select('id').eq('store_id', 'test-shop'))).length === 0, 'test products still there');
});
await test('an unknown open mode is refused', () => refused(admin.from('stores').update({ open_mode: 'sometimes' }).eq('id', TEST_STORE), 'check'));
await test('a student cannot change the open mode', async () => {
  const rows = await ok(a.from('stores').update({ open_mode: 'always_closed' }).eq('id', TEST_STORE).select());
  assert(rows.length === 0, 'student changed the open mode');
});
await test('always_closed: the order is refused, stock and wallet unchanged', async () => {
  await ok(admin.from('stores').update({ open_mode: 'always_closed' }).eq('id', TEST_STORE));
  try {
    const stock = await stockOf(a, cheap.id);
    const balance = await balanceOf(a, userA.id);
    await refused(order(a, TEST_STORE, [line(cheap, 3)]), 'closed right now');
    assert((await stockOf(a, cheap.id)) === stock, 'stock changed');
    assert((await balanceOf(a, userA.id)) === balance, 'wallet changed');
  } finally {
    await ok(admin.from('stores').update({ open_mode: 'always_open' }).eq('id', TEST_STORE));
  }
});
await test('auto: refused on a day the store is closed', async () => {
  const notToday = (new Date().getUTCDay() + 3) % 7; // never today in Beirut, whatever the hour
  await ok(admin.from('stores').update({ open_mode: 'auto', open_days: [notToday] }).eq('id', TEST_STORE));
  try {
    await refused(order(a, TEST_STORE, [line(cheap, 3)], 'cash'), 'closed right now');
  } finally {
    await ok(admin.from('stores').update({ open_mode: 'always_open', open_days: [0, 1, 2, 3, 4, 5, 6] }).eq('id', TEST_STORE));
  }
});
await test('always_open: accepted at any hour', async () => {
  const o = await ok(order(a, TEST_STORE, [line(cheap, 3)], 'cash'));
  await ok(a.rpc('cancel_order', { p_order_id: o.id }));
});
await test('campus days use Beirut time (22:30 UTC is already the next day)', async () => {
  assert((await ok(a.rpc('campus_day', { p_at: '2026-11-16T22:30:00Z' }))) === '2026-11-17', 'wrong campus day');
  assert((await ok(a.rpc('campus_day', { p_at: '2026-11-16T21:30:00Z' }))) === '2026-11-16', 'wrong campus day');
});

section('9. Orders are private');
await test("student B cannot see student A's orders", async () => {
  assert((await ok(b.from('orders').select('*').eq('id', orderA.id))).length === 0, 'B sees A’s order');
});
await test("student B cannot cancel student A's order", () => refused(b.rpc('cancel_order', { p_order_id: orderA.id }), 'not found'));
await test('orders cannot be written directly (only through the server functions)', async () => {
  await refused(a.from('orders').insert({ ...orderA, id: `FAKE${run}` }));
  const rows = await ok(a.from('orders').update({ total: 0 }).eq('id', orderA.id).select());
  assert(rows.length === 0, 'order total changed');
});
await test('admin sees every order', async () => {
  assert((await ok(admin.from('orders').select('id').eq('id', orderA.id))).length === 1, 'admin cannot see the order');
});

section('10. Cancelling and refunds');
await test('cancelling a "Received" order puts the stock back and refunds the wallet', async () => {
  const o = await ok(order(a, TEST_STORE, [line(cheap, 2)]));
  const stock = await stockOf(a, cheap.id);
  const balance = await balanceOf(a, userA.id);
  const c = await ok(a.rpc('cancel_order', { p_order_id: o.id }));
  assert(c.status === 'Cancelled', c.status);
  assert((await stockOf(a, cheap.id)) === stock + 2, 'stock not restored');
  assert((await balanceOf(a, userA.id)) === balance + 2.5, 'not refunded');
});
await test('a cancelled order cannot be cancelled again', async () => {
  const rows = await ok(a.from('orders').select('id').eq('user_id', userA.id).eq('status', 'Cancelled'));
  await refused(a.rpc('cancel_order', { p_order_id: rows[0].id }), 'no longer be cancelled');
});

section('11. Dispatch: store team approves, courier delivers, then rating');
// A store team account for the test store, and two couriers
const team = client();
const courier1 = client();
const courier2 = client();
const staffAccount = async (c, n, kind, teamId) => {
  const s = { ...testStudent(n), fullName: `Test ${kind} ${n}` };
  const id = await ok(
    admin.rpc('admin_create_user', { p_email: s.email, p_password: s.password, p_full_name: s.fullName, p_student_id: s.studentId, p_faculty: 'Staff', p_phone: s.phone, p_role: 'staff' })
  );
  createdUsers.push(s.email);
  await ok(admin.from('staff_assignments').insert({ user_id: id, kind, team: teamId }));
  await signIn(c, s.email, s.password);
  return { ...s, id };
};
let courierOne;
await test('admin creates a store team account and two courier accounts', async () => {
  await staffAccount(team, 4, 'store', TEST_STORE);
  courierOne = await staffAccount(courier1, 5, 'courier', null);
  await staffAccount(courier2, 6, 'courier', null);
});
await test('a student cannot give themselves a team', () => refused(a.from('staff_assignments').insert({ user_id: userA.id, kind: 'courier' })));
let tracked;
await test('a new order starts as "Received", without a courier, with the customer contact', async () => {
  tracked = await ok(order(a, TEST_STORE, [line(cheap, 2)], 'cash'));
  assert(tracked.status === 'Received' && !tracked.courier && !tracked.courier_id, `${tracked.status} / ${tracked.courier}`);
  assert(tracked.team === TEST_STORE && tracked.customer_name, `team ${tracked.team}, customer ${tracked.customer_name}`);
});
await test('the store team sees the new order, couriers do not yet', async () => {
  assert((await ok(team.from('orders').select('id').eq('id', tracked.id))).length === 1, 'team cannot see it');
  assert((await ok(courier1.from('orders').select('id').eq('id', tracked.id))).length === 0, 'courier sees it too early');
});
await test('the store team does not see the orders of other stores', async () => {
  const rows = await ok(team.from('orders').select('team'));
  assert(rows.every((r) => r.team === TEST_STORE), 'sees other stores');
});
await test('a student cannot approve their own order', () => refused(a.rpc('store_update_order', { p_order_id: tracked.id, p_action: 'approve' }), 'not found'));
await test('a student cannot act as a courier', () => refused(a.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'accept' }), 'Only a courier'));
await test('the order cannot be rated before delivery', () => refused(a.rpc('rate_order', { p_order_id: tracked.id, p_rating: 5, p_comment: '' }), 'cannot be rated'));
await test('store approves: "Confirmed", and it cannot be approved twice', async () => {
  const o = await ok(team.rpc('store_update_order', { p_order_id: tracked.id, p_action: 'approve' }));
  assert(o.status === 'Confirmed', o.status);
  await refused(team.rpc('store_update_order', { p_order_id: tracked.id, p_action: 'approve' }), 'already');
});
await test('the student can no longer cancel a confirmed order', () => refused(a.rpc('cancel_order', { p_order_id: tracked.id }), 'no longer be cancelled'));
await test('a courier cannot accept an order that is not ready', () => refused(courier1.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'accept' }), 'not ready'));
await test('store marks it ready: couriers now see it', async () => {
  const o = await ok(team.rpc('store_update_order', { p_order_id: tracked.id, p_action: 'ready' }));
  assert(o.status === 'Ready', o.status);
  assert((await ok(courier2.from('orders').select('id').eq('id', tracked.id))).length === 1, 'courier cannot see it');
});
await test('two couriers accept at the same time: only one gets the order', async () => {
  const [r1, r2] = await Promise.all([
    courier1.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'accept' }),
    courier2.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'accept' }),
  ]);
  const wins = [r1, r2].filter((r) => !r.error);
  assert(wins.length === 1, `${wins.length} couriers got it`);
  assert(/already took/.test([r1, r2].find((r) => r.error).error.message), 'wrong error for the second courier');
});
await test('the student sees the assigned courier', async () => {
  const o = await ok(a.from('orders').select('*').eq('id', tracked.id).single());
  assert(o.status === 'Assigned' && o.courier && o.courier_phone, `${o.status} / ${o.courier}`);
});
await test('the other courier no longer sees it and cannot pick it up', async () => {
  const o = await ok(a.from('orders').select('courier_id').eq('id', tracked.id).single());
  const loser = o.courier_id === courierOne.id ? courier2 : courier1;
  assert((await ok(loser.from('orders').select('id').eq('id', tracked.id))).length === 0, 'loser still sees it');
  await refused(loser.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'pickup' }), 'not found');
});
await test('courier picks it up ("On the way") and delivers it', async () => {
  const o0 = await ok(a.from('orders').select('courier_id').eq('id', tracked.id).single());
  const winner = o0.courier_id === courierOne.id ? courier1 : courier2;
  assert((await ok(winner.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'pickup' }))).status === 'On the way', 'pickup');
  const o = await ok(winner.rpc('courier_update_order', { p_order_id: tracked.id, p_action: 'deliver' }));
  assert(o.status === 'Delivered', o.status);
  for (const s of ['Received', 'Confirmed', 'Ready', 'Assigned', 'On the way', 'Delivered']) assert(o.status_times[s], `no time for ${s}`);
});
await test('store rejects a new order: stock back and wallet refunded', async () => {
  const o = await ok(order(a, TEST_STORE, [line(cheap, 2)]));
  const stock = await stockOf(a, cheap.id);
  const balance = await balanceOf(a, userA.id);
  const r = await ok(team.rpc('store_update_order', { p_order_id: o.id, p_action: 'reject' }));
  assert(r.status === 'Cancelled', r.status);
  assert((await stockOf(a, cheap.id)) === stock + 2, 'stock not restored');
  assert((await balanceOf(a, userA.id)) === balance + 2.5, 'not refunded');
});
await test('a delivered order cannot be cancelled', () => refused(a.rpc('cancel_order', { p_order_id: tracked.id }), 'no longer be cancelled'));
await test('refuses a rating outside 1–5', () => refused(a.rpc('rate_order', { p_order_id: tracked.id, p_rating: 6, p_comment: '' }), '1 and 5'));
await test('rates the delivered order', async () => {
  const o = await ok(a.rpc('rate_order', { p_order_id: tracked.id, p_rating: 4, p_comment: 'Fast!' }));
  assert(o.rating === 4 && o.comment === 'Fast!', 'rating not saved');
});
await test('an order can only be rated once', () => refused(a.rpc('rate_order', { p_order_id: tracked.id, p_rating: 1, p_comment: '' }), 'cannot be rated'));

section('11b. Revenue report (admin only)');
const cents = (n) => Math.round(Number(n) * 100);
const today = campusToday();
const dayReport = () => ok(admin.rpc('admin_revenue_day', { p_day: today }));
const monthReport = () => ok(admin.rpc('admin_revenue_month', { p_month: today }));
await test('a student cannot see the revenue', async () => {
  await refused(a.rpc('admin_revenue_day', { p_day: today }), 'Only an admin');
  await refused(a.rpc('admin_revenue_month', { p_month: today }), 'Only an admin');
});
await test('a store team account cannot see the revenue', () => refused(team.rpc('admin_revenue_day', { p_day: today }), 'Only an admin'));
await test('a signed-out visitor cannot see the revenue', () => refused(guest.rpc('admin_revenue_day', { p_day: today })));
await test('daily totals match the delivered orders of that campus day', async () => {
  const rows = await ok(admin.from('orders').select('created_at, total, fee, service_type, status'));
  const mine = rows.filter((o) => o.status === 'Delivered' && campusToday(new Date(o.created_at)) === today);
  const r = await dayReport();
  assert(r.orders === mine.length, `orders ${r.orders} vs ${mine.length}`);
  assert(cents(r.revenue) === mine.reduce((t, o) => t + cents(o.total), 0), `revenue ${r.revenue}`);
  assert(cents(r.fees) === mine.reduce((t, o) => t + cents(o.fee), 0), `fees ${r.fees}`);
  assert(r.services.map((x) => x.service).join() === 'cafeteria,printing,other', 'service order');
  for (const x of r.services) {
    const part = mine.filter((o) => o.service_type === x.service);
    assert(x.orders === part.length && cents(x.revenue) === part.reduce((t, o) => t + cents(o.total), 0), `service ${x.service}`);
  }
});
await test('monthly totals match, with one row per day of the month', async () => {
  const rows = await ok(admin.from('orders').select('created_at, total, status'));
  const month = today.slice(0, 7);
  const mine = rows.filter((o) => o.status === 'Delivered' && campusToday(new Date(o.created_at)).startsWith(month));
  const r = await monthReport();
  assert(r.month === `${month}-01`, r.month);
  assert(r.orders === mine.length && cents(r.revenue) === mine.reduce((t, o) => t + cents(o.total), 0), `month ${r.orders} / ${r.revenue}`);
  const [y, m] = month.split('-').map(Number);
  assert(r.days.length === new Date(Date.UTC(y, m, 0)).getUTCDate(), `${r.days.length} days`);
  assert(r.days.reduce((t, d) => t + cents(d.revenue), 0) === cents(r.revenue), 'days do not add up');
  assert(r.services.reduce((t, x) => t + cents(x.revenue), 0) === cents(r.revenue), 'services do not add up');
  assert(r.days.every((d) => cents(d.revenue) === cents(d.cafeteria) + cents(d.printing) + cents(d.other)), 'day split does not add up');
});
await test('a newly delivered order is added to today (service "other"); cancelled and unfinished ones are not', async () => {
  await ok(admin.from("products").update({ stock: 20 }).eq("id", cheap.id)); // enough stock, whatever the earlier tests left
  const dayBefore = await dayReport();
  const monthBefore = await monthReport();
  const cancelled = await ok(order(a, TEST_STORE, [line(cheap, 2)], 'cash'));
  await ok(a.rpc('cancel_order', { p_order_id: cancelled.id }));
  // $3 of items + $0.50 delivery
  const o = await ok(order(a, TEST_STORE, [line(cheap, 3)], 'cash'));
  assert(o.service_type === 'other', o.service_type);
  await ok(team.rpc('store_update_order', { p_order_id: o.id, p_action: 'approve' }));
  await ok(team.rpc('store_update_order', { p_order_id: o.id, p_action: 'ready' }));
  assert((await dayReport()).orders === dayBefore.orders, 'counted before delivery');
  await ok(courier1.rpc('courier_update_order', { p_order_id: o.id, p_action: 'accept' }));
  await ok(courier1.rpc('courier_update_order', { p_order_id: o.id, p_action: 'pickup' }));
  await ok(courier1.rpc('courier_update_order', { p_order_id: o.id, p_action: 'deliver' }));
  const day = await dayReport();
  const month = await monthReport();
  const other = (r) => cents(r.services.find((x) => x.service === 'other').revenue);
  assert(day.orders === dayBefore.orders + 1, `orders ${dayBefore.orders} -> ${day.orders}`);
  assert(cents(day.revenue) === cents(dayBefore.revenue) + 350, `revenue ${dayBefore.revenue} -> ${day.revenue}`);
  assert(cents(day.fees) === cents(dayBefore.fees) + 50, 'fees');
  assert(other(day) === other(dayBefore) + 350, 'other service');
  assert(cents(month.revenue) === cents(monthBefore.revenue) + 350, 'month');
  const row = (r) => r.days.find((d) => d.day === today);
  assert(cents(row(month).other) === cents(row(monthBefore).other) + 350, 'day row');
});
await test('a day without orders gives zeros for every service', async () => {
  const r = await ok(admin.rpc('admin_revenue_day', { p_day: '2000-01-01' }));
  assert(r.orders === 0 && Number(r.revenue) === 0 && r.services.length === 3 && r.services.every((x) => Number(x.revenue) === 0), JSON.stringify(r));
});

section('11c. Files to print (private storage)');
const PRINT = { email: 'printing@ua.edu.lb', password: 'print1234' }; // Printing Office team (seed data)
const printTeam = client();
const filePdf = () => new Blob(['%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF'], { type: 'application/pdf' });
let filePath;
await test('the Printing Office team signs in', () => signIn(printTeam, PRINT.email, PRINT.password));
await test('a student uploads a file into their own folder', async () => {
  filePath = `${userA.id}/${run}-notes.pdf`;
  await ok(a.storage.from('print-files').upload(filePath, filePdf(), { contentType: 'application/pdf' }));
});
await test("a student cannot upload into someone else's folder", () =>
  refused(b.storage.from('print-files').upload(`${userA.id}/${run}-hack.pdf`, filePdf(), { contentType: 'application/pdf' })));
await test('a file that cannot be printed is refused', () =>
  refused(a.storage.from('print-files').upload(`${userA.id}/${run}-virus.exe`, new Blob(['MZ']), { contentType: 'application/x-msdownload' })));
await test('a signed-out visitor cannot upload', () =>
  refused(guest.storage.from('print-files').upload(`${userA.id}/${run}-x.pdf`, filePdf(), { contentType: 'application/pdf' })));
await test('the owner can open their file', async () => {
  const data = await ok(a.storage.from('print-files').createSignedUrl(filePath, 60));
  assert(data.signedUrl, 'no link');
});
await test("another student cannot open it", () => refused(b.storage.from('print-files').createSignedUrl(filePath, 60)));
await test('another store team cannot open it', () => refused(team.storage.from('print-files').createSignedUrl(filePath, 60)));
await test('the Printing Office team and the admin can open it', async () => {
  const link = (await ok(printTeam.storage.from('print-files').createSignedUrl(filePath, 60))).signedUrl;
  const res = await fetch(link);
  assert(res.ok && (await res.text()).startsWith('%PDF'), `download failed (${res.status})`);
  await ok(admin.storage.from('print-files').createSignedUrl(filePath, 60));
});
await test('the order keeps the path of the file', async () => {
  const { open_mode: mode } = await ok(admin.from('stores').select('open_mode').eq('id', 'printing').single());
  await ok(admin.from('stores').update({ open_mode: 'always_open' }).eq('id', 'printing'));
  try {
    const job = { key: 'print-f', productId: 'print-job', name: 'notes.pdf', details: '1 page', unitPrice: 2.5, qty: 1, filePath };
    const o = await ok(order(a, 'printing', [job], 'cash'));
    assert(o.items[0].filePath === filePath, 'file path lost');
    await ok(a.rpc('cancel_order', { p_order_id: o.id }));
  } finally {
    await ok(admin.from('stores').update({ open_mode: mode }).eq('id', 'printing'));
  }
});
await test('another student cannot delete the file; the owner can', async () => {
  const gone = await ok(b.storage.from('print-files').remove([filePath]));
  assert(gone.length === 0, 'B deleted A’s file');
  const removed = await ok(a.storage.from('print-files').remove([filePath]));
  assert(removed.length === 1, 'owner could not delete');
});

section('12. Wallet');
await test('refuses an amount that is not $5, $10, $20 or $50', () => refused(a.rpc('top_up', { p_amount: 1000 }), 'Choose'));
await test('top-up adds the money and a transaction', async () => {
  const before = await balanceOf(a, userA.id);
  await ok(a.rpc('top_up', { p_amount: 10 }));
  assert((await balanceOf(a, userA.id)) === before + 10, 'balance not increased');
});

section('12b. Whish Money (dummy accounts)');
const whishOf = async (c) => (await ok(c.from('whish_accounts').select('balance').maybeSingle()))?.balance;
const cash = (n) => Math.round(Number(n) * 100);
await test('refuses an invalid Whish phone number', () => refused(a.rpc('link_whish', { p_phone: '12', p_holder: 'Test' }), 'Lebanese'));
await test('links a dummy account with $100 and a first transaction', async () => {
  const acc = await ok(a.rpc('link_whish', { p_phone: '71 123 456', p_holder: 'Test Student 1' }));
  assert(acc.phone === '71123456' && Number(acc.balance) === 100, JSON.stringify(acc));
  const tx = await ok(a.from('whish_transactions').select('label'));
  assert(tx.length === 1 && tx[0].label === 'Demo balance', JSON.stringify(tx));
});
await test('a second Whish account cannot be linked', () => refused(a.rpc('link_whish', { p_phone: '71123456', p_holder: 'Again' }), 'already linked'));
await test('a student cannot change the Whish balance directly', async () => {
  const rows = await ok(a.from('whish_accounts').update({ balance: 9999 }).eq('user_id', userA.id).select());
  assert(rows.length === 0, 'balance changed');
  await refused(a.from('whish_accounts').insert({ user_id: userB.id, phone: '71000000', holder_name: 'X', balance: 9999 }));
  await refused(a.from('whish_transactions').insert({ user_id: userA.id, type: 'credit', amount: 500, label: 'free money' }));
});
await test("student B cannot see student A's Whish account", async () => {
  assert((await ok(b.from('whish_accounts').select('*'))).length === 0, 'B sees A');
  assert((await ok(b.from('whish_transactions').select('*'))).length === 0, 'B sees A transactions');
});
await test('"Add demo money" adds $50', async () => {
  await ok(a.rpc('whish_add_demo_funds'));
  assert(Number(await whishOf(a)) === 150, `balance ${await whishOf(a)}`);
});
await test('top up the CampusGo wallet from Whish', async () => {
  const wallet = await balanceOf(a, userA.id);
  await refused(a.rpc('whish_top_up_wallet', { p_amount: 7 }), 'Choose');
  await ok(a.rpc('whish_top_up_wallet', { p_amount: 20 }));
  assert(Number(await whishOf(a)) === 130, 'Whish not debited');
  assert(cash(await balanceOf(a, userA.id)) === cash(wallet) + 2000, 'wallet not credited');
  const t = await ok(a.from('wallet_transactions').select('label').order('created_at', { ascending: false }).limit(1).single());
  assert(t.label === 'Top-up from Whish', t.label);
});
let whishOrder;
await test('pays an order with Whish: Whish balance goes down, the wallet does not', async () => {
  const wallet = await balanceOf(a, userA.id);
  await ok(admin.from('products').update({ stock: 20 }).eq('id', cheap.id));
  whishOrder = await ok(order(a, TEST_STORE, [line(cheap, 3)], 'whish')); // $3 + $0.50
  assert(whishOrder.payment === 'whish', whishOrder.payment);
  assert(cash(await whishOf(a)) === 13000 - 350, `whish ${await whishOf(a)}`);
  assert(cash(await balanceOf(a, userA.id)) === cash(wallet), 'wallet changed');
});
await test('cancelling a Whish order refunds Whish', async () => {
  await ok(a.rpc('cancel_order', { p_order_id: whishOrder.id }));
  assert(Number(await whishOf(a)) === 130, `whish ${await whishOf(a)}`);
});
await test('a store rejecting a Whish order refunds Whish', async () => {
  const o = await ok(order(a, TEST_STORE, [line(cheap, 2)], 'whish'));
  await ok(team.rpc('store_update_order', { p_order_id: o.id, p_action: 'reject' }));
  assert(Number(await whishOf(a)) === 130, `whish ${await whishOf(a)}`);
});
await test('paying with Whish without a linked account is refused', () => refused(order(b, TEST_STORE, [line(cheap, 3)], 'whish'), 'Link your Whish'));
await test('paying more than the Whish balance is refused', async () => {
  await ok(admin.from('products').update({ stock: 50 }).eq('id', pricey.id));
  await refused(order(a, TEST_STORE, [line(pricey, 5)], 'whish'), 'Not enough money on Whish'); // $150 > $130
});
await test('unlinking removes the account and its history', async () => {
  await ok(a.rpc('unlink_whish'));
  assert((await whishOf(a)) === undefined, 'still linked');
  assert((await ok(a.from('whish_transactions').select('id'))).length === 0, 'history left');
});

section('12c. Green Field (delivery place without rooms)');
await test('the Green Field is a delivery place without rooms', async () => {
  const g = await ok(guest.from('buildings').select('*').eq('id', 'GF').single());
  assert(g.name === 'Green Field' && g.has_rooms === false, JSON.stringify(g));
});
const toField = (room) =>
  a.rpc('place_order', { p_store_id: TEST_STORE, p_items: [line(cheap, 3)], p_building: 'Green Field', p_room: room, p_slot: '15:45–16:00', p_payment: 'cash' });
await test('an order to the Green Field is accepted', async () => {
  const o = await ok(toField('Green Field'));
  assert(o.building === 'Green Field' && o.room === 'Green Field', `${o.building} / ${o.room}`);
  await ok(a.rpc('cancel_order', { p_order_id: o.id }));
});
await test('the Green Field has no numbered rooms', () => refused(toField('GF1.1'), 'Choose a room'));
await test('the new buildings G and H have rooms; removed buildings are refused', async () => {
  for (const [building, room] of [['Building G', 'G2.4'], ['Building H', 'H3.7'], ['Building K', 'K1.1']]) {
    const o = await ok(a.rpc('place_order', { p_store_id: TEST_STORE, p_items: [line(cheap, 3)], p_building: building, p_room: room, p_slot: '15:45–16:00', p_payment: 'cash' }));
    await ok(a.rpc('cancel_order', { p_order_id: o.id }));
  }
  await refused(a.rpc('place_order', { p_store_id: TEST_STORE, p_items: [line(cheap, 3)], p_building: 'Building E', p_room: 'E1.1', p_slot: '15:45–16:00', p_payment: 'cash' }), 'Choose a room');
  await refused(a.from('saved_locations').insert({ user_id: userA.id, label: 'Old', building_id: 'F', room: 'F1.1' }), 'Choose a room');
});
await test('a saved location on the Green Field', async () => {
  const loc = await ok(a.from('saved_locations').insert({ user_id: userA.id, label: 'Field', building_id: 'GF', room: 'Green Field' }).select().single());
  await ok(a.from('saved_locations').delete().eq('id', loc.id));
});

section('12d. Other location (description + photo)');
const toOther = (c, note, photo) =>
  c.rpc('place_order', {
    p_store_id: TEST_STORE, p_items: [line(cheap, 3)], p_building: 'Other location', p_room: 'Other location',
    p_slot: '15:45–16:00', p_payment: 'cash', p_location_note: note, p_location_photo: photo,
  });
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])], { type: 'image/jpeg' });
let placePhoto;
await test('"Other location" needs a description', async () => {
  await refused(toOther(a, null, null), 'Describe where you are');
  await refused(toOther(a, 'abc', null), 'Describe where you are');
});
await test('a student uploads a photo of the place into their own folder only', async () => {
  placePhoto = `${userA.id}/${run}-place.jpg`;
  await ok(a.storage.from('location-photos').upload(placePhoto, jpeg(), { contentType: 'image/jpeg' }));
  await refused(b.storage.from('location-photos').upload(`${userA.id}/${run}-x.jpg`, jpeg(), { contentType: 'image/jpeg' }));
  await refused(a.storage.from('location-photos').upload(`${userA.id}/${run}-x.pdf`, new Blob(['%PDF']), { contentType: 'application/pdf' }));
});
let otherOrder;
await test('an order to "Other location" keeps the description and the photo', async () => {
  otherOrder = await ok(toOther(a, '  Parking lot, next to the blue car  ', placePhoto));
  assert(otherOrder.building === 'Other location' && otherOrder.location_note === 'Parking lot, next to the blue car', JSON.stringify(otherOrder));
  assert(otherOrder.location_photo === placePhoto, 'photo path lost');
});
await test("an order cannot use another student's photo", () => refused(toOther(b, 'Near the cafeteria door', placePhoto), 'Invalid photo'));
await test('the store team and the admin can open the photo; another student cannot', async () => {
  await ok(team.storage.from('location-photos').createSignedUrl(placePhoto, 60));
  await ok(admin.storage.from('location-photos').createSignedUrl(placePhoto, 60));
  await refused(b.storage.from('location-photos').createSignedUrl(placePhoto, 60));
});
await test('a normal building does not need a description', async () => {
  const o = await ok(order(a, TEST_STORE, [line(cheap, 3)], 'cash'));
  assert(o.location_note === null && o.location_photo === null, 'unexpected note/photo');
  await ok(a.rpc('cancel_order', { p_order_id: o.id }));
  await ok(a.rpc('cancel_order', { p_order_id: otherOrder.id }));
  await ok(a.storage.from('location-photos').remove([placePhoto]));
});

section('13. Saved locations');
let locationId;
await test('student saves a location', async () => {
  locationId = (await ok(a.from('saved_locations').insert({ user_id: userA.id, label: 'My Lab', building_id: 'B', room: 'B2.4' }).select().single())).id;
});
await test('a saved location needs a room of its building', async () => {
  await refused(a.from('saved_locations').insert({ user_id: userA.id, label: 'Bad', building_id: 'B', room: 'C1.1' }), 'Choose a room');
  await refused(a.from('saved_locations').insert({ user_id: userA.id, label: 'Bad', building_id: 'B', room: '204' }), 'Choose a room');
});
await test("student B cannot see student A's locations", async () => {
  assert((await ok(b.from('saved_locations').select('*'))).length === 0, 'B sees A’s locations');
});
await test('student cannot save a location for someone else', () => refused(b.from('saved_locations').insert({ user_id: userA.id, label: 'X', building_id: 'A', room: 'A1.1' })));
await test('student deletes their location', async () => {
  await ok(a.from('saved_locations').delete().eq('id', locationId));
  assert((await ok(a.from('saved_locations').select('*'))).length === 0, 'not deleted');
});

section('14. Password change');
await test('student changes their password and signs in with the new one', async () => {
  await ok(a.auth.updateUser({ password: `newpass${run}9` }));
  const { error: oldErr } = await client().auth.signInWithPassword({ email: A.email, password: A.password });
  assert(oldErr, 'old password still works');
  await signIn(client(), A.email, `newpass${run}9`);
  A.password = `newpass${run}9`;
});

section('15. Live updates (what your teammate sees)');
await test('student B is notified when the stock changes', async () => {
  const events = [];
  const channel = b.channel(`test-${run}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'products' }, (p) => events.push(p.new));
  await new Promise((resolve, reject) => {
    channel.subscribe((status) => (status === 'SUBSCRIBED' ? resolve() : status === 'CHANNEL_ERROR' ? reject(new Error('subscribe failed')) : null));
    setTimeout(() => reject(new Error('subscribe timeout')), 10000);
  });
  await ok(admin.from('products').update({ stock: 7 }).eq('id', cheap.id));
  for (let i = 0; i < 20 && !events.some((e) => e.id === cheap.id); i++) await sleep(250);
  await b.removeChannel(channel);
  assert(events.some((e) => e.id === cheap.id && e.stock === 7), `no live update received (${events.length} events)`);
});

section('16. Admin: accounts');
const C = { ...testStudent(3), role: 'staff' };
let userCId;
await test('admin creates an account', async () => {
  userCId = await ok(
    admin.rpc('admin_create_user', { p_email: C.email, p_password: C.password, p_full_name: C.fullName, p_student_id: C.studentId, p_faculty: 'Staff', p_phone: C.phone, p_role: 'staff' })
  );
  createdUsers.push(C.email);
  await signIn(client(), C.email, C.password);
});
await test('admin changes the role and resets the password', async () => {
  await ok(admin.rpc('admin_update_user', { p_user_id: userCId, p_full_name: 'Test Staff', p_faculty: 'Staff', p_phone: '71000000', p_role: 'student', p_password: `reset${run}7` }));
  await signIn(client(), C.email, `reset${run}7`);
  const p = await ok(admin.from('profiles').select('role').eq('id', userCId).single());
  assert(p.role === 'student', `role ${p.role}`);
});
await test('admin cannot remove their own admin role', async () => {
  const me = (await admin.auth.getUser()).data.user;
  await refused(admin.rpc('admin_update_user', { p_user_id: me.id, p_full_name: 'Campus Admin', p_faculty: 'Staff', p_phone: '71000001', p_role: 'student' }), 'own admin');
});
await test('admin cannot delete their own account', async () => {
  const me = (await admin.auth.getUser()).data.user;
  await refused(admin.rpc('admin_delete_user', { p_user_id: me.id }), 'own account');
});
await test('admin deletes an account (and it can no longer sign in)', async () => {
  await ok(admin.rpc('admin_delete_user', { p_user_id: userCId }));
  const { error } = await client().auth.signInWithPassword({ email: C.email, password: `reset${run}7` });
  assert(error, 'deleted account can still sign in');
  createdUsers.splice(createdUsers.indexOf(C.email), 1);
});

section('16b. Forgot password');
// student A as stored now (an earlier test changed the phone number)
const nowA = await ok(admin.from('profiles').select('phone').eq('id', userA.id).single());
A.phone = nowA.phone;
const forgot = (who, password, over = {}) =>
  guest.rpc('forgot_password', { p_email: who.email, p_student_id: who.studentId, p_phone: who.phone, p_new_password: password, ...over });
await test('refuses when the email, ID and phone do not match', () => refused(forgot(A, `pass${run}2`, { p_phone: '79999999' }), 'do not match'));
await test('refuses a weak new password', () => refused(forgot(A, 'short1'), 'at least 8'));
await test('a student resets their password right away (signed out)', async () => {
  const pw = `forgot${run}2`;
  assert((await ok(forgot(A, pw))) === 'done', 'not done');
  await signIn(client(), A.email, pw);
  A.password = pw;
});
await test('the reset log is visible to the admin only, with the new password', async () => {
  const rows = await ok(admin.from('password_resets').select('*').eq('email', A.email));
  assert(rows.length === 1 && rows[0].status === 'done' && rows[0].new_password === A.password && rows[0].account_type === 'Student', JSON.stringify(rows));
  assert((await ok(b.from('password_resets').select('*'))).length === 0, 'student sees the log');
  assert((await ok(guest.from('password_resets').select('*'))).length === 0, 'visitor sees the log');
});
const courierX = await staffAccount(client(), 7, 'courier', null);
let requestId;
await test('a courier only sends a request: the old password still works', async () => {
  const pw = `newcourier${run}3`;
  const res = await ok(forgot(courierX, pw));
  assert(/^pending:\d+$/.test(res), `not pending: ${res}`);
  courierX.requestId = Number(res.split(':')[1]);
  assert((await ok(guest.rpc('password_request_result', { p_id: courierX.requestId, p_email: courierX.email }))) === 'pending', 'result not pending');
  assert((await ok(guest.rpc('password_request_result', { p_id: courierX.requestId, p_email: 'someone@ua.edu.lb' }))) === null, 'result visible with another email');
  await signIn(client(), courierX.email, courierX.password);
  const { error } = await client().auth.signInWithPassword({ email: courierX.email, password: pw });
  assert(error, 'new password works before approval');
  requestId = (await ok(admin.from('password_resets').select('id, status').eq('email', courierX.email).single())).id;
});
await test('only an admin can approve a request', () => refused(a.rpc('admin_decide_password_reset', { p_id: requestId, p_approve: true }), 'Only an admin'));
await test('the admin approves: the new password works and the log shows it', async () => {
  const r = await ok(admin.rpc('admin_decide_password_reset', { p_id: requestId, p_approve: true }));
  assert(r.status === 'done' && r.decided_at, JSON.stringify(r));
  await signIn(client(), courierX.email, `newcourier${run}3`);
  await refused(admin.rpc('admin_decide_password_reset', { p_id: requestId, p_approve: true }), 'already handled');
  assert((await ok(guest.rpc('password_request_result', { p_id: courierX.requestId, p_email: courierX.email }))) === 'approved', 'not approved');
});
await test('the admin rejects a request: the password does not change', async () => {
  await ok(forgot(courierX, `rejected${run}4`));
  const id = (await ok(admin.from('password_resets').select('id').eq('email', courierX.email).eq('status', 'pending').single())).id;
  await ok(admin.rpc('admin_decide_password_reset', { p_id: id, p_approve: false }));
  await signIn(client(), courierX.email, `newcourier${run}3`);
  assert((await ok(guest.rpc('password_request_result', { p_id: id, p_email: courierX.email }))) === 'rejected', 'not rejected');
});

section('16d. Courier delivery area');
await test('a courier chooses the buildings they deliver to', async () => {
  const c = client();
  await signIn(c, courierX.email, `newcourier${run}3`);
  assert(JSON.stringify(await ok(c.rpc('set_my_delivery_zones', { p_zones: ['A', 'D'] }))) === '["A","D"]', 'zones not saved');
  const row = await ok(c.from('staff_assignments').select('delivery_zones').eq('user_id', courierX.id).single());
  assert(row.delivery_zones.join() === 'A,D', row.delivery_zones.join());
  await refused(c.rpc('set_my_delivery_zones', { p_zones: ['Z'] }), 'Unknown building');
  await ok(c.rpc('set_my_delivery_zones', { p_zones: [] })); // back to every building
});
await test('a student or a store team cannot choose a delivery area', async () => {
  await refused(a.rpc('set_my_delivery_zones', { p_zones: ['A'] }), 'Only a courier');
  await refused(team.rpc('set_my_delivery_zones', { p_zones: ['A'] }), 'Only a courier');
});
await test('a courier only sees and accepts ready orders of his delivery area', async () => {
  // two ready orders: one to Building A, one to Building C
  await ok(admin.from('products').update({ stock: 30 }).eq('id', cheap.id));
  const ready = async (building, room) => {
    const o = await ok(a.rpc('place_order', { p_store_id: TEST_STORE, p_items: [line(cheap, 3)], p_building: building, p_room: room, p_slot: '15:45–16:00', p_payment: 'cash' }));
    await ok(team.rpc('store_update_order', { p_order_id: o.id, p_action: 'approve' }));
    await ok(team.rpc('store_update_order', { p_order_id: o.id, p_action: 'ready' }));
    return o.id;
  };
  const inA = await ready('Building A', 'A1.1');
  const inC = await ready('Building C', 'C1.1');
  const c = client();
  await signIn(c, courierX.email, `newcourier${run}3`);
  const visible = async () => (await ok(c.from('orders').select('id').in('id', [inA, inC]))).map((o) => o.id);

  await ok(c.rpc('set_my_delivery_zones', { p_zones: ['A'] }));
  const seen = await visible();
  assert(seen.includes(inA) && !seen.includes(inC), `area A sees: ${seen}`);
  await refused(c.rpc('courier_update_order', { p_order_id: inC, p_action: 'accept' }), 'outside your delivery area');

  await ok(c.rpc('set_my_delivery_zones', { p_zones: [] })); // every building again
  const all = await visible();
  assert(all.includes(inA) && all.includes(inC), `no area sees: ${all}`);

  // accepted in his area: still visible after changing the area (it is his delivery now)
  await ok(c.rpc('set_my_delivery_zones', { p_zones: ['A'] }));
  await ok(c.rpc('courier_update_order', { p_order_id: inA, p_action: 'accept' }));
  await ok(c.rpc('set_my_delivery_zones', { p_zones: ['D'] }));
  assert((await visible()).includes(inA), 'own delivery hidden');
  await ok(c.rpc('set_my_delivery_zones', { p_zones: [] }));
});
await test('admin passwords cannot be reset this way', async () => {
  const me = await ok(admin.from('profiles').select('email, student_id, phone').eq('email', ADMIN.email).single());
  await refused(forgot({ email: me.email, studentId: me.student_id, phone: me.phone }, `hack${run}5`), 'another admin');
});

section('16c. JSON catalog import (npm run data:upload)');
await test('a student cannot import the catalog', () => refused(a.rpc('admin_import_catalog', { p_data: {} }), 'Only an admin'));
await test('the admin imports: existing stores and products are kept as they are', async () => {
  const before = await stockOf(guest, 'p17');
  const r = await ok(admin.rpc('admin_import_catalog', { p_data: { products: [{ id: 'p17', store_id: 'coffee', category: 'X', name: 'Changed?', emoji: '', image: '', price: 99, stock: 0, description: '', options: [] }] } }));
  assert(r.products_added === 0, JSON.stringify(r));
  assert((await stockOf(guest, 'p17')) === before, 'stock changed by the import');
});

section('17. Admin: reset catalog');
await test('reset restores the original quantities', async () => {
  await ok(admin.from('products').update({ stock: 0 }).eq('id', 'p17'));
  await ok(admin.rpc('reset_catalog'));
  assert((await stockOf(guest, 'p17')) === 12, `water stock ${await stockOf(guest, 'p17')}`);
});

// ---------- cleanup: test store, products and accounts ----------
section('Cleanup');
await test('deleting the test store also deletes its products', async () => {
  await ok(admin.from('stores').delete().eq('id', TEST_STORE));
  assert((await ok(guest.from('products').select('id').eq('store_id', TEST_STORE))).length === 0, 'products left');
});
await test('test accounts deleted (with their orders, wallet and cart)', async () => {
  const rows = await ok(admin.from('profiles').select('id, email').in('email', createdUsers));
  for (const r of rows) await ok(admin.rpc('admin_delete_user', { p_user_id: r.id }));
  const left = await ok(admin.from('profiles').select('id').in('email', [A.email, B.email]));
  assert(left.length === 0, 'test accounts left');
  const orders = await ok(admin.from('orders').select('id').in('user_id', [userA.id, userB.id]));
  assert(orders.length === 0, 'test orders left');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(` - ${f.name}: ${f.error}`);
  process.exitCode = 1;
}
process.exit();
