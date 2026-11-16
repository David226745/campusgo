import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { check, errorMessage, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { stockOf, useCatalog } from './CatalogContext';

export const ORDER_STEPS = ['Received', 'Preparing', 'On the way', 'Delivered'];
export const STEP_INTERVAL_MS = 6000; // simulated: status changes every 6 seconds (on the server)
const TRACKING_POLL_MS = 2000; // how often the app asks the server to move active orders forward

const isActive = (status) => status !== 'Delivered' && status !== 'Cancelled';
const emptyCart = () => ({ storeId: null, items: [] });

// ---------- database rows -> objects used by the screens ----------
const toOrder = (r) => ({
  id: r.id,
  storeId: r.store_id,
  storeName: r.store_name,
  items: r.items,
  subtotal: Number(r.subtotal),
  fee: Number(r.fee),
  total: Number(r.total),
  building: r.building,
  room: r.room,
  slot: r.slot,
  payment: r.payment,
  status: r.status,
  statusTimes: r.status_times || {},
  courier: r.courier,
  rating: r.rating,
  comment: r.comment,
  createdAt: r.created_at,
});
const toTransaction = (r) => ({ id: r.id, type: r.type, amount: Number(r.amount), label: r.label, date: r.created_at });
const toLocation = (r) => ({ id: r.id, label: r.label, buildingId: r.building_id, room: r.room });

const AppContext = createContext(null);

/**
 * Data of the signed-in user, all stored in Supabase:
 * cart, orders, wallet and saved locations.
 */
export function AppProvider({ children }) {
  const { user } = useAuth();
  const catalog = useCatalog();
  const [cart, setCart] = useState(emptyCart());
  const [orders, setOrders] = useState([]);
  const [wallet, setWallet] = useState({ balance: 0, transactions: [] });
  const [locations, setLocations] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null); // id of the user whose data is loaded
  const loaded = !!user && loadedFor === user.id;
  const cartFromServer = useRef(false); // true while the cart is being set from Supabase (no need to save it back)

  // ---------- loading ----------
  const loadOrders = useCallback(async () => {
    const rows = check(await supabase.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }));
    setOrders(rows.map(toOrder));
  }, [user?.id]);

  const loadWallet = useCallback(async () => {
    const [profile, transactions] = await Promise.all([
      supabase.from('profiles').select('wallet_balance').eq('id', user.id).single(),
      supabase.from('wallet_transactions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]).then((results) => results.map(check));
    setWallet({ balance: Number(profile.wallet_balance), transactions: transactions.map(toTransaction) });
  }, [user?.id]);

  const loadCart = useCallback(async () => {
    const row = check(await supabase.from('carts').select('store_id, items').eq('user_id', user.id).maybeSingle());
    cartFromServer.current = true;
    setCart(row ? { storeId: row.store_id, items: row.items || [] } : emptyCart());
  }, [user?.id]);

  const loadLocations = useCallback(async () => {
    const rows = check(await supabase.from('saved_locations').select('*').eq('user_id', user.id).order('created_at'));
    setLocations(rows.map(toLocation));
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setWallet({ balance: 0, transactions: [] });
      setLocations([]);
      setCart(emptyCart());
      setLoadedFor(null);
      return;
    }
    let active = true;
    (async () => {
      try {
        await Promise.all([loadCart(), loadOrders(), loadWallet(), loadLocations()]);
      } catch (e) {
        console.warn('Could not load your data:', errorMessage(e));
      } finally {
        if (active) setLoadedFor(user.id);
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id, loadCart, loadOrders, loadWallet, loadLocations]);

  // Save the cart in Supabase after each change (grouped: at most one save every 400 ms)
  useEffect(() => {
    if (!loaded) return;
    if (cartFromServer.current) {
      cartFromServer.current = false; // this change came from Supabase itself
      return;
    }
    const timer = setTimeout(() => {
      supabase
        .from('carts')
        .upsert({ user_id: user.id, store_id: cart.storeId, items: cart.items, updated_at: new Date().toISOString() })
        .then(({ error }) => {
          if (error) console.warn('Could not save the cart:', errorMessage(error));
        });
    }, 400);
    return () => clearTimeout(timer); // cleanup: a newer change replaces this save
  }, [cart, loaded, user?.id]);

  // Live updates of the user's orders (e.g. status changes), with cleanup
  useEffect(() => {
    if (!loaded) return;
    const channel = supabase
      .channel(`orders-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${user.id}` }, () =>
        loadOrders().catch(() => {})
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loaded, user?.id, loadOrders]);

  // Simulated order tracking: while an order is in progress, ask the server every
  // 2 seconds to move it forward (it changes status every 6 seconds), with cleanup.
  const hasActiveOrder = orders.some((o) => isActive(o.status));
  useEffect(() => {
    if (!loaded || !hasActiveOrder) return;
    const timer = setInterval(async () => {
      const { data, error } = await supabase.rpc('advance_orders');
      if (!error && data > 0) loadOrders().catch(() => {});
    }, TRACKING_POLL_MS);
    return () => clearInterval(timer);
  }, [loaded, hasActiveOrder, loadOrders]);

  const cartCount = cart.items.reduce((sum, i) => sum + i.qty, 0);
  const cartSubtotal = cart.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);

  // ---------- Cart (on the phone) ----------
  // Returns 'other_store' if the cart already contains items from another store.
  const addToCart = (storeId, item, { replace = false } = {}) => {
    if (!replace && cart.storeId && cart.storeId !== storeId && cart.items.length > 0) {
      return 'other_store';
    }
    setCart((c) => {
      const base = replace || c.storeId !== storeId ? [] : c.items;
      const existing = base.find((i) => i.key === item.key);
      const items = existing ? base.map((i) => (i.key === item.key ? { ...i, qty: i.qty + item.qty } : i)) : [...base, item];
      return { storeId, items };
    });
    return 'ok';
  };

  const updateQty = (itemKey, delta) =>
    setCart((c) => {
      const items = c.items.map((i) => (i.key === itemKey ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0);
      return { storeId: items.length ? c.storeId : null, items };
    });

  const removeItem = (itemKey) => updateQty(itemKey, -Infinity);
  const clearCart = () => setCart(emptyCart());

  // ---------- Orders (server functions) ----------
  // Places the order on the server: checks and takes the stock, charges the wallet.
  // Returns { order } or { error }.
  const placeOrder = async ({ store, building, room, slot, payment }) => {
    const { data, error } = await supabase.rpc('place_order', {
      p_store_id: store.id,
      p_items: cart.items,
      p_building: building,
      p_room: room,
      p_slot: slot,
      p_payment: payment,
    });
    if (error) {
      catalog.refresh(); // the stock may have changed
      return { error: errorMessage(error) };
    }
    const order = toOrder(data);
    setOrders((list) => [order, ...list]);
    setCart(emptyCart());
    loadWallet().catch(() => {});
    catalog.refresh(); // new stock quantities
    return { order };
  };

  // Rating after delivery (the only change a student can make to an order)
  const updateOrder = async (id, { rating, comment }) => {
    const { data, error } = await supabase.rpc('rate_order', { p_order_id: id, p_rating: rating, p_comment: comment || '' });
    if (error) return errorMessage(error);
    setOrders((list) => list.map((o) => (o.id === id ? toOrder(data) : o)));
    return null;
  };

  // Cancels an order that is still "Received": stock back, wallet refunded
  const cancelOrder = async (id) => {
    const { data, error } = await supabase.rpc('cancel_order', { p_order_id: id });
    if (error) {
      loadOrders().catch(() => {});
      return errorMessage(error);
    }
    setOrders((list) => list.map((o) => (o.id === id ? toOrder(data) : o)));
    loadWallet().catch(() => {});
    catalog.refresh();
    return null;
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
    setCart({ storeId: items.length ? order.storeId : null, items });
    return items.length;
  };

  // ---------- Wallet ----------
  const topUp = async (amount) => {
    const { error } = await supabase.rpc('top_up', { p_amount: amount });
    if (error) return errorMessage(error);
    await loadWallet();
    return null;
  };

  // ---------- Saved locations ----------
  const addLocation = async (loc) => {
    const { data, error } = await supabase
      .from('saved_locations')
      .insert({ user_id: user.id, label: loc.label, building_id: loc.buildingId, room: loc.room })
      .select()
      .single();
    if (error) return errorMessage(error);
    setLocations((list) => [...list, toLocation(data)]);
    return null;
  };

  const removeLocation = async (id) => {
    setLocations((list) => list.filter((l) => l.id !== id));
    const { error } = await supabase.from('saved_locations').delete().eq('id', id);
    if (error) loadLocations().catch(() => {});
  };

  const value = useMemo(
    () => ({
      cart,
      orders,
      wallet,
      locations,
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
      reloadOrders: loadOrders,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cart, orders, wallet, locations, loaded, catalog]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
