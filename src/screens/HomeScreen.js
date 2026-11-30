import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, ImageBackground, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { AppButton, Badge, Chip, EmptyState, Photo } from '../components/UI';
import { getNow, isStoreOpen, nextAvailableSlot, slotLabel, storeHoursLabel } from '../utils/time';
import { money } from '../utils/helpers';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const CAMPUS_BG = require('../../assets/campus-map.webp');

const CATEGORY_ICONS = { All: 'apps', Food: 'restaurant', Drinks: 'cafe', Stationery: 'book' };

// Browses campus stores (search/category); taps open StoreMenu, wallet tile → Wallet.
export default function HomeScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const { user } = useAuth();
  const { wallet, reloadWallet } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [now, setNow] = useState(getNow());
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: catalog (stores/stock) + wallet tile balance.
  const onRefresh = async () => {
    setRefreshing(true);
    setNow(getNow());
    await Promise.all([catalog.refresh(), reloadWallet().catch(() => {})]);
    setRefreshing(false);
  };

  // Refresh open/closed badges every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => setNow(getNow()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Printing Office lives in the Print tab only — cleaner Home (food / drinks / stationery)
  const homeStores = useMemo(() => catalog.stores.filter((s) => s.id !== 'printing'), [catalog.stores]);

  const stores = useMemo(() => {
    const q = query.trim().toLowerCase();
    return homeStores.filter(
      (s) =>
        (category === 'All' || s.category === category) &&
        (!q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
    );
  }, [query, category, homeStores]);

  const categories = ['All', ...new Set(homeStores.map((s) => s.category))];
  const nextSlot = nextAvailableSlot(catalog.deliverySlots, now);
  const firstName = user?.fullName.split(' ')[0];

  const header = (
    <View>
      {/* Hero: text drawn on top of a photo with ImageBackground */}
      <ImageBackground source={CAMPUS_BG} style={styles.hero} imageStyle={styles.heroImage} resizeMode="cover">
        <View style={styles.heroOverlay}>
          <Text style={styles.heroHello}>Hi {firstName} 👋</Text>
          <Text style={styles.heroTitle}>
            Hungry between{'\n'}
            two classes?
          </Text>
        </View>
      </ImageBackground>

      {/* Two tiles side by side: each one takes half of the row (flex: 1) */}
      <View style={styles.tiles}>
        <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="time" size={20} color={colors.text} />
          <Text style={[styles.tileLabel, { color: colors.text }]}>Next delivery slot</Text>
          <Text style={[styles.tileValue, { color: colors.text }]}>{nextSlot ? slotLabel(nextSlot) : 'None today'}</Text>
        </View>
        <TouchableOpacity
          style={[styles.tile, { backgroundColor: colors.secondary }]}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Wallet balance ${money(wallet.balance)}. Open wallet`}
          onPress={() => navigation.navigate('ProfileTab', { screen: 'Wallet', initial: false })}
        >
          <Ionicons name="wallet" size={20} color="#FFFFFF" />
          <Text style={[styles.tileLabel, { color: colors.onSecondaryMuted }]}>Wallet balance</Text>
          <Text style={[styles.tileValue, { color: '#FFFFFF' }]}>{money(wallet.balance)}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={20} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search a store or category"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search a store or category"
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
        />
        {query ? (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Horizontal ScrollView for the category filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categories}>
        {categories.map((c) => (
          <Chip key={c} label={c} icon={CATEGORY_ICONS[c] || 'pricetag'} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </ScrollView>

      <View style={styles.listTitleRow}>
        <Text style={styles.listTitle}>Campus stores</Text>
        <Text style={styles.listCount}>{stores.length} found</Text>
      </View>
    </View>
  );

  // One store card in the list → navigates to StoreMenu for that storeId.
  const renderStore = ({ item }) => {
    const open = isStoreOpen(item, now);
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('StoreMenu', { storeId: item.id })}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${open ? 'open' : 'closed'}, ${storeHoursLabel(item)}`}
      >
        <View>
          <Photo uri={item.cover} icon={item.icon} tint={item.color} emojiSize={44} style={styles.cover} />
          {!open ? <View style={styles.closedOverlay} /> : null}
          <View style={styles.badgeTopLeft}>
            <Badge label={open ? 'Open' : 'Closed'} tone={open ? 'success' : 'danger'} />
          </View>
          <View style={styles.prepPill}>
            <Ionicons name="timer-outline" size={14} color={colors.text} />
            <Text style={styles.prepText}>~{item.prepTime} min</Text>
          </View>
        </View>
        <View style={styles.cardBody}>
          <View style={[styles.logo, { backgroundColor: item.color }]}>
            <Ionicons name={item.icon} size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.storeName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.storeMeta} numberOfLines={1}>
              {item.category} · {storeHoursLabel(item)}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={stores}
      keyExtractor={(s) => s.id}
      renderItem={renderStore}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListEmptyComponent={
        catalog.loadError && !catalog.stores.length ? (
          // Supabase could not be reached: nothing is stored on the phone, so explain and retry
          <EmptyState icon="cloud-offline-outline" title="Cannot load the stores" message={catalog.loadError}>
            <AppButton title="Try again" icon="refresh" onPress={catalog.refresh} />
          </EmptyState>
        ) : (
          <EmptyState icon="search-outline" title="No store found" message="Nothing matches your search or category.">
            <AppButton
              title="Clear filters"
              variant="outline"
              icon="close"
              onPress={() => {
                setQuery('');
                setCategory('All');
              }}
            />
          </EmptyState>
        )
      }
    />
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    content: { padding: spacing.lg, paddingBottom: 32 },
    hero: { height: 170, borderRadius: radius.lg, backgroundColor: colors.secondary },
    heroImage: { borderRadius: radius.lg },
    heroOverlay: {
      flex: 1,
      borderRadius: radius.lg,
      backgroundColor: 'rgba(15,92,168,0.65)',
      padding: spacing.lg,
      justifyContent: 'flex-end',
    },
    heroHello: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', opacity: 0.9 },
    heroTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', lineHeight: 32, marginTop: 4, letterSpacing: -0.6 },
    tiles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
    tile: { flex: 1, borderRadius: radius.lg, padding: spacing.lg },
    tileLabel: { fontSize: 12, fontWeight: '700', marginTop: 8 },
    tileValue: { fontSize: 20, fontWeight: '900', marginTop: 2 },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.lg,
      ...shadow(colors),
    },
    searchInput: { flex: 1, paddingVertical: 14, paddingHorizontal: 10, fontSize: 15, color: colors.text },
    categories: { marginTop: spacing.lg },
    listTitleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginTop: spacing.md,
      marginBottom: spacing.md,
    },
    listTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
    listCount: { fontSize: 13, color: colors.muted, fontWeight: '600' },
    card: { backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: spacing.lg, ...shadow(colors) },
    cover: { height: 140, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
    closedOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.overlay,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
    },
    badgeTopLeft: { position: 'absolute', top: 12, left: 12 },
    prepPill: {
      position: 'absolute',
      right: 12,
      bottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    prepText: { fontSize: 12, fontWeight: '800', color: colors.text, marginLeft: 4 },
    cardBody: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg },
    logo: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    storeName: { fontSize: 17, fontWeight: '800', color: colors.text },
    storeMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  });
