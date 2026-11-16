import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../../context/CatalogContext';
import { useOrderBoard } from '../../context/OrderBoardContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { Chip } from '../../components/UI';
import OrderBoard from '../../components/OrderBoard';
import { useStoreTicket } from '../staff/StoreOrdersScreen';
import { isActiveOrder } from '../../utils/orderStatus';
import { radius, shadow, spacing } from '../../theme';

// Every order of every store, live. The admin sees which courier took each order
// and can approve / mark ready on behalf of a store team.
export default function AdminOrdersScreen() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { teams } = useCatalog();
  const { orders } = useOrderBoard();
  const ticketProps = useStoreTicket();
  const [team, setTeam] = useState('all');
  const ofTeam = (o) => team === 'all' || o.team === team;

  const count = (statuses) => orders.filter((o) => ofTeam(o) && statuses.includes(o.status)).length;
  const stats = [
    { icon: 'notifications', label: 'New', value: count(['Received']), tint: colors.warning },
    { icon: 'restaurant', label: 'Preparing', value: count(['Confirmed']), tint: colors.text },
    { icon: 'hourglass', label: 'Waiting courier', value: count(['Ready']), tint: colors.danger },
    { icon: 'bicycle', label: 'With courier', value: count(['Assigned', 'On the way']), tint: colors.success },
  ];

  const tabs = [
    { key: 'active', label: 'Active', icon: 'flame', filter: (o) => ofTeam(o) && isActiveOrder(o.status), empty: 'No active orders' },
    { key: 'done', label: 'Finished', icon: 'checkmark-done', filter: (o) => ofTeam(o) && !isActiveOrder(o.status), empty: 'No finished orders' },
  ];

  const header = (
    <View>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <View style={[styles.statIcon, { backgroundColor: s.tint + '22' }]}>
              <Ionicons name={s.icon} size={18} color={s.tint} />
            </View>
            <View>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          </View>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}>
        <Chip label="All stores" selected={team === 'all'} onPress={() => setTeam('all')} />
        {teams.map((t) => (
          <Chip key={t.id} label={t.name} icon={t.icon} selected={team === t.id} onPress={() => setTeam(t.id)} />
        ))}
      </ScrollView>
    </View>
  );

  return <OrderBoard tabs={tabs} ticketProps={ticketProps} header={header} />;
}

const makeStyles = (colors) =>
  StyleSheet.create({
    stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md, marginBottom: spacing.lg },
    stat: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md, ...shadow(colors) },
    statIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    statValue: { fontSize: 22, fontWeight: '900', color: colors.text },
    statLabel: { fontSize: 12, color: colors.muted, fontWeight: '700' },
  });
