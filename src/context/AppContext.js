import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { check, errorMessage, supabase } from '../lib/supabase';
import { cacheGet, cacheSet } from '../lib/localCache';
import { deletePrintFiles } from '../lib/printFiles';
import { notify, setupNotifications } from '../lib/notify';
import { statusLabel } from '../utils/orderStatus';
import { useAuth } from './AuthContext';
import { stockOf, useCatalog } from './CatalogContext';

const emptyCart = () => ({ storeId: null, items: [] });

// ---------- database rows -> objects used by the screens ----------
// Map orders row → order object for Orders / Checkout / tracking screens.
export const toOrder = (r) => ({
  id: r.id,
  userId: r.user_id,
  storeId: r.store_id,
  storeName: r.store_name,
  team: r.team,
  customerName: r.customer_name,
  customerPhone: r.customer_phone,
  items: r.items,
  subtotal: Number(r.subtotal),
  fee: Number(r.fee),
  total: Number(r.total),
  building: r.building,
  room: r.room,
  locationNote: r.location_note || '', // "Other location": where the student is
  locationPhoto: r.location_photo || null, // path of the photo of the place
  slot: r.slot,
  payment: r.payment,
  status: r.status,
  statusTimes: r.status_times || {},
  courier: r.courier,
  courierId: r.courier_id,
  courierPhone: r.courier_phone,
  rating: r.rating,
  comment: r.comment,
  createdAt: r.created_at,
});
const toTransaction = (r) => ({ id: r.id, type: r.type, amount: Number(r.amount), label: r.label, date: r.created_at });
const toLocation = (r) => ({ id: r.id, label: r.label, buildingId: r.building_id, room: r.room });

const AppContext = createContext(null);

/**
 * Data of the signed-in user.
 * Source of truth: Supabase. Mirror on the phone: AsyncStorage (localCache),
 * so the same cart / orders / wallet / locations appear after a restart.
 */
