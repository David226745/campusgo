import React, { useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableHighlight, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { roleOf, useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { AppButton, Badge, Chip, EmptyState } from '../../components/UI';
import HeaderButton from '../../components/HeaderButton';
import { useDialog } from '../../context/DialogContext';
import { radius, shadow, spacing } from '../../theme';

const ROLE_FILTERS = ['all', 'student', 'staff', 'admin'];
const ROLE_TONE = { admin: 'warning', staff: 'info', student: 'neutral' };

export default function AdminStaffScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { user, users, deleteUser } = useAuth();
  const { couriers, addCourier, removeCourier } = useCatalog();
  const [tab, setTab] = useState('accounts'); // 'accounts' | 'couriers'
  const [roleFilter, setRoleFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [courierName, setCourierName] = useState('');
  const [courierError, setCourierError] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (tab === 'accounts' ? <HeaderButton onPress={() => navigation.navigate('AdminUserForm')} /> : null),
    });
  }, [navigation, tab]);

  const accounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (roleFilter === 'all' || roleOf(u) === roleFilter) &&
        (!q || u.fullName.toLowerCase().includes(q) || u.email.includes(q) || u.studentId.includes(q))
    );
  }, [users, roleFilter, query]);

  const onDeleteUser = (u) =>
    showDialog('Delete account?', `${u.fullName} (${u.email}) and their orders and wallet will be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const err = await deleteUser(u.email);
          if (err) showDialog('Cannot delete', err);
        },
      },
    ]);

  const onAddCourier = () => {
    if (courierName.trim().length < 2) return setCourierError('Enter the courier name.');
    if (!addCourier(courierName)) return setCourierError('This courier already exists.');
    setCourierName('');
    setCourierError('');
  };

  const onRemoveCourier = (name) =>
    showDialog('Remove courier?', `${name} will no longer be assigned to new orders.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeCourier(name) },
    ]);

  // Segmented control: two halves of one rounded bar (each half has flex: 1)
  const tabs = (
    <View style={styles.segment}>
      <SegmentButton label={`Accounts (${users.length})`} icon="people" active={tab === 'accounts'} onPress={() => setTab('accounts')} />
      <SegmentButton label={`Couriers (${couriers.length})`} icon="bicycle" active={tab === 'couriers'} onPress={() => setTab('couriers')} />
    </View>
  );

  if (tab === 'couriers') {
    return (
      <FlatList
        style={styles.screen}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
        data={couriers}
        keyExtractor={(n) => n}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            {tabs}
            <Text style={styles.hint}>Delivery staff. A courier is picked at random for each new order.</Text>
            <View style={styles.addRow}>
              <TextInput
                style={[styles.input, courierError && { borderColor: colors.danger }]}
                placeholder="Courier name (e.g. Nadim B.)"
                placeholderTextColor={colors.muted}
                value={courierName}
                onChangeText={setCourierName}
                onSubmitEditing={onAddCourier}
              />
              <AppButton title="Add" icon="add" onPress={onAddCourier} style={{ paddingVertical: 12, paddingHorizontal: spacing.lg }} />
            </View>
            {courierError ? <Text style={styles.error}>{courierError}</Text> : null}
          </View>
        }
        ListEmptyComponent={<EmptyState icon="bicycle-outline" title="No couriers" message="Orders will use a generic courier name." />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={[styles.avatar, { backgroundColor: colors.secondary }]}>
              <Ionicons name="bicycle" size={20} color="#FFFFFF" />
            </View>
            <Text style={[styles.name, { flex: 1 }]}>{item}</Text>
            <TouchableOpacity onPress={() => onRemoveCourier(item)} hitSlop={8} style={styles.trash}>
              <Ionicons name="trash" size={18} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
      />
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={accounts}
      keyExtractor={(u) => u.email}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View>
          {tabs}
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search name, email or ID"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
            />
          </View>
          <View style={styles.filters}>
            {ROLE_FILTERS.map((r) => (
              <Chip key={r} label={r === 'all' ? 'All' : r[0].toUpperCase() + r.slice(1)} selected={roleFilter === r} onPress={() => setRoleFilter(r)} />
            ))}
          </View>
        </View>
      }
      ListEmptyComponent={<Text style={[styles.hint, { textAlign: 'center' }]}>No accounts match.</Text>}
      renderItem={({ item }) => {
        const role = roleOf(item);
        const initials = item.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
        const isMe = item.email === user.email;
        return (
          // TouchableHighlight: the row is tinted while pressed
          <TouchableHighlight
            style={styles.rowTouch}
            underlayColor={colors.surfaceMuted}
            onPress={() => navigation.navigate('AdminUserForm', { email: item.email })}
          >
            <View style={styles.rowInner}>
              <View style={styles.avatar}>
                <Text style={styles.initials}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.fullName}
                  {isMe ? <Text style={styles.you}> (you)</Text> : null}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {item.email} · {item.studentId}
                </Text>
                <View style={{ marginTop: 6 }}>
                  <Badge label={role} tone={ROLE_TONE[role]} />
                </View>
              </View>
              {!isMe ? (
                <TouchableOpacity onPress={() => onDeleteUser(item)} hitSlop={8} style={styles.trash}>
                  <Ionicons name="trash" size={18} color={colors.danger} />
                </TouchableOpacity>
              ) : (
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              )}
            </View>
          </TouchableHighlight>
        );
      }}
    />
  );
}

function SegmentButton({ label, icon, active, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <TouchableOpacity style={[styles.segmentBtn, active && styles.segmentActive]} activeOpacity={0.8} onPress={onPress}>
      <Ionicons name={icon} size={16} color={active ? colors.onPrimary : colors.muted} />
      <Text style={[styles.segmentText, active && { color: colors.onPrimary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    segment: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, padding: 4, marginBottom: spacing.lg },
    segmentBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: radius.pill },
    segmentActive: { backgroundColor: colors.primary },
    segmentText: { marginLeft: 6, fontWeight: '800', fontSize: 14, color: colors.muted },
    hint: { color: colors.muted, fontSize: 13, marginBottom: spacing.md },
    addRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', marginBottom: spacing.sm },
    input: {
      flex: 1,
      backgroundColor: colors.card,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.pill,
      paddingHorizontal: 18,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.text,
    },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600', marginBottom: spacing.sm },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
      marginBottom: spacing.md,
      ...shadow(colors),
    },
    searchInput: { flex: 1, paddingVertical: 13, paddingHorizontal: 10, fontSize: 15, color: colors.text },
    filters: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
      ...shadow(colors),
    },
    rowTouch: { backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: spacing.md, ...shadow(colors) },
    rowInner: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 17,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    initials: { color: colors.text, fontWeight: '900', fontSize: 16 },
    name: { fontSize: 16, fontWeight: '800', color: colors.text },
    you: { color: colors.muted, fontWeight: '600', fontSize: 13 },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    trash: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.dangerLight, alignItems: 'center', justifyContent: 'center' },
  });
