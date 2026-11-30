import AppearanceToggle from '../components/AppearanceToggle';
import React, { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableHighlight, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { AppButton, Card, Chip, FormInput, SectionTitle } from '../components/UI';
import CampusMap from '../components/CampusMap';
import RoomPicker, { defaultRoom, isValidRoom } from '../components/RoomPicker';
import { money, placeLabel } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { useKeyboardHeight } from '../components/KeyboardScroll';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Student profile, wallet/Whish shortcuts, saved locations, logout — Profile tab.
export default function ProfileScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const { user, logout, reloadProfile } = useAuth();
  const { wallet, whish, locations, addLocation, removeLocation, orders, reloadWallet, reloadWhish, reloadLocations, reloadOrders } = useApp();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [buildingId, setBuildingId] = useState(null);
  const [room, setRoom] = useState('');
  const [errors, setErrors] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const keyboardHeight = useKeyboardHeight(); // room to scroll the location form above the keyboard

  // Pull-to-refresh: profile, wallet, Whish, locations, order stats.
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      Promise.resolve(reloadProfile()).catch(() => {}),
      reloadWallet().catch(() => {}),
      reloadWhish().catch(() => {}),
      reloadLocations().catch(() => {}),
      reloadOrders().catch(() => {}),
      catalog.refresh(),
    ]);
    setRefreshing(false);
  };

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const delivered = orders.filter((o) => o.status === 'Delivered').length;

  // Chosen on the map or in the list. Green Field: no room to choose.
  const chooseBuilding = (id) => {
    const b = catalog.buildings.find((x) => x.id === id);
    setBuildingId(id);
    if (!isValidRoom(b, room, catalog.rooms)) setRoom(defaultRoom(b));
  };

  const saveLocation = async () => {
    const e = {};
    if (!label.trim()) e.label = 'Give this location a name (e.g. My Lab).';
    if (!buildingId) e.building = 'Choose a building.';
    else if (!isValidRoom(catalog.buildings.find((b) => b.id === buildingId), room, catalog.rooms)) e.room = 'Choose a room.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const err = await addLocation({ label: label.trim(), buildingId, room });
    if (err) {
      setErrors({ room: err });
      return;
    }
    setLabel('');
    setBuildingId(null);
    setRoom('');
    setAdding(false);
  };

  const onLogout = () =>
    showDialog('Log out', 'Do you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: logout },
    ]);

  const header = (
    <View>
      {/* Identity card */}
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user.fullName}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Text style={styles.email}>
            {user.faculty} · ID {user.studentId}
          </Text>
        </View>
      </View>

      {/* Three stats that share the row equally */}
      <View style={styles.stats}>
        <Stat value={String(orders.length)} label="Orders" />
        <Stat value={String(delivered)} label="Delivered" />
        <Stat value={money(wallet.balance)} label="Wallet" />
      </View>

      {/* Menu rows: TouchableHighlight darkens the row while it is pressed */}
      <Card style={styles.menu}>
        <MenuRow icon="wallet" title="Campus wallet" subtitle={`Balance ${money(wallet.balance)}`} onPress={() => navigation.navigate('Wallet')} />
        <View style={styles.divider} />
        <MenuRow
          icon="phone-portrait"
          title="Whish Money"
          subtitle={whish ? `Demo account · balance ${money(whish.balance)}` : 'Link your demo Whish account'}
          onPress={() => navigation.navigate('Whish')}
        />
        <View style={styles.divider} />
        <MenuRow icon="create" title="Edit profile" subtitle={`Phone ${user.phone}`} onPress={() => navigation.navigate('EditProfile')} />
      </Card>

      <SectionTitle
        right={
          !adding ? (
            <TouchableOpacity onPress={() => setAdding(true)} hitSlop={8} style={styles.addBtn}>
              <Ionicons name="add" size={16} color={colors.onPrimary} />
              <Text style={styles.addText}>Add</Text>
            </TouchableOpacity>
          ) : null
        }
      >
        Saved locations
      </SectionTitle>

      {adding ? (
        <Card style={{ marginBottom: spacing.md }}>
          <FormInput label="Name" icon="bookmark-outline" placeholder="e.g. My Lab" value={label} onChangeText={setLabel} error={errors.label} />
          <CampusMap value={buildingId} onChange={chooseBuilding} />
          <Text style={[styles.small, { marginTop: spacing.sm }]}>Building</Text>
          <View style={styles.chips}>
            {catalog.buildings.filter((b) => !b.needs_description).map((b) => (
              <Chip key={b.id} label={b.name} selected={buildingId === b.id} onPress={() => chooseBuilding(b.id)} />
            ))}
          </View>
          {errors.building ? <Text style={styles.error}>{errors.building}</Text> : null}
          <RoomPicker buildingId={buildingId} value={room} onChange={setRoom} error={errors.room} />
          <View style={{ height: spacing.md }} />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton title="Cancel" variant="outline" onPress={() => setAdding(false)} style={{ flex: 1 }} />
            <AppButton title="Save" onPress={saveLocation} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
      data={locations}
      keyExtractor={(l) => l.id}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListEmptyComponent={!adding ? <Text style={styles.small}>No saved locations yet. Add your usual classroom or lab.</Text> : null}
      renderItem={({ item }) => (
        <View style={styles.loc}>
          <View style={styles.locIcon}>
            <Ionicons name="location" size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={styles.locLabel}>{item.label}</Text>
            <Text style={styles.locSub}>
              {placeLabel(catalog.buildings.find((b) => b.id === item.buildingId)?.name, item.room)}
            </Text>
          </View>
          <TouchableOpacity onPress={() => removeLocation(item.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Delete ${item.label}`}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </TouchableOpacity>
        </View>
      )}
      ListFooterComponent={
        <View>
          <SectionTitle>Appearance</SectionTitle>
          <AppearanceToggle />
          <AppButton title="Log out" variant="danger" icon="log-out-outline" onPress={onLogout} style={{ marginTop: spacing.xl }} />
          <View style={{ height: keyboardHeight }} />
        </View>
      }
    />
  );
}

// Orders / delivered / wallet stat cell — ProfileScreen identity card.
function Stat({ value, label }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// Tappable menu row to Wallet, Whish, or EditProfile — ProfileScreen menu card.
function MenuRow({ icon, title, subtitle, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <TouchableHighlight onPress={onPress} underlayColor={colors.surfaceMuted} style={styles.menuTouch}>
      <View style={styles.menuRow}>
        <View style={styles.menuIcon}>
          <Ionicons name={icon} size={18} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.menuTitle}>{title}</Text>
          <Text style={styles.menuSub}>{subtitle}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </View>
    </TouchableHighlight>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    identity: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.secondary, borderRadius: radius.lg, padding: spacing.xl },
    avatar: { width: 68, height: 68, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: spacing.lg },
    avatarText: { fontSize: 26, fontWeight: '900', color: colors.secondary },
    name: { fontSize: 21, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.4 },
    email: { fontSize: 13, color: colors.onSecondaryMuted, marginTop: 2 },
    stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
    stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, paddingVertical: spacing.lg, alignItems: 'center', ...shadow(colors) },
    statValue: { fontSize: 20, fontWeight: '900', color: colors.text },
    statLabel: { fontSize: 12, color: colors.muted, fontWeight: '700', marginTop: 2 },
    menu: { marginTop: spacing.md, padding: spacing.sm },
    menuTouch: { borderRadius: radius.md },
    menuRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
    menuIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    menuTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    menuSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
    divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
    addBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    addText: { color: colors.onPrimary, fontWeight: '800', fontSize: 13, marginLeft: 2 },
    small: { fontSize: 13, color: colors.muted, marginBottom: 8, fontWeight: '600' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    error: { color: colors.danger, fontSize: 13, marginBottom: spacing.sm, fontWeight: '600' },
    loc: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
      ...shadow(colors),
    },
    locIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
    locLabel: { fontSize: 15, fontWeight: '800', color: colors.text },
    locSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  });
