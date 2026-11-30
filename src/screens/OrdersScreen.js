import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useApp } from '../context/AppContext';
import { AppButton, Badge, Chip, EmptyState, statusTone } from '../components/UI';
import { formatDate } from '../utils/time';
import { money, placeLabel } from '../utils/helpers';
import { customerStatusShort, isActiveOrder } from '../utils/orderStatus';
import { useDialog } from '../context/DialogContext';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const STATUS_FILTERS = ['All', 'Active', 'Delivered', 'Cancelled'];

// Past/active orders list; track → OrderTracking, reorder → Cart.
export default function OrdersScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const { orders, cart, reorder, reloadOrders } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: orders + catalog (stock for reorder).
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reloadOrders().catch(() => {}), catalog.refresh()]);
    setRefreshing(false);
  };
  const [storeFilter, setStoreFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('All');

  const filtered = useMemo(
    () =>
      orders.filter((o) => {
        if (storeFilter !== 'all' && o.storeId !== storeFilter) return false;
        if (statusFilter === 'Active') return isActiveOrder(o.status);
        if (statusFilter !== 'All') return o.status === statusFilter;
        return true;
      }),
    [orders, storeFilter, statusFilter]
  );

  // Rebuilds cart from an order and opens CartTab.
  const doReorder = (order) => {
    const count = reorder(order);
    if (!count) {
      showDialog('Reorder', 'None of the products of this order are available anymore.');
      return;
    }
    navigation.navigate('CartTab', { screen: 'Cart' });
  };

  // Reorder button: confirms if cart isn’t empty, then doReorder.
  const onReorder = (order) => {
    if (cart.items.length) {
      showDialog('Replace cart?', 'Your current cart will be replaced by the items of this order.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', onPress: () => doReorder(order) },
      ]);
    } else doReorder(order);
  };

  const header = (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={styles.filterLabel}>Store</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chip label="All stores" selected={storeFilter === 'all'} onPress={() => setStoreFilter('all')} />
        {catalog.stores.map((s) => (
          <Chip key={s.id} label={s.name} selected={storeFilter === s.id} onPress={() => setStoreFilter(s.id)} />
        ))}
      </ScrollView>
      <Text style={styles.filterLabel}>Status</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {STATUS_FILTERS.map((s) => (
          <Chip key={s} label={s} selected={statusFilter === s} onPress={() => setStatusFilter(s)} />
        ))}
      </ScrollView>
    </View>
  );

  // Order card: opens OrderTracking; Reorder / Track actions on the row.
  const renderOrder = ({ item: o }) => {
    const store = catalog.getStore(o.storeId);
    const tint = store?.color || colors.secondary;
    const count = o.items.reduce((s, i) => s + i.qty, 0);
    const finished = o.status === 'Delivered' || o.status === 'Cancelled';
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('OrderTracking', { orderId: o.id })}
        accessibilityRole="button"
        accessibilityLabel={`${o.storeName} order, ${customerStatusShort(o.status)}, ${money(o.total)}`}
      >
        {/* colored strip on the left: stretches to the card height (alignItems: stretch) */}
        <View style={[styles.strip, { backgroundColor: tint }]} />
        <View style={styles.cardBody}>
          <View style={styles.top}>
            <View style={[styles.logo, { backgroundColor: tint }]}>
              <Ionicons name={store?.icon || 'storefront'} size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.store}>{o.storeName}</Text>
              <Text style={styles.muted}>{formatDate(o.createdAt)}</Text>
            </View>
            <Badge label={customerStatusShort(o.status)} tone={statusTone(o.status)} />
          </View>

          <Text style={styles.items} numberOfLines={1}>
            {o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
          </Text>
          <Text style={styles.muted}>
            #{o.id} · {count} item(s) · {placeLabel(o.building, o.room)}
          </Text>

          <View style={styles.bottom}>
            <View>
              <Text style={styles.total}>{money(o.total)}</Text>
              {o.rating ? (
                <Text style={styles.rating}>
                  {'★'.repeat(o.rating)}
                  {'☆'.repeat(5 - o.rating)}
                </Text>
              ) : null}
            </View>
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.ghostBtn}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('OrderTracking', { orderId: o.id })}
                accessibilityRole="button"
              >
                <Text style={styles.ghostText}>{finished ? 'Details' : 'Track'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.solidBtn} activeOpacity={0.7} onPress={() => onReorder(o)} accessibilityRole="button" accessibilityLabel="Reorder">
                <Ionicons name="refresh" size={15} color={colors.onPrimary} />
                <Text style={styles.solidText}>Reorder</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={filtered}
      keyExtractor={(o) => o.id}
      renderItem={renderOrder}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListHeaderComponent={orders.length ? header : null}
      ListEmptyComponent={
        orders.length ? (
          <EmptyState icon="filter-outline" title="No matching orders" message="Try another store or status.">
            <AppButton
              title="Show all orders"
              variant="outline"
              onPress={() => {
                setStoreFilter('all');
                setStatusFilter('All');
              }}
            />
          </EmptyState>
        ) : (
          <EmptyState icon="receipt-outline" title="No orders yet" message="Your orders and their delivery status will appear here.">
            <AppButton title="Browse stores" icon="storefront-outline" onPress={() => navigation.navigate('HomeTab', { screen: 'Home' })} />
          </EmptyState>
        )
      }
    />
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    filterLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 4 },
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      marginBottom: spacing.lg,
      overflow: 'hidden',
      ...shadow(colors),
    },
    strip: { width: 6 },
    cardBody: { flex: 1, padding: spacing.lg },
    top: { flexDirection: 'row', alignItems: 'center' },
    logo: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    store: { fontSize: 16, fontWeight: '800', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    items: { fontSize: 14, color: colors.text, fontWeight: '600', marginTop: spacing.md },
    bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: spacing.md },
    total: { fontSize: 20, fontWeight: '900', color: colors.text },
    rating: { color: colors.text, fontSize: 14 },
    actions: { flexDirection: 'row', gap: spacing.sm },
    ghostBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
    ghostText: { fontWeight: '800', color: colors.text, fontSize: 13 },
    solidBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
    },
    solidText: { fontWeight: '800', color: colors.onPrimary, fontSize: 13 },
  });
