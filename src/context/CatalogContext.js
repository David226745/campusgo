import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { check, errorMessage, supabase } from '../lib/supabase';
import { mapMarkers } from '../utils/campusMap';
import { makeId } from '../utils/helpers';
import { useAuth } from './AuthContext';

// The campus catalog (stores, products, buildings, slots, couriers, printing prices)
// comes from the Supabase database. Everyone can read it; only admins can change it.

// Stores that the app relies on and that cannot be deleted
export const PROTECTED_STORES = ['printing'];

const REFRESH_MS = 30000; // reload the catalog regularly so stock quantities stay up to date

// Available quantity of a product
export function stockOf(product) {
  if (!product) return 0;
  return Math.max(0, product.stock || 0);
}

// How many units of a product are already in a cart (all option variants together)
export function qtyInCart(cart, productId, exceptKey) {
  return cart.items.filter((i) => i.productId === productId && i.key !== exceptKey).reduce((sum, i) => sum + i.qty, 0);
}

// Products of the cart that are wanted in a larger quantity than what is available
// (e.g. the admin lowered the quantity, or another student took the last ones).
export function cartStockProblems(cart, products) {
  const wanted = {};
  cart.items.forEach((i) => {
    if (i.productId === 'print-job') return; // printing jobs have no stock
    wanted[i.productId] = { name: i.name, qty: (wanted[i.productId]?.qty || 0) + i.qty };
  });
  return Object.entries(wanted)
    .map(([id, w]) => ({ id, name: w.name, wanted: w.qty, available: stockOf(products.find((p) => p.id === id)) }))
    .filter((p) => p.wanted > p.available);
}

// ---------- database rows <-> objects used by the screens ----------
const toStore = (r) => ({
  id: r.id,
  name: r.name,
  category: r.category,
  description: r.description,
  icon: r.icon,
  color: r.color,
  cover: r.cover,
  prepTime: r.prep_time,
  openDays: r.open_days,
  open: r.open,
  close: r.close,
  sortOrder: r.sort_order,
  team: r.team || r.id, // store team that handles its orders (the Coffee Corner belongs to the Cafeteria team)
  serviceType: r.service_type || 'other', // cafeteria / printing / other (revenue dashboard)
  openMode: r.open_mode || 'auto', // auto / always_open / always_closed (see isStoreOpen)
});

// One entry per store team, named after its main store: [{ id, name, icon, color, storeIds }]
export function teamsOf(stores) {
  const teams = [];
  stores.forEach((s) => {
    let t = teams.find((x) => x.id === s.team);
    if (!t) teams.push((t = { id: s.team, name: s.name, icon: s.icon, color: s.color, storeIds: [] }));
    if (s.id === s.team) Object.assign(t, { name: s.name, icon: s.icon, color: s.color });
    t.storeIds.push(s.id);
  });
  return teams;
}
const fromStore = (s) => ({
  id: s.id,
  name: s.name,
  category: s.category,
  description: s.description || '',
  icon: s.icon,
  color: s.color,
  cover: s.cover || '',
  prep_time: s.prepTime,
  open_days: s.openDays,
  open: s.open,
  close: s.close,
  sort_order: s.sortOrder ?? 100,
  service_type: s.serviceType || 'other',
  open_mode: s.openMode || 'auto',
});
const toProduct = (r) => ({
  id: r.id,
  storeId: r.store_id,
  category: r.category,
  name: r.name,
  emoji: r.emoji,
  image: r.image,
  price: Number(r.price),
  stock: r.stock,
  inStock: r.stock > 0,
  description: r.description,
  options: r.options || [],
});
const fromProduct = (p) => ({
  id: p.id,
  store_id: p.storeId,
  category: p.category,
  name: p.name,
  emoji: p.emoji,
  image: p.image || '',
  price: p.price,
  stock: Math.max(0, Math.floor(p.stock ?? 0)),
  description: p.description || '',
  options: p.options || [],
});

// Empty catalog, until the first download from Supabase finishes
const empty = () => ({
  stores: [],
  products: [],
  buildings: [],
  deliverySlots: [],
  couriers: [],
  faculties: [],
  heroImage: '',
  campusMap: {}, // verified building positions on assets/ua/campus-map.png
  rooms: [], // room numbers per floor, the same in every building: [["1.1", "1.4", ...], ["2.1", ...], ...]
  printPrices: { bw: 0, color: 0, binding: { none: 0, staple: 0, spiral: 0 }, maxPages: 0 },
});

