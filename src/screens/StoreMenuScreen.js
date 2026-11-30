import React, { useLayoutEffect, useState } from 'react';
import { FlatList, ImageBackground, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { stockOf, useCatalog } from '../context/CatalogContext';
import CartButton from '../components/CartButton';
import QuickViewModal from '../components/QuickViewModal';
import { Badge, Chip, EmptyState, Photo } from '../components/UI';
import { isStoreOpen, storeHoursLabel } from '../utils/time';
import { money } from '../utils/helpers';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Store menu from Home (storeId); quick view → ProductDetails or Cart.
export default function StoreMenuScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const store = catalog.getStore(route.params.storeId);
  const [category, setCategory] = useState('All');
  const [quickViewId, setQuickViewId] = useState(null); // product shown in the quick view
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: menu, stock, and open hours from CatalogContext.
  const onRefresh = async () => {
    setRefreshing(true);
    await catalog.refresh();
    setRefreshing(false);
  };

  useLayoutEffect(() => {
    navigation.setOptions({ title: store?.name || '', headerRight: () => <CartButton /> });
  }, [navigation, store]);

  // The store may have been removed by the admin
  if (!store) {
    return (
      <View style={styles.screen}>
        <EmptyState icon="storefront-outline" title="Store not available" message="This store no longer exists." />
      </View>
    );
  }

  const open = isStoreOpen(store);
  const products = catalog.products.filter((p) => p.storeId === store.id);
  const categories = ['All', ...new Set(products.map((p) => p.category))];

  // One list row per category: a title followed by a grid of its products
  const sections = categories
    .filter((c) => c !== 'All' && (category === 'All' || c === category))
    .map((c) => ({ title: c, items: products.filter((p) => p.category === c) }));

  const header = (
    <View>
      <ImageBackground
        source={store.cover ? { uri: store.cover } : undefined}
        style={[styles.cover, { backgroundColor: store.color }]}
        imageStyle={{ borderRadius: radius.lg }}
        resizeMode="cover"
      >
        <View style={styles.coverOverlay}>
          <Badge label={open ? 'Open now' : 'Closed'} tone={open ? 'success' : 'danger'} />
          <Text style={styles.coverDesc}>{store.description}</Text>
          <Text style={styles.coverMeta}>
            {storeHoursLabel(store)} · ~{store.prepTime} min
          </Text>
        </View>
      </ImageBackground>

      {!open ? (
        <View style={styles.closed}>
          <Ionicons name="moon" size={18} color={colors.danger} />
          {store.openMode === 'always_closed' ? (
            <Text style={styles.closedText}>This store is closed for now. You can browse the menu, but it is not taking orders.</Text>
          ) : (
            <Text style={styles.closedText}>
              This store is closed right now. You can browse the menu, but orders are unavailable until it opens ({storeHoursLabel(store)}).
            </Text>
          )}
        </View>
      ) : null}

      {store.id === 'printing' ? (
        <TouchableOpacity style={styles.printCta} activeOpacity={0.85} onPress={() => navigation.navigate('PrintTab')}>
          <View style={styles.printIcon}>
            <Ionicons name="document-text" size={22} color={colors.onPrimary} />
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={styles.printTitle}>Print a document</Text>
            <Text style={styles.printSub}>Choose options and get it delivered to class</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.lg }}>
        {categories.map((c) => (
          <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </ScrollView>
    </View>
  );

  // Category section with product grid; card press opens QuickViewModal.
  const renderSection = ({ item: section }) => (
    <View>
      <Text style={styles.section}>{section.title}</Text>
      {/* flexWrap grid: each card is 48% wide, so two cards fit per row */}
      <View style={styles.grid}>
        {section.items.map((p) => (
          <ProductCard key={p.id} product={p} onPress={() => setQuickViewId(p.id)} />
        ))}
      </View>
    </View>
  );

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
        data={sections}
        keyExtractor={(s) => s.title}
        renderItem={renderSection}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
        ListEmptyComponent={
          store.id === 'printing' ? (
            <EmptyState icon="print-outline" title="Use Print a document" message="Order prints from the button above — they are delivered to your classroom." />
          ) : (
            <EmptyState icon="fast-food-outline" title="No products yet" message="This store has nothing on its menu yet." />
          )
        }
      />
      <QuickViewModal
        productId={quickViewId}
        onClose={() => setQuickViewId(null)}
        onViewDetails={(id) => {
          setQuickViewId(null);
          navigation.navigate('ProductDetails', { productId: id });
        }}
        onViewCart={() => {
          setQuickViewId(null);
          navigation.navigate('CartTab', { screen: 'Cart' });
        }}
      />
    </>
  );
}

// Product tile in the menu grid; press opens quick view (then ProductDetails/Cart).
function ProductCard({ product, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const available = stockOf(product); // quantity set by the admin
  const inStock = available > 0;
  return (
    <TouchableOpacity
      style={[styles.product, !inStock && { opacity: 0.6 }]}
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${money(product.price)}${inStock ? '' : ', out of stock'}. Open quick view`}
    >
      <Photo uri={product.image} emoji={product.emoji} emojiSize={46} style={styles.productImage} />
      {!inStock ? (
        <View style={styles.soldOut}>
          <Text style={styles.soldOutText}>Out of stock</Text>
        </View>
      ) : null}
      <View style={styles.productBody}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        {/* few items left: shown in orange to stand out */}
        <Text style={[styles.stock, inStock && available <= 5 && { color: colors.warning }]}>
          {inStock ? (available <= 5 ? `Only ${available} left` : `${available} available`) : 'None available'}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{money(product.price)}</Text>
          {/* part of the card's button (a button cannot contain another one): it also opens the quick view */}
          <View style={[styles.addBtn, !inStock && { backgroundColor: colors.surfaceMuted }]} aria-hidden>
            <Ionicons name="add" size={18} color={inStock ? colors.onPrimary : colors.muted} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    cover: { height: 150, borderRadius: radius.lg },
    coverOverlay: {
      flex: 1,
      borderRadius: radius.lg,
      backgroundColor: colors.overlay,
      padding: spacing.lg,
      justifyContent: 'flex-end',
    },
    coverDesc: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 8 },
    coverMeta: { color: '#FFFFFF', opacity: 0.85, fontSize: 13, marginTop: 2 },
    closed: {
      flexDirection: 'row',
      backgroundColor: colors.dangerLight,
      padding: spacing.md,
      borderRadius: radius.md,
      marginTop: spacing.md,
      alignItems: 'flex-start',
    },
    closedText: { color: colors.danger, marginLeft: 8, flex: 1, fontSize: 13, lineHeight: 18 },
    printCta: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.secondary,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginTop: spacing.md,
    },
    printIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    printTitle: { fontWeight: '800', color: '#FFFFFF', fontSize: 16 },
    printSub: { color: colors.onSecondaryMuted, fontSize: 12, marginTop: 2 },
    section: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: spacing.md, marginBottom: spacing.md, letterSpacing: -0.3 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
    product: { width: '48%', backgroundColor: colors.card, borderRadius: radius.lg, ...shadow(colors) },
    productImage: { height: 110, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
    soldOut: {
      position: 'absolute',
      top: 10,
      left: 10,
      backgroundColor: colors.card,
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    soldOutText: { fontSize: 11, fontWeight: '800', color: colors.danger },
    productBody: { padding: spacing.md },
    name: { fontSize: 14, fontWeight: '700', color: colors.text, minHeight: 36 },
    stock: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 2 },
    priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
    price: { fontSize: 16, fontWeight: '900', color: colors.text },
    addBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  });
