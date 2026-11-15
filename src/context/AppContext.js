import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { stockOf, useCatalog } from './CatalogContext';
import { makeId } from '../utils/helpers';

export const ORDER_STEPS = ['Received', 'Preparing', 'On the way', 'Delivered'];
export const STEP_INTERVAL_MS = 6000; // simulated: status changes every 6 seconds

const isActive = (status) => status !== 'Delivered' && status !== 'Cancelled';

const emptyState = () => ({
  cart: { storeId: null, items: [] },
  wallet: {
    balance: 20,
    transactions: [
      { id: makeId('T'), type: 'credit', amount: 20, label: 'Welcome credit', date: new Date().toISOString() },
    ],
  },
  orders: [],
  locations: [],
});

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { user } = useAuth();
  const catalog = useCatalog();
  const [state, setState] = useState(emptyState());
  // Which user's data is currently in `state` (avoids saving one user's data under another key)
  const [loadedKey, setLoadedKey] = useState(null);
  const key = user ? `campusgo2:data:${user.email}` : null;
  const loaded = key !== null && loadedKey === key;

  // Load the data of the logged-in user
  useEffect(() => {
    if (!key) return;
    let active = true;
    AsyncStorage.getItem(key).then((raw) => {
      if (!active) return;
      setState(raw ? JSON.parse(raw) : emptyState());
      setLoadedKey(key);
    });
    return () => {
      active = false;
    };
  }, [key]);

  // Persist cart, wallet, orders and locations whenever they change
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(key, JSON.stringify(state));
  }, [state, key, loaded]);

  // Simulated order tracking: every active order moves to its next status
  // STEP_INTERVAL_MS after its previous one. Runs app-wide (not only on the
  // tracking screen) so orders keep progressing while the user browses.
  const hasActiveOrder = state.orders.some((o) => isActive(o.status));
  useEffect(() => {
    if (!loaded || !hasActiveOrder) return;
    const timer = setInterval(() => {
      setState((s) => {
        const now = Date.now();
        let changed = false;
        const orders = s.orders.map((o) => {
          if (!isActive(o.status)) return o;
          const last = new Date(o.statusTimes?.[o.status] || o.createdAt).getTime();
          if (now - last < STEP_INTERVAL_MS) return o;
          changed = true;
          const next = ORDER_STEPS[ORDER_STEPS.indexOf(o.status) + 1];
          return { ...o, status: next, statusTimes: { ...o.statusTimes, [next]: new Date(now).toISOString() } };
        });
        return changed ? { ...s, orders } : s;
      });
    }, 1000);
    return () => clearInterval(timer); // cleanup when no order is active or the user logs out
  }, [loaded, hasActiveOrder]);

  const cart = state.cart;
  const cartCount = cart.items.reduce((sum, i) => sum + i.qty, 0);
  const cartSubtotal = cart.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);

  // ---------- Cart ----------
  // Returns 'other_store' if the cart already contains items from another store.
  const addToCart = (storeId, item, { replace = false } = {}) => {
    if (!replace && cart.storeId && cart.storeId !== storeId && cart.items.length > 0) {
      return 'other_store';
    }
    setState((s) => {
      const base = replace || s.cart.storeId !== storeId ? [] : s.cart.items;
      const existing = base.find((i) => i.key === item.key);
      const items = existing
        ? base.map((i) => (i.key === item.key ? { ...i, qty: i.qty + item.qty } : i))
        : [...base, item];
      return { ...s, cart: { storeId, items } };
    });
    return 'ok';
  };

  const updateQty = (itemKey, delta) =>
    setState((s) => {
      const items = s.cart.items
        .map((i) => (i.key === itemKey ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0);
      return { ...s, cart: { storeId: items.length ? s.cart.storeId : null, items } };
    });

  const removeItem = (itemKey) => updateQty(itemKey, -Infinity);

  const clearCart = () => setState((s) => ({ ...s, cart: { storeId: null, items: [] } }));

  // ---------- Orders ----------
  const placeOrder = ({ store, building, room, slot, payment, subtotal, fee, total }) => {
    const order = {
      id: makeId('CG'),
      storeId: store.id,
      storeName: store.name,
      items: cart.items,
      subtotal,
      fee,
      total,
      building,
      room,
      slot,
      payment,
      status: 'Received',
      courier: catalog.couriers.length ? catalog.couriers[Math.floor(Math.random() * catalog.couriers.length)] : 'Campus courier',
      createdAt: new Date().toISOString(),
      rating: null,
      comment: '',
    };
    order.statusTimes = { Received: order.createdAt }; // time each status was reached
    setState((s) => {
      let wallet = s.wallet;
      if (payment === 'wallet') {
        wallet = {
          balance: +(wallet.balance - total).toFixed(2),
          transactions: [
            { id: makeId('T'), type: 'debit', amount: total, label: `Order ${order.id} – ${store.name}`, date: order.createdAt },
            ...wallet.transactions,
          ],
        };
      }
      return { ...s, wallet, orders: [order, ...s.orders], cart: { storeId: null, items: [] } };
    });
    catalog.adjustStock(order.items, -1); // the ordered quantities leave the stock
    return order;
  };

  const updateOrder = (id, patch) =>
    setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));

  const cancelOrder = (id) => {
    const cancelled = state.orders.find((o) => o.id === id);
    if (!cancelled || cancelled.status !== 'Received') return;
    catalog.adjustStock(cancelled.items, +1); // put the quantities back in stock
    setState((s) => {
      const order = s.orders.find((o) => o.id === id);
      if (!order || order.status !== 'Received') return s;
      let wallet = s.wallet;
      if (order.payment === 'wallet') {
        wallet = {
          balance: +(wallet.balance + order.total).toFixed(2),
          transactions: [
            { id: makeId('T'), type: 'credit', amount: order.total, label: `Refund – order ${order.id}`, date: new Date().toISOString() },
            ...wallet.transactions,
          ],
        };
      }
      const now = new Date().toISOString();
      return {
        ...s,
        wallet,
        orders: s.orders.map((o) =>
          o.id === id ? { ...o, status: 'Cancelled', statusTimes: { ...o.statusTimes, Cancelled: now } } : o
        ),
      };
    });
  };

  // Copy the items of a previous order into the cart.
  // Quantities are limited to what is still available; products that are out of stock are skipped.
  const reorder = (order) => {
    const used = {}; // quantity already taken per product (an order can hold several variants)
    const items = [];
    order.items.forEach((i) => {
      if (i.productId === 'print-job') return items.push(i); // printing jobs have no stock
      const p = catalog.products.find((pr) => pr.id === i.productId);
      if (!p) return; // product deleted by the admin
      const qty = Math.min(i.qty, stockOf(p) - (used[p.id] || 0));
      if (qty <= 0) return;
      used[p.id] = (used[p.id] || 0) + qty;
      items.push({ ...i, qty });
    });
    setState((s) => ({ ...s, cart: { storeId: items.length ? order.storeId : null, items } }));
    return items.length;
  };

  // ---------- Wallet ----------
  const topUp = (amount) =>
    setState((s) => ({
      ...s,
      wallet: {
        balance: +(s.wallet.balance + amount).toFixed(2),
        transactions: [
          { id: makeId('T'), type: 'credit', amount, label: 'Wallet top-up', date: new Date().toISOString() },
          ...s.wallet.transactions,
        ],
      },
    }));

  // ---------- Saved locations ----------
  const addLocation = (loc) =>
    setState((s) => ({ ...s, locations: [...s.locations, { id: makeId('L'), ...loc }] }));

  const removeLocation = (id) =>
    setState((s) => ({ ...s, locations: s.locations.filter((l) => l.id !== id) }));

  const value = useMemo(
    () => ({
      ...state,
      loaded,
      cartCount,
      cartSubtotal,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      placeOrder,
      updateOrder,
      cancelOrder,
      reorder,
      topUp,
      addLocation,
      removeLocation,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, loaded, catalog]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