const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState(empty());
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(null); // set when Supabase cannot be reached

  // Downloads the whole catalog (5 small tables + the printing prices)
  const refresh = useCallback(async () => {
    try {
      const [stores, products, buildings, slots, couriers, settings] = await Promise.all([
        supabase.from('stores').select('*').order('sort_order').order('name'),
        supabase.from('products').select('*').order('id'),
        supabase.from('buildings').select('*').order('id'),
        supabase.from('delivery_slots').select('*').order('start_time'),
        supabase.from('couriers').select('name').order('name'), // empty before signing in
        supabase.from('settings').select('*'),
      ]).then((results) => results.map(check));
      const setting = (key, otherwise) => settings.find((s) => s.key === key)?.value ?? otherwise;
      setCatalog({
        stores: stores.map(toStore),
        products: products.map(toProduct),
        buildings,
        deliverySlots: slots.map((s) => ({ id: s.id, start: s.start_time, end: s.end_time })),
        couriers: couriers.map((c) => c.name),
        faculties: setting('faculties', []),
        heroImage: setting('heroImage', ''),
        campusMap: setting('campusMap', {}),
        rooms: setting('rooms', []),
        printPrices: setting('printPrices', empty().printPrices),
      });
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e));
    } finally {
      setReady(true);
    }
  }, []);

  // Load at start and again when the user changes. Then:
  // - live updates: Supabase tells the app when another phone changes stock, stores or couriers
  // - a full reload every 30 seconds, in case a live update was missed
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    const channel = supabase
      .channel(`catalog-${user?.id || 'guest'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stores' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couriers' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, refresh)
      .subscribe();
    return () => {
      clearInterval(timer); // cleanup
      supabase.removeChannel(channel);
    };
  }, [refresh, user?.id]);

  // Runs a change on the server; the screen is updated right away (optimistic update)
  // and the catalog is downloaded again if the server refuses the change.
  const run = async (localChange, request) => {
    if (localChange) setCatalog(localChange);
    const { error } = await request;
    if (error) {
      console.warn(errorMessage(error));
      refresh();
      return errorMessage(error);
    }
    return null;
  };

  // ---------- Stores (admin) ----------
  // Adds the store if it has no id yet, otherwise updates it
  const saveStore = (store) => {
    const id = store.id || `store-${makeId('')}`;
    const full = { ...store, id, team: store.team || id };
    run(
      (c) => {
        const exists = c.stores.some((s) => s.id === id);
        return { ...c, stores: exists ? c.stores.map((s) => (s.id === id ? { ...s, ...full } : s)) : [...c.stores, full] };
      },
      supabase.from('stores').upsert(fromStore(full))
    );
    return id;
  };

  // Deleting a store also deletes its products (on the server: "on delete cascade")
  const deleteStore = (id) => {
    if (PROTECTED_STORES.includes(id)) return false;
    run(
      (c) => ({ ...c, stores: c.stores.filter((s) => s.id !== id), products: c.products.filter((p) => p.storeId !== id) }),
      supabase.from('stores').delete().eq('id', id)
    );
    return true;
  };

  // ---------- Products (admin) ----------
  const saveProduct = (product) => {
    const id = product.id || makeId('p');
    const full = { options: [], ...product, id };
    run(
      (c) => {
        const exists = c.products.some((p) => p.id === id);
        const item = { ...full, inStock: (full.stock || 0) > 0 };
        return { ...c, products: exists ? c.products.map((p) => (p.id === id ? { ...p, ...item } : p)) : [...c.products, item] };
      },
      supabase.from('products').upsert(fromProduct(full))
    );
    return id;
  };

  const deleteProduct = (id) =>
    run((c) => ({ ...c, products: c.products.filter((p) => p.id !== id) }), supabase.from('products').delete().eq('id', id));

  // Set the available quantity of a product (0 = out of stock)
  const setStock = (id, qty) => {
    const stock = Math.max(0, Math.floor(qty));
    return run(
      (c) => ({ ...c, products: c.products.map((p) => (p.id === id ? { ...p, stock, inStock: stock > 0 } : p)) }),
      supabase.from('products').update({ stock }).eq('id', id)
    );
  };

  // Restore the original data (server function, admins only)
  const resetCatalog = async () => {
    const error = await run(null, supabase.rpc('reset_catalog'));
    if (!error) await refresh();
    return error;
  };

  // The existing settings table limits writes to administrators.
  const saveCampusMap = async (positions) => {
    const verified = Object.fromEntries(mapMarkers(catalog.buildings, positions).map((b) => [b.id, { x: b.x, y: b.y }]));
    try {
      check(await supabase.from('settings').upsert({ key: 'campusMap', value: verified }));
      setCatalog((current) => ({ ...current, campusMap: verified }));
      return null;
    } catch (error) { return errorMessage(error); }
  };

  const value = useMemo(
    () => ({
      ...catalog,
      teams: teamsOf(catalog.stores),
      ready,
      loadError,
      refresh,
      getStore: (id) => catalog.stores.find((s) => s.id === id),
      getProduct: (id) => catalog.products.find((p) => p.id === id),
      saveStore,
      deleteStore,
      saveProduct,
      deleteProduct,
      setStock,
      resetCatalog,
      saveCampusMap,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog, ready, loadError, refresh]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
