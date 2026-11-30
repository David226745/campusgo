import React, { useLayoutEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { stockOf, useCatalog } from '../../context/CatalogContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { EmptyState, Photo, QuantityStepper } from '../../components/UI';
import HeaderButton from '../../components/HeaderButton';
import { money } from '../../utils/helpers';
import { useDialog } from '../../context/DialogContext';
import { radius, shadow, spacing } from '../../theme';

// Products for one store (from AdminStores); +/edit → AdminProductForm, stock via QuantityStepper.
export default function AdminProductsScreen({ route, navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { products, getStore, deleteProduct, setStock, refresh } = useCatalog();
  const store = getStore(route.params.storeId);
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: product list + stock from CatalogContext.
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: store ? store.name : 'Products',
      headerRight: () =>
        store ? <HeaderButton onPress={() => navigation.navigate('AdminProductForm', { storeId: store.id })} /> : null,
    });
  }, [navigation, store]);

  if (!store) {
    return (
      <View style={styles.screen}>
        <EmptyState icon="storefront-outline" title="Store not found" />
      </View>
    );
  }

  // Sorted by category so products of the same category stay together
  const list = products
    .filter((p) => p.storeId === store.id)
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  const onDelete = (p) =>
    showDialog('Delete product?', `"${p.name}" will be removed from ${store.name}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteProduct(p.id) },
    ]);

  const renderItem = ({ item }) => (
    <View style={styles.row}>
      <Photo uri={item.image} emoji={item.emoji} emojiSize={28} style={styles.image} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        {/* nested Text: category in grey, price in bold */}
        <Text style={styles.muted}>
          {item.category} · <Text style={styles.price}>{money(item.price)}</Text>
        </Text>
        {/* Available quantity: − and + change it directly (0 = out of stock) */}
        <View style={styles.stockRow}>
          <QuantityStepper value={stockOf(item)} min={0} onChange={(v) => setStock(item.id, v)} />
          <Text style={[styles.stockText, { color: stockOf(item) > 0 ? colors.success : colors.danger }]}>
            {stockOf(item) > 0 ? 'available' : 'Out of stock'}
          </Text>
        </View>
      </View>
      <View style={styles.buttons}>
        <TouchableOpacity
          onPress={() => navigation.navigate('AdminProductForm', { storeId: store.id, productId: item.id })}
          hitSlop={6}
          style={styles.iconBtn}
        >
          <Ionicons name="create" size={18} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDelete(item)} hitSlop={6} style={[styles.iconBtn, { backgroundColor: colors.dangerLight }]}>
          <Ionicons name="trash" size={18} color={colors.danger} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={list}
      keyExtractor={(p) => p.id}
      renderItem={renderItem}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListHeaderComponent={<Text style={styles.hint}>{list.length} product(s). Use − and + to change the available quantity.</Text>}
      ListEmptyComponent={<EmptyState icon="fast-food-outline" title="No products yet" message="Tap + to add the first product." />}
    />
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    hint: { color: colors.muted, fontSize: 13, marginBottom: spacing.md },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
      ...shadow(colors),
    },
    image: { width: 72, height: 72, borderRadius: radius.md, marginRight: spacing.md },
    name: { fontSize: 15, fontWeight: '800', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    price: { color: colors.text, fontWeight: '800' },
    stockRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
    stockText: { fontSize: 12, fontWeight: '800', marginLeft: 6 },
    buttons: { gap: 8, marginLeft: spacing.sm },
    iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  });
