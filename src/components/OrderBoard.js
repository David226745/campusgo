import React, { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useOrderBoard } from '../context/OrderBoardContext';
import { useStyles, useTheme } from '../context/ThemeContext';
import { EmptyState } from './UI';
import OrderTicket from './OrderTicket';
import { radius, spacing } from '../theme';

/**
 * Order board with tabs (segmented control) on top.
 * tabs: [{ key, label, icon, filter(order), empty }]
 * ticketProps(order): { actions, note } passed to each OrderTicket
 */
export default function OrderBoard({ tabs, ticketProps, header }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { orders, loading, error, refresh } = useOrderBoard();
  const [tabKey, setTabKey] = useState(tabs[0].key);
  const [refreshing, setRefreshing] = useState(false);
  const tab = tabs.find((t) => t.key === tabKey);
  const data = orders.filter(tab.filter);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh().catch(() => {});
    setRefreshing(false);
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={data}
      keyExtractor={(o) => o.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />}
      ListHeaderComponent={
        <View>
          {header}
          <View style={styles.segment}>
            {tabs.map((t) => {
              const active = t.key === tabKey;
              const count = orders.filter(t.filter).length;
              return (
                <TouchableOpacity key={t.key} style={[styles.segmentBtn, active && styles.segmentActive]} activeOpacity={0.8} onPress={() => setTabKey(t.key)}>
                  <Ionicons name={t.icon} size={15} color={active ? colors.onPrimary : colors.muted} />
                  <Text style={[styles.segmentText, active && { color: colors.onPrimary }]} numberOfLines={1}>
                    {t.label} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={colors.text} style={{ marginTop: 48 }} />
        ) : (
          <EmptyState icon={tab.emptyIcon || 'receipt-outline'} title={tab.empty} message="New orders appear here automatically, with a sound." />
        )
      }
      renderItem={({ item }) => <OrderTicket order={item} {...ticketProps(item)} />}
    />
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    segment: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, padding: 4, marginBottom: spacing.lg },
    segmentBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.pill },
    segmentActive: { backgroundColor: colors.primary },
    segmentText: { marginLeft: 5, fontWeight: '800', fontSize: 13, color: colors.muted, flexShrink: 1 },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600', marginBottom: spacing.md },
  });
