import React, { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePasswordResets } from '../../context/PasswordResetsContext';
import { useDialog } from '../../context/DialogContext';
import { AppButton, Badge, EmptyState, SectionTitle } from '../../components/UI';
import { formatDate } from '../../utils/time';
import { radius, shadow, spacing } from '../../theme';
import { useStyles, useTheme } from '../../context/ThemeContext';

// Approve/reject store & courier password requests; history shows every reset (demo passwords).
export default function AdminPasswordResetsScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const showDialog = useDialog();
  const { resets, decide, reload } = usePasswordResets();
  const [busy, setBusy] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const pending = resets.filter((r) => r.status === 'pending');
  const history = resets.filter((r) => r.status !== 'pending');

  // Pull-to-refresh: pending + history from PasswordResetsContext.
  const onRefresh = async () => {
    setRefreshing(true);
    await reload().catch(() => {});
    setRefreshing(false);
  };

  const onDecide = (r, approve) =>
    showDialog(
      approve ? 'Approve the new password?' : 'Reject the request?',
      approve ? `${r.fullName} will sign in with the new password.` : `${r.fullName} keeps the current password.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: approve ? 'Approve' : 'Reject',
          style: approve ? undefined : 'destructive',
          onPress: async () => {
            setBusy(r.id);
            const err = await decide(r.id, approve);
            setBusy(null);
            if (err) showDialog('Password request', err);
          },
        },
      ]
    );

  // One reset card: identity, status, password, optional Approve/Reject.
  const Row = ({ r, actions }) => (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.icon}>
          <Ionicons name={r.accountType === 'Student' ? 'school' : r.accountType === 'Courier' ? 'bicycle' : 'storefront'} size={18} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{r.fullName}</Text>
          <Text style={styles.muted}>
            {r.accountType} · {r.email}
          </Text>
        </View>
        <Badge
          label={r.status === 'pending' ? 'Waiting' : r.status === 'done' ? (r.kind === 'self' ? 'Changed' : 'Approved') : 'Rejected'}
          tone={r.status === 'pending' ? 'warning' : r.status === 'done' ? 'success' : 'danger'}
        />
      </View>
      <Text style={styles.line}>
        {r.status === 'pending' ? 'Requested' : r.kind === 'self' ? 'Changed by the student' : r.status === 'done' ? 'Approved' : 'Rejected'} ·{' '}
        {formatDate(r.decidedAt || r.createdAt)}
      </Text>
      <View style={styles.passwordRow}>
        <Ionicons name="key-outline" size={15} color={colors.muted} />
        <Text style={styles.password} selectable>
          {r.newPassword}
        </Text>
      </View>
      {actions ? (
        <View style={styles.actions}>
          <AppButton title="Reject" variant="danger" onPress={() => onDecide(r, false)} disabled={busy === r.id} style={{ flex: 1 }} />
          <AppButton title="Approve" icon="checkmark" onPress={() => onDecide(r, true)} loading={busy === r.id} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={history}
      keyExtractor={(r) => String(r.id)}
      renderItem={({ item }) => <Row r={item} />}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListHeaderComponent={
        <View>
          <SectionTitle>Waiting for approval</SectionTitle>
          {pending.length ? pending.map((r) => <Row key={r.id} r={r} actions />) : <Text style={styles.muted}>No request right now.</Text>}
          <SectionTitle>History</SectionTitle>
        </View>
      }
      ListEmptyComponent={<EmptyState icon="key-outline" title="No password changes yet" />}
    />
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, ...shadow(colors) },
    top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
    name: { fontSize: 15, fontWeight: '800', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    line: { fontSize: 13, color: colors.text, marginTop: spacing.md, fontWeight: '600' },
    passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, padding: 8, alignSelf: 'flex-start' },
    password: { fontSize: 14, color: colors.text, fontWeight: '800', fontFamily: 'monospace' },
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  });
