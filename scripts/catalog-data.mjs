/**
 * CampusGo – link the JSON dummy data with Supabase.
 *
 *   npm run data:export   Supabase -> src/data/campus.json   (stores, products, buildings, slots, settings)
 *   npm run data:upload   src/data/campus.json -> Supabase   (signs in as the demo admin)
 *
 * The app shows the catalog from campus.json as soon as it starts, then the live
 * Supabase data (stock, new stores and products...). New data always goes to Supabase.
 * Upload: stores and products are only added when missing (live stock and the admin's
 * edits are kept); buildings, delivery slots and settings are updated from the file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(root, 'src', 'data', 'campus.json');
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(root, '.env'), 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
// demo admin (seed data); another admin can be used with ADMIN_EMAIL / ADMIN_PASSWORD
const ADMIN = { email: process.env.ADMIN_EMAIL || 'admin@ua.edu.lb', password: process.env.ADMIN_PASSWORD || 'admin1234' };

const read = async (table, order) => {
  const { data, error } = await supabase.from(table).select('*').order(order);
  if (error) throw new Error(`${table}: ${error.message}`);
  return data;
};

async function exportData() {
  const [stores, products, buildings, slots, settings] = await Promise.all([
    read('stores', 'sort_order'),
    read('products', 'id'),
    read('buildings', 'id'),
    read('delivery_slots', 'start_time'),
    read('settings', 'key'),
  ]);
  const data = {
    about: 'CampusGo dummy data. The app shows it at start, then the live data from Supabase. Upload with: npm run data:upload',
    stores,
    products,
    buildings,
    delivery_slots: slots,
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  };
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
  console.log(
    `Saved ${path.relative(root, FILE)}: ${stores.length} stores, ${products.length} products, ${buildings.length} buildings, ${slots.length} delivery slots, ${settings.length} settings`
  );
}

async function uploadData() {
  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const { error: signInError } = await supabase.auth.signInWithPassword(ADMIN);
  if (signInError) throw new Error(`admin sign-in: ${signInError.message}`);
  const { data: result, error } = await supabase.rpc('admin_import_catalog', { p_data: data });
  await supabase.auth.signOut({ scope: 'local' });
  if (error) throw new Error(error.message);
  console.log('Uploaded to Supabase:', result);
}

const command = process.argv[2];
(command === 'export' ? exportData() : command === 'upload' ? uploadData() : Promise.reject(new Error('Use "export" or "upload".'))).catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
