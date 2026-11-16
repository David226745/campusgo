import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AppearanceToggle from '../../components/AppearanceToggle';
import DbStatus from '../../components/DbStatus';
import { roleOf, useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { useOrderBoard } from '../../context/OrderBoardContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { useDialog } from '../../context/DialogContext';
import { AppButton, SectionTitle } from '../../components/UI';
import { radius, shadow, spacing } from '../../theme';

// Profile tab of store teams and couriers
export default function StaffProfileScreen() {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { user, logout } = useAuth();
  const { teams } = useCatalog();
  const { orders, ring } = useOrderBoard();
  const courier = roleOf(user) === 'courier';
  const team = teams.find((t) => t.id === user.duty?.team);

  const today = new Date().toDateString();
  const doneToday = orders.filter((o) => o.status === 'Delivered' && new Date(o.statusTimes?.Delivered || o.createdAt).toDateString() === today);
  const stats = courier
    ? [
        { icon: 'checkmark-done', label: 'Delivered today', value: doneToday.filter((o) => o.courierId === user.id).length },
        { icon: 'bicycle', label: 'Active', value: orders.filter((o) => o.courierId === user.id && ['Assigned', 'On the way'].includes(o.status)).length },
      ]
    : [
        { icon: 'checkmark-done', label: 'Delivered today', value: doneToday.length },
        { icon: 'flame', label: 'To prepare', value: orders.filter((o) => o.status === 'Received' || o.status === 'Confirmed').length },
      ];

  const onLogout = () =>
    showDialog('Log out', 'Do you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: logout },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Ionicons name={courier ? 'bicycle' : team?.icon || 'storefront'} size={30} color={colors.secondary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.role}>{courier ? 'COURIER' : `${(team?.name || 'Store').toUpperCase()} TEAM`}</Text>
          <Text style={styles.name}>{user.fullName}</Text>
          <Text style={styles.email}>{user.email}</Text>
        </View>
      </View>

      <SectionTitle>Today</SectionTitle>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <Ionicons name={s.icon} size={20} color={colors.text} />
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <SectionTitle>Notifications</SectionTitle>
      <Text style={styles.hint}>
        {courier ? 'A sound plays when an order is ready for pick-up.' : 'A sound plays when a new order arrives.'} Keep the app open and the volume up.
      </Text>
      <AppButton title="Test notification sound" variant="outline" icon="volume-high" onPress={ring} />

      <SectionTitle>Appearance</SectionTitle>
      <AppearanceToggle />
      <SectionTitle>Database</SectionTitle>
      <DbStatus />

      <AppButton title="Log out" variant="danger" icon="log-out-outline" onPress={onLogout} style={{ marginTop: spacing.xl }} />
    </ScrollView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    profile: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.secondary, borderRadius: radius.lg, padding: spacing.xl },
    avatar: { width: 64, height: 64, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: spacing.lg },
    role: { color: colors.accent, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
    name: { fontSize: 21, fontWeight: '900', color: '#FFFFFF', marginTop: 2 },
    email: { fontSize: 13, color: colors.onSecondaryMuted, marginTop: 2 },
    stats: { flexDirection: 'row', justifyContent: 'space-between' },
    stat: { width: '48%', backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, ...shadow(colors) },
    statValue: { fontSize: 28, fontWeight: '900', color: colors.text, marginTop: spacing.sm },
    statLabel: { fontSize: 13, color: colors.muted, fontWeight: '700' },
    hint: { color: colors.muted, fontSize: 13, marginBottom: spacing.md, lineHeight: 19 },
  });
