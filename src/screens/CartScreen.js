import React, { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cartStockProblems, qtyInCart, stockOf, useCatalog } from '../context/CatalogContext';
import { useApp } from '../context/AppContext';
import { AppButton, Card, EmptyState, Photo, QuantityStepper, Row } from '../components/UI';
import { isStoreOpen } from '../utils/time';
import { deliveryFeeFor, FREE_DELIVERY_FROM, MIN_ORDER, money } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Cart lines and totals; Checkout when valid, or Home when empty.
export default function CartScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const { cart, cartSubtotal, updateQty, removeItem, clearCart, reloadCart } = useApp();
  const store = catalog.getStore(cart.storeId);
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: cart lines + catalog stock for qty limits.
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reloadCart().catch(() => {}), catalog.refresh()]);
    setRefreshing(false);
  };
  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />;

  if (!cart.items.length) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={{ flexGrow: 1 }} refreshControl={refreshControl}>
        <EmptyState icon="bag-handle-outline" title="Your cart is empty" message="Browse the campus stores and add something tasty.">
          <AppButton title="Browse stores" icon="storefront-outline" onPress={() => navigation.navigate('HomeTab', { screen: 'Home' })} />
        </EmptyState>
      </ScrollView>
    );
  }

  // The store may have been removed by the admin after the items were added
  if (!store) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={{ flexGrow: 1 }} refreshControl={refreshControl}>
        <EmptyState icon="storefront-outline" title="Store not available" message="The store of the items in your cart no longer exists.">
          <AppButton title="Empty cart" onPress={clearCart} />
        </EmptyState>
      </ScrollView>
    );
  }

  const fee = deliveryFeeFor(cartSubtotal);
  const total = cartSubtotal + fee;
  const belowMin = cartSubtotal < MIN_ORDER;
  const open = isStoreOpen(store);
  // Progress towards free delivery, between 0 and 1 (used as a percentage width)
  const progress = Math.min(cartSubtotal / FREE_DELIVERY_FROM, 1);
  // Items wanted in a larger quantity than what is available now
  const stockProblems = cartStockProblems(cart, catalog.products);

  // Max qty for a line: catalog stock minus other cart lines of the same product.
  const maxFor = (item) => stockOf(catalog.getProduct(item.productId)) - qtyInCart(cart, item.productId, item.key);

  // Confirm dialog before clearCart (header “Empty cart”).
  const confirmClear = () =>
    showDialog('Empty cart?', 'All items will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Empty', style: 'destructive', onPress: clearCart },
    ]);

  // One cart row: qty stepper / print tag, remove, stock warnings.
  const renderItem = ({ item }) => (
    <View style={styles.item}>
      <Photo uri={item.image} emoji={item.emoji} emojiSize={30} style={styles.image} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>
        {item.details ? (
          <Text style={styles.details} numberOfLines={2}>
            {item.details}
          </Text>
        ) : null}
        <View style={styles.itemBottom}>
          <Text style={styles.price}>{money(item.unitPrice * item.qty)}</Text>
          {item.fixedQty ? (
            <Text style={styles.printTag}>Printing job</Text>
          ) : (
            <QuantityStepper value={item.qty} min={0} max={maxFor(item)} onChange={(v) => updateQty(item.key, v - item.qty)} />
          )}
        </View>
        {/* Availability of this line */}
        {!item.fixedQty && item.qty > maxFor(item) ? (
          <Text style={styles.stockWarn}>
            {maxFor(item) > 0 ? `Only ${maxFor(item)} available — reduce the quantity` : 'No longer available — remove it'}
          </Text>
        ) : !item.fixedQty && item.qty === maxFor(item) ? (
          <Text style={styles.stockMax}>Maximum available reached</Text>
        ) : null}
      </View>
      <TouchableOpacity onPress={() => removeItem(item.key)} style={styles.remove} hitSlop={8}>
        <Ionicons name="close" size={16} color={colors.danger} />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={cart.items}
        keyExtractor={(i) => i.key}
        renderItem={renderItem}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 24 }}
        refreshControl={refreshControl}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={[styles.storeIcon, { backgroundColor: store.color }]}>
              <Ionicons name={store.icon} size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.from}>Ordering from</Text>
              <Text style={styles.storeName}>{store.name}</Text>
            </View>
            <TouchableOpacity onPress={confirmClear} hitSlop={8}>
              <Text style={styles.clear}>Empty cart</Text>
            </TouchableOpacity>
          </View>
        }
        ListFooterComponent={
          <View>
            {/* Free-delivery progress bar: inner bar width is a percentage */}
            <Card style={{ marginTop: spacing.sm }}>
              <Text style={styles.progressText}>
                {fee === 0 ? '🎉 You get free delivery!' : `Add ${money(FREE_DELIVERY_FROM - cartSubtotal)} more for free delivery`}
              </Text>
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${progress * 100}%` }]} />
              </View>
            </Card>

            <Card style={{ marginTop: spacing.md }}>
              <Row label="Subtotal" value={money(cartSubtotal)} />
              <Row label="Delivery fee" value={fee === 0 ? 'Free' : money(fee)} />
              <View style={styles.divider} />
              <Row label="Total" value={money(total)} bold />
              {belowMin ? <Text style={styles.warn}>Minimum order is {money(MIN_ORDER)}.</Text> : null}
              {!open ? <Text style={styles.warn}>{store.name} is closed. You can&apos;t order right now.</Text> : null}
              {stockProblems.map((p) => (
                <Text key={p.id} style={styles.warn}>
                  {p.name}: you asked for {p.wanted}, only {p.available} available.
                </Text>
              ))}
            </Card>
          </View>
        }
      />
      <View style={styles.footer}>
        <AppButton title={`Checkout · ${money(total)}`} icon="arrow-forward" disabled={belowMin || !open || stockProblems.length > 0} onPress={() => navigation.navigate('Checkout')} />
      </View>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
    storeIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    from: { fontSize: 12, color: colors.muted, fontWeight: '700', textTransform: 'uppercase' },
    storeName: { fontSize: 18, fontWeight: '800', color: colors.text },
    clear: { color: colors.danger, fontWeight: '700' },
    item: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
      ...shadow(colors),
    },
    image: { width: 78, height: 78, borderRadius: radius.md, marginRight: spacing.md },
    name: { fontSize: 15, fontWeight: '800', color: colors.text, marginRight: 24 },
    details: { fontSize: 12, color: colors.muted, marginTop: 2 },
    itemBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
    price: { fontSize: 17, fontWeight: '900', color: colors.text },
    printTag: { fontSize: 12, color: colors.muted, fontWeight: '700' },
    remove: {
      position: 'absolute',
      top: 10,
      right: 10,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.dangerLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressText: { fontSize: 14, fontWeight: '700', color: colors.text },
    track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, marginTop: spacing.sm, overflow: 'hidden' },
    bar: { height: 8, borderRadius: 4, backgroundColor: colors.success },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
    warn: { fontSize: 13, color: colors.danger, marginTop: spacing.sm, fontWeight: '600' },
    stockWarn: { fontSize: 12, color: colors.danger, fontWeight: '700', marginTop: 6 },
    stockMax: { fontSize: 12, color: colors.muted, fontWeight: '600', marginTop: 6 },
    footer: {
      padding: spacing.lg,
      backgroundColor: colors.card,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      ...shadow(colors),
    },
  });
