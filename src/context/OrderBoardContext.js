import { notify } from '../lib/notify';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Vibration } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { check, errorMessage, supabase } from '../lib/supabase';
import { roleOf, useAuth } from './AuthContext';
import { toOrder } from './AppContext';
import { useCatalog } from './CatalogContext';

const BOARD_ROLES = ['admin', 'store', 'courier'];
const POLL_MS = 15000; // full reload, in case a live update was missed
const MAX_ORDERS = 200;
const chime = require('../../assets/sounds/new-order.wav');

// True if this role must act on the order (store approve / courier claim).
export function needsAction(order, role) {
  if (role === 'courier') return order.status === 'Ready' && !order.courierId;
  return order.status === 'Received'; // store team and admin: new orders to approve
}

const OrderBoardContext = createContext(null);

/**
 * Live order board of the admin, store teams and couriers.
 * Supabase only sends each account the orders it may see (Row Level Security):
 * admin = every order, store team = its stores' orders, courier = ready orders + own deliveries.
 */
// Live dispatch board for AdminOrders / StoreOrders / CourierOrders.
export function OrderBoardProvider({ children }) {
  const { user } = useAuth();
  const role = roleOf(user);
  const enabled = !!user && BOARD_ROLES.includes(role);
  const team = user?.duty?.team;
  const userId = user?.id;
  // whose board is loaded; a courier's delivery area is part of it, so changing the area
  // reloads the board (the server only sends ready orders of the area)
  const areaKey = role === 'courier' ? (user?.duty?.zones || []).join(',') : '';
  const boardKey = enabled ? `${userId}:${role}:${team || ''}:${areaKey}` : null;
  const player = useAudioPlayer(chime);
  const [board, setBoard] = useState({ key: null, orders: [] });
  const [error, setError] = useState(null);
  const rung = useRef(null); // ids that already rang (null before the first load: no sound for old orders)
  // Courier's delivery area: names of the buildings they deliver to (empty = all buildings).
  // Kept in a ref so changing it does not reload the board.
  const { buildings } = useCatalog();
  const zones = user?.duty?.zones;
  const myZoneNames = useMemo(() => (zones || []).map((id) => buildings.find((b) => b.id === id)?.name).filter(Boolean), [zones, buildings]);
  const zoneNames = useRef([]);
  useEffect(() => {
    zoneNames.current = myZoneNames;
  }, [myZoneNames]);
  const orders = useMemo(() => (board.key === boardKey ? board.orders : []), [board, boardKey]);
  const loading = !!boardKey && board.key !== boardKey;

  // Play chime + vibrate for new waiting orders on staff boards.
  const ring = useCallback(() => {
    try {
      player.seekTo(0);
      player.play();
    } catch (e) {
      console.warn('Could not play the notification sound:', e?.message);
    }
    if (Platform.OS !== 'web') Vibration.vibrate([0, 250, 150, 250]);
  }, [player]);

  // Fetch board orders, filter by role, alert on new work.
  const load = useCallback(async () => {
    const rows = check(await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(MAX_ORDERS));
    // a store team member or courier may also have placed orders as a customer: keep only their work
    const list = rows.map(toOrder).filter((o) => {
      if (role === 'store') return o.team === team;
      if (role === 'courier') return o.courierId === userId || needsAction(o, role);
      return true;
    });
    const waiting = list.filter((o) => needsAction(o, role)).map((o) => o.id);
    // only orders in the courier's delivery area ring and notify
    const inMyArea = (o) => role !== 'courier' || !zoneNames.current.length || zoneNames.current.includes(o.building);
    const fresh = rung.current ? waiting.filter((id) => !rung.current.has(id) && inMyArea(list.find((o) => o.id === id))) : [];
    if (fresh.length) {
      ring();
      notify(
        role === 'courier' ? 'Order ready for pickup' : 'New order',
        fresh.length > 1
          ? `${fresh.length} orders are waiting`
          : `Order #${fresh[0]} · ${list.find((o) => o.id === fresh[0])?.building || ''}`
      );
    }
    rung.current = new Set([...(rung.current || []), ...waiting]);
    setBoard({ key: boardKey, orders: list });
    setError(null);
  }, [role, team, userId, boardKey, ring]);

  // First load, live updates and a regular reload, with cleanup
  useEffect(() => {
    rung.current = null;
    if (!boardKey) return;
    let active = true;
    const refresh = () =>
      load().catch((e) => {
        if (!active) return;
        setError(errorMessage(e));
        setBoard((b) => (b.key === boardKey ? b : { key: boardKey, orders: [] })); // stop the spinner, show the error
      });
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    const channel = supabase
      .channel(`board-${boardKey}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refresh)
      .subscribe();
    return () => {
      active = false;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [boardKey, load]);

  // Run store/courier workflow RPC; updates board row on success.
  const act = useCallback(
    async (fn, orderId, action) => {
      const { data, error: err } = await supabase.rpc(fn, { p_order_id: orderId, p_action: action });
      if (err) {
        load().catch(() => {});
        return errorMessage(err);
      }
      const updated = toOrder(data);
      setBoard((b) => ({ ...b, orders: b.orders.map((o) => (o.id === updated.id ? updated : o)) }));
      return null;
    },
    [load]
  );

  const value = useMemo(
    () => ({
      orders,
      loading,
      error,
      waitingCount: orders.filter((o) => needsAction(o, role)).length,
      refresh: load,
      ring,
      // store team (and admin): 'approve' | 'ready' | 'reject'
      storeAction: (orderId, action) => act('store_update_order', orderId, action),
      // courier: 'accept' | 'pickup' | 'deliver'
      courierAction: (orderId, action) => act('courier_update_order', orderId, action),
    }),
    [orders, loading, error, role, load, ring, act]
  );

  return <OrderBoardContext.Provider value={value}>{children}</OrderBoardContext.Provider>;
}

export const useOrderBoard = () => useContext(OrderBoardContext);
