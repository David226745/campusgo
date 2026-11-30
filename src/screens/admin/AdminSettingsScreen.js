import AppearanceToggle from '../../components/AppearanceToggle';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { roleOf, useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { useOrderBoard } from '../../context/OrderBoardContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { AppButton, SectionTitle } from '../../components/UI';
import { useDialog } from '../../context/DialogContext';
import DbStatus from '../../components/DbStatus';
import { usePasswordResets } from '../../context/PasswordResetsContext';
import { radius, shadow, spacing } from '../../theme';

// Admin hub: overview stats, password resets → AdminPasswordResets, catalog reset, logout.
export default function AdminSettingsScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { user, users, logout } = useAuth();
  const { stores, products, resetCatalog } = useCatalog();
  const { ring } = useOrderBoard();
  const { pendingCount } = usePasswordResets();

  const stats = [
    { icon: 'storefront', label: 'Stores', value: stores.length, tint: colors.text },
    { icon: 'fast-food', label: 'Products', value: products.length, tint: colors.success },
    { icon: 'people', label: 'Accounts', value: users.length, tint: colors.warning },
    { icon: 'bicycle', label: 'Couriers', value: users.filter((u) => roleOf(u) === 'courier').length, tint: colors.danger },
  ];

  const onReset = () =>
    showDialog('Reset catalog?', 'Stores and products go back to the original mock data. Accounts and orders are not affected.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetCatalog },
    ]);

  const onLogout = () =>
    showDialog('Log out', 'Do you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: logout },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Ionicons name="shield-checkmark" size={30} color={colors.secondary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.role}>ADMINISTRATOR</Text>
          <Text style={styles.name}>{user.fullName}</Text>
          <Text style={styles.email}>{user.email}</Text>
        </View>
      </View>

      <SectionTitle>Overview</SectionTitle>
      {/* 2 x 2 grid: flexWrap + 48% wide tiles */}
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <View style={[styles.statIcon, { backgroundColor: s.tint + '22' }]}>
              <Ionicons name={s.icon} size={20} color={s.tint} />
            </View>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>


      <SectionTitle>Password resets</SectionTitle>
      <Text style={styles.hint}>
        {pendingCount
          ? `${pendingCount} request${pendingCount > 1 ? 's' : ''} from store teams or couriers waiting for your approval.`
          : 'Requests from store teams and couriers, and the history of every password reset.'}
      </Text>
      <AppButton
        title={pendingCount ? `Review requests (${pendingCount})` : 'Password resets'}
        variant={pendingCount ? 'primary' : 'outline'}
        icon="key-outline"
        onPress={() => navigation.navigate('AdminPasswordResets')}
      />

      <SectionTitle>Notifications</SectionTitle>
      <Text style={styles.hint}>A sound plays on the Orders tab whenever any store receives a new order.</Text>
      <AppButton title="Test notification sound" variant="outline" icon="volume-high" onPress={ring} />

      <SectionTitle>Appearance</SectionTitle>
      <AppearanceToggle />
      <SectionTitle>Database</SectionTitle>
      <DbStatus />

      <SectionTitle>Data</SectionTitle>
      <AppButton title="Reset catalog to original data" variant="outline" icon="refresh" onPress={onReset} />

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
    stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
    stat: { width: '48%', backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, ...shadow(colors) },
    statIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    statValue: { fontSize: 28, fontWeight: '900', color: colors.text, marginTop: spacing.sm },
    statLabel: { fontSize: 13, color: colors.muted, fontWeight: '700' },
    hint: { color: colors.muted, fontSize: 13, marginBottom: spacing.md, lineHeight: 19 },
  });