// Student cart, orders, wallet, Whish, and locations for the ordering flow.
export function AppProvider({ children }) {
  const { user } = useAuth();
  const catalog = useCatalog();
  const [cart, setCart] = useState(emptyCart());
  const [orders, setOrders] = useState([]);
  const [wallet, setWallet] = useState({ balance: 0, transactions: [] });
  const [locations, setLocations] = useState([]);
  // Dummy Whish Money account: null when not linked, else { phone, holderName, balance, transactions }
  const [whish, setWhish] = useState(null);
  const [loadedFor, setLoadedFor] = useState(null); // id of the user whose data is loaded
  const loaded = !!user && loadedFor === user.id;
  const cartFromServer = useRef(false); // true while the cart is being set from Supabase (no need to save it back)
  const lastStatus = useRef(null); // order id -> status, to notify when the store or the courier changes it

  // ---------- loading ----------
  // Fetch user's orders + notify on status change; OrdersScreen / OrderTrackingScreen.
  const loadOrders = useCallback(async () => {
    const rows = check(await supabase.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }));
    const list = rows.map(toOrder);
    // Notification when the status of an order changes (not on the first load)
    if (lastStatus.current) {
      list.forEach((o) => {
        const before = lastStatus.current[o.id];
        if (before && before !== o.status) {
          notify(`${o.storeName}: ${statusLabel(o.status)}`, o.status === 'Delivered' ? 'Enjoy! You can rate your order.' : `Order #${o.id}`);
        }
      });
    }
    lastStatus.current = Object.fromEntries(list.map((o) => [o.id, o.status]));
    setOrders(list);
    cacheSet(user.id, 'orders', list);
  }, [user?.id]);

  // Fetch wallet balance + history; WalletScreen / CheckoutScreen.
  const loadWallet = useCallback(async () => {
    const [profile, transactions] = await Promise.all([
      supabase.from('profiles').select('wallet_balance').eq('id', user.id).single(),
      supabase.from('wallet_transactions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]).then((results) => results.map(check));
    const next = { balance: Number(profile.wallet_balance), transactions: transactions.map(toTransaction) };
    setWallet(next);
    cacheSet(user.id, 'wallet', next);
  }, [user?.id]);

  // Fetch cart from Supabase; CartScreen / ProductDetails / Printing.
  const loadCart = useCallback(async () => {
    const row = check(await supabase.from('carts').select('store_id, items').eq('user_id', user.id).maybeSingle());
    cartFromServer.current = true;
    const next = row ? { storeId: row.store_id, items: row.items || [] } : emptyCart();
    setCart(next);
    cacheSet(user.id, 'cart', next);
  }, [user?.id]);

  // Fetch linked Whish account + txs; WhishScreen / CheckoutScreen.
  const loadWhish = useCallback(async () => {
    const [account, transactions] = await Promise.all([
      supabase.from('whish_accounts').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('whish_transactions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]).then((results) => results.map(check));
    const next = account
      ? { phone: account.phone, holderName: account.holder_name, balance: Number(account.balance), transactions: transactions.map(toTransaction) }
      : null;
    setWhish(next);
    cacheSet(user.id, 'whish', next);
  }, [user?.id]);

  // Fetch saved delivery spots; ProfileScreen / CheckoutScreen.
  const loadLocations = useCallback(async () => {
    const rows = check(await supabase.from('saved_locations').select('*').eq('user_id', user.id).order('created_at'));
    const next = rows.map(toLocation);
    setLocations(next);
    cacheSet(user.id, 'locations', next);
  }, [user?.id]);

  useEffect(() => {
    lastStatus.current = null;
    if (!user) {
      setOrders([]);
      setWallet({ balance: 0, transactions: [] });
      setLocations([]);
      setWhish(null);
      setCart(emptyCart());
      setLoadedFor(null);
      return;
    }
    let active = true;
    (async () => {
      // 1) show the phone mirror right away  2) refresh from Supabase and rewrite the mirror
      const [cachedCart, cachedOrders, cachedWallet, cachedLocations, cachedWhish] = await Promise.all([
        cacheGet(user.id, 'cart'),
        cacheGet(user.id, 'orders', []),
        cacheGet(user.id, 'wallet'),
        cacheGet(user.id, 'locations', []),
        cacheGet(user.id, 'whish'),
      ]);
      if (!active) return;
      if (cachedCart) {
        cartFromServer.current = true;
        setCart(cachedCart);
      }
      if (cachedOrders?.length) {
        lastStatus.current = Object.fromEntries(cachedOrders.map((o) => [o.id, o.status]));
        setOrders(cachedOrders);
      }
      if (cachedWallet) setWallet(cachedWallet);
      if (cachedLocations) setLocations(cachedLocations);
      if (cachedWhish !== null && cachedWhish !== undefined) setWhish(cachedWhish);

      try {
        await Promise.all([loadCart(), loadOrders(), loadWallet(), loadLocations(), loadWhish()]);
        setupNotifications(); // asks for permission once
      } catch (e) {
        console.warn('Could not load your data:', errorMessage(e));
      } finally {
        if (active) setLoadedFor(user.id);
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id, loadCart, loadOrders, loadWallet, loadLocations, loadWhish]);

  // Save the cart in Supabase and mirror it on the phone (grouped: at most one save every 400 ms)
  useEffect(() => {
    if (!loaded) return;
    if (cartFromServer.current) {
      cartFromServer.current = false; // this change came from Supabase / the local cache
      return;
    }
    cacheSet(user.id, 'cart', cart);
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

  // Keep the phone mirror in sync with whatever the screens just changed
  useEffect(() => {
    if (!loaded) return;
    cacheSet(user.id, 'orders', orders);
  }, [orders, loaded, user?.id]);
  useEffect(() => {
    if (!loaded) return;
    cacheSet(user.id, 'wallet', wallet);
  }, [wallet, loaded, user?.id]);
  useEffect(() => {
    if (!loaded) return;
    cacheSet(user.id, 'locations', locations);
  }, [locations, loaded, user?.id]);
  useEffect(() => {
    if (!loaded) return;
    cacheSet(user.id, 'whish', whish);
  }, [whish, loaded, user?.id]);

  // Live updates of the user's orders (the store and the courier change the status), with cleanup
  useEffect(() => {
    if (!loaded) return;
    const channel = supabase
      .channel(`orders-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${user.id}` }, () => {
        loadOrders().catch(() => {});
        // a store rejecting an order refunds the wallet or Whish
        loadWallet().catch(() => {});
        loadWhish().catch(() => {});
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loaded, user?.id, loadOrders, loadWallet, loadWhish]);

  const cartCount = cart.items.reduce((sum, i) => sum + i.qty, 0);
  const cartSubtotal = cart.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);

  // ---------- Cart (on the phone) ----------
  // Delete unused print uploads when cart lines are dropped (PrintingScreen / Cart).
  const dropFiles = (items) => {
    const inOrders = new Set(orders.flatMap((o) => o.items.map((i) => i.filePath)));
    deletePrintFiles(items.map((i) => i.filePath).filter((p) => p && !inOrders.has(p)));
  };

  // Add item (or replace store); ProductDetails / StoreMenu / Printing → Cart.
  const addToCart = (storeId, item, { replace = false } = {}) => {
    if (!replace && cart.storeId && cart.storeId !== storeId && cart.items.length > 0) {
      return 'other_store';
    }
    if (replace || cart.storeId !== storeId) dropFiles(cart.items);
    setCart((c) => {
      const base = replace || c.storeId !== storeId ? [] : c.items;
      const existing = base.find((i) => i.key === item.key);
      const items = existing ? base.map((i) => (i.key === item.key ? { ...i, qty: i.qty + item.qty } : i)) : [...base, item];
      return { storeId, items };
    });
    return 'ok';
  };

  // Change line qty on CartScreen (qty ≤ 0 removes the line).
  const updateQty = (itemKey, delta) =>
    setCart((c) => {
      const items = c.items.map((i) => (i.key === itemKey ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0);
      return { storeId: items.length ? c.storeId : null, items };
    });

  // Remove one cart line and its print file; CartScreen.
  const removeItem = (itemKey) => {
    dropFiles(cart.items.filter((i) => i.key === itemKey));
    updateQty(itemKey, -Infinity);
  };
  // Empty the cart and drop unused print files; CartScreen.
  const clearCart = () => {
    dropFiles(cart.items);
    setCart(emptyCart());
  };

  // ---------- Orders (server functions) ----------
  // Place order (stock + pay); CheckoutScreen → OrderTrackingScreen.
  const placeOrder = async ({ store, building, room, slot, payment, locationNote = null, locationPhoto = null }) => {
    const { data, error } = await supabase.rpc('place_order', {
      p_store_id: store.id,
      p_items: cart.items,
      p_building: building,
      p_room: room,
      p_slot: slot,
      p_payment: payment,
      p_location_note: locationNote,
      p_location_photo: locationPhoto,
    });
    if (error) {
      catalog.refresh(); // the stock may have changed
      return { error: errorMessage(error) };
    }
    const order = toOrder(data);
    setOrders((list) => [order, ...list]);
    setCart(emptyCart());
    loadWallet().catch(() => {});
    if (payment === 'whish') loadWhish().catch(() => {});
    catalog.refresh(); // new stock quantities
    return { order };
  };

  // Submit rating after delivery; OrderTrackingScreen.
  const updateOrder = async (id, { rating, comment }) => {
    const { data, error } = await supabase.rpc('rate_order', { p_order_id: id, p_rating: rating, p_comment: comment || '' });
    if (error) return errorMessage(error);
    setOrders((list) => list.map((o) => (o.id === id ? toOrder(data) : o)));
    return null;
  };

  // Cancel unconfirmed order (refund + restock); OrderTrackingScreen.
  const cancelOrder = async (id) => {
    const { data, error } = await supabase.rpc('cancel_order', { p_order_id: id });
    if (error) {
      loadOrders().catch(() => {});
      return errorMessage(error);
    }
    setOrders((list) => list.map((o) => (o.id === id ? toOrder(data) : o)));
    loadWallet().catch(() => {});
    loadWhish().catch(() => {});
    catalog.refresh();
    return null;
  };

  // Copy a past order into the cart (stock-capped); OrdersScreen → Cart.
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
    dropFiles(cart.items.filter((i) => !items.some((n) => n.filePath && n.filePath === i.filePath)));
    setCart({ storeId: items.length ? order.storeId : null, items });
    return items.length;
  };

  // ---------- Wallet ----------
  // Add funds to CampusGo wallet; WalletScreen.
  const topUp = async (amount) => {
    const { error } = await supabase.rpc('top_up', { p_amount: amount });
    if (error) return errorMessage(error);
    await loadWallet();
    return null;
  };

  // ---------- Dummy Whish Money account (simulated, no real payment) ----------
  // Shared Whish RPC helper used by WhishScreen actions.
  const runWhish = async (request, reloadWallet = false) => {
    const { error } = await request;
    if (error) return errorMessage(error);
    await Promise.all([loadWhish(), reloadWallet ? loadWallet() : null]);
    return null;
  };
  // Link dummy Whish account; WhishScreen.
  const linkWhish = (phone, holderName) => runWhish(supabase.rpc('link_whish', { p_phone: phone, p_holder: holderName }));
  // Unlink Whish account; WhishScreen.
  const unlinkWhish = () => runWhish(supabase.rpc('unlink_whish'));
  // Add demo Whish balance; WhishScreen.
  const addWhishDemoFunds = () => runWhish(supabase.rpc('whish_add_demo_funds'));
  // Move Whish money into CampusGo wallet; WhishScreen / WalletScreen.
  const topUpFromWhish = (amount) => runWhish(supabase.rpc('whish_top_up_wallet', { p_amount: amount }), true);

  // ---------- Saved locations ----------
  // Save a delivery location; ProfileScreen / CheckoutScreen.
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

  // Delete a saved location; ProfileScreen.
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
      whish,
      linkWhish,
      unlinkWhish,
      addWhishDemoFunds,
      topUpFromWhish,
      addLocation,
      removeLocation,
      // Pull-to-refresh helpers (Orders, Wallet, Cart, Profile, Whish, tracking)
      reloadOrders: loadOrders,
      reloadWallet: loadWallet,
      reloadCart: loadCart,
      reloadWhish: loadWhish,
      reloadLocations: loadLocations,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cart, orders, wallet, locations, whish, loaded, catalog]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
