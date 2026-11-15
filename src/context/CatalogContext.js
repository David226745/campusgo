import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import campus from '../data/campus.json';
import { makeId } from '../utils/helpers';

// The campus catalog (stores, products, couriers, ...).
// It starts from the mock JSON file and is saved in AsyncStorage, so the admin's changes persist.
const CATALOG_KEY = 'campusgo2:catalog';

const seed = () => ({
  stores: campus.stores,
  products: campus.products,
  buildings: campus.buildings,
  deliverySlots: campus.deliverySlots,
  printPrices: campus.printPrices,
  couriers: campus.couriers,
});

// Stores that the app relies on and that cannot be deleted
export const PROTECTED_STORES = ['printing'];

// Available quantity of a product. Products saved before quantities existed
// only have `inStock`, so they fall back to a default quantity.
const DEFAULT_STOCK = 20;
export function stockOf(product) {
  if (!product) return 0;
  if (typeof product.stock === 'number') return Math.max(0, product.stock);
  return product.inStock ? DEFAULT_STOCK : 0;
}

// How many units of a product are already in a cart (all option variants together)
export function qtyInCart(cart, productId, exceptKey) {
  return cart.items.filter((i) => i.productId === productId && i.key !== exceptKey).reduce((sum, i) => sum + i.qty, 0);
}

// Products of the cart that are wanted in a larger quantity than what is available
// (e.g. the admin lowered the quantity, or another order took the last ones).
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

const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const [catalog, setCatalog] = useState(seed());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CATALOG_KEY).then((raw) => {
      if (raw) {
        const saved = { ...seed(), ...JSON.parse(raw) };
        // Catalogs saved before quantities existed: take the quantity from the mock data
        saved.products = saved.products.map((p) => {
          if (typeof p.stock === 'number') return p;
          const original = campus.products.find((o) => o.id === p.id);
          return { ...p, stock: p.inStock ? (original?.stock || DEFAULT_STOCK) : 0 };
        });
        setCatalog(saved);
      }
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(catalog));
  }, [catalog, ready]);

  // ---------- Stores ----------
  // Adds the store if it has no id yet, otherwise updates it
  const saveStore = (store) => {
    const id = store.id || `store-${makeId('')}`;
    setCatalog((c) => {
      const exists = c.stores.some((s) => s.id === id);
      const stores = exists ? c.stores.map((s) => (s.id === id ? { ...s, ...store, id } : s)) : [...c.stores, { ...store, id }];
      return { ...c, stores };
    });
    return id;
  };

  // Deleting a store also deletes its products
  const deleteStore = (id) => {
    if (PROTECTED_STORES.includes(id)) return false;
    setCatalog((c) => ({
      ...c,
      stores: c.stores.filter((s) => s.id !== id),
      products: c.products.filter((p) => p.storeId !== id),
    }));
    return true;
  };

  // ---------- Products ----------
  const saveProduct = (product) => {
    const id = product.id || makeId('p');
    setCatalog((c) => {
      const exists = c.products.some((p) => p.id === id);
      const products = exists
        ? c.products.map((p) => (p.id === id ? { ...p, ...product, id } : p))
        : [...c.products, { options: [], ...product, id }];
      return { ...c, products };
    });
    return id;
  };

  const deleteProduct = (id) => setCatalog((c) => ({ ...c, products: c.products.filter((p) => p.id !== id) }));

  // Set the available quantity of a product (0 = out of stock)
  const setStock = (id, qty) => {
    const stock = Math.max(0, Math.floor(qty));
    setCatalog((c) => ({ ...c, products: c.products.map((p) => (p.id === id ? { ...p, stock, inStock: stock > 0 } : p)) }));
  };

  // Change quantities after an order: sign -1 removes the ordered items from the
  // stock, sign +1 puts them back (cancelled order). Printing jobs have no stock.
  const adjustStock = (items, sign) =>
    setCatalog((c) => ({
      ...c,
      products: c.products.map((p) => {
        const ordered = items.filter((i) => i.productId === p.id).reduce((sum, i) => sum + i.qty, 0);
        if (!ordered) return p;
        const stock = Math.max(0, stockOf(p) + sign * ordered);
        return { ...p, stock, inStock: stock > 0 };
      }),
    }));

  // ---------- Couriers (delivery staff) ----------
  const addCourier = (name) => {
    const clean = name.trim();
    if (!clean || catalog.couriers.includes(clean)) return false;
    setCatalog((c) => ({ ...c, couriers: [...c.couriers, clean] }));
    return true;
  };

  const removeCourier = (name) => setCatalog((c) => ({ ...c, couriers: c.couriers.filter((n) => n !== name) }));

  // Restore the original mock data
  const resetCatalog = () => setCatalog(seed());

  const value = useMemo(
    () => ({
      ...catalog,
      ready,
      getStore: (id) => catalog.stores.find((s) => s.id === id),
      getProduct: (id) => catalog.products.find((p) => p.id === id),
      saveStore,
      deleteStore,
      saveProduct,
      deleteProduct,
      setStock,
      adjustStock,
      addCourier,
      removeCourier,
      resetCatalog,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog, ready]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
