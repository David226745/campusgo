import React, { useLayoutEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PROTECTED_STORES, useCatalog } from '../../context/CatalogContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { Badge, EmptyState, Photo } from '../../components/UI';
import HeaderButton from '../../components/HeaderButton';
import { isStoreOpen, OPEN_MODES, storeHoursLabel } from '../../utils/time';
import { useDialog } from '../../context/DialogContext';
import { radius, shadow, spacing } from '../../theme';

// Lists campus stores; + → AdminStoreForm, card actions → products / edit / delete.
export default function AdminStoresScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { stores, products, deleteStore, refresh } = useCatalog();
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: stores/products from CatalogContext.
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => <HeaderButton onPress={() => navigation.navigate('AdminStoreForm')} /> });
  }, [navigation]);

  const onDelete = (store, count) => {
    if (PROTECTED_STORES.includes(store.id)) {
      showDialog('Cannot delete', `${store.name} is used by the Printing service. You can edit it, but not delete it.`);
      return;
    }
    showDialog('Delete store?', `"${store.name}" and its ${count} product(s) will be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteStore(store.id) },
    ]);
  };

  const renderStore = ({ item }) => {
    const count = products.filter((p) => p.storeId === item.id).length;
    const open = isStoreOpen(item);
    return (
      <View style={styles.card}>
        {/* photo on the left, details on the right */}
        <View style={styles.top}>
          <Photo uri={item.cover} icon={item.icon} tint={item.color} emojiSize={30} style={styles.cover} />
          <View style={{ flex: 1 }}>
            <View style={styles.badges}>
              <Badge label={open ? 'Open' : 'Closed'} tone={open ? 'success' : 'danger'} />
              {item.openMode !== 'auto' ? <Badge label={OPEN_MODES[item.openMode]} tone="warning" /> : null}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.muted}>
              {item.category} · {count} product(s) · ~{item.prepTime} min
            </Text>
            <Text style={styles.muted}>{storeHoursLabel(item)}</Text>
          </View>
        </View>
        {/* three actions sharing the row equally */}
        <View style={styles.actions}>
          <Action icon="fast-food" label="Products" onPress={() => navigation.navigate('AdminProducts', { storeId: item.id })} />
          <Action icon="create" label="Edit" onPress={() => navigation.navigate('AdminStoreForm', { storeId: item.id })} />
          <Action icon="trash" label="Delete" danger onPress={() => onDelete(item, count)} />
        </View>
      </View>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={stores}
      keyExtractor={(s) => s.id}
      renderItem={renderStore}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListHeaderComponent={<Text style={styles.hint}>Tap + to add a store. Manage each store&apos;s products from its card.</Text>}
      ListEmptyComponent={<EmptyState icon="storefront-outline" title="No stores" message="Add the first campus store." />}
    />
  );
}

// Pill action on a store card (Products / Edit / Delete).
function Action({ icon, label, onPress, danger }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const color = danger ? colors.danger : colors.text;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={[styles.action, danger && { backgroundColor: colors.dangerLight }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    hint: { color: colors.muted, fontSize: 13, marginBottom: spacing.md },
    card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.lg, ...shadow(colors) },
    top: { flexDirection: 'row', alignItems: 'center' },
    badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    cover: { width: 92, height: 92, borderRadius: radius.md, marginRight: spacing.md },
    name: { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 6 },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    action: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceMuted,
    },
    actionText: { marginLeft: 6, fontWeight: '800', fontSize: 13 },
  });
