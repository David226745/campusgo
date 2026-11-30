import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { errorMessage, supabase } from '../../lib/supabase';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { AppButton, Card, Chip, SectionTitle } from '../../components/UI';
import { money, SERVICES } from '../../utils/helpers';
import { campusToday } from '../../utils/time';
import { dayLabel, monthLabel, monthStart, shiftDay, shiftMonth, shortDayLabel } from '../../utils/revenue';
import { radius, shadow, spacing } from '../../theme';

// Day/month revenue from delivered orders (admin_revenue_* RPCs); month rows drill into a day.
export default function AdminRevenueScreen() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const today = campusToday();
  const [mode, setMode] = useState('day'); // 'day' | 'month'
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(monthStart(today));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async ({ soft = false } = {}) => {
    if (soft) setRefreshing(true);
    else setLoading(true);
    const { data: result, error: err } =
      mode === 'day'
        ? await supabase.rpc('admin_revenue_day', { p_day: day })
        : await supabase.rpc('admin_revenue_month', { p_month: month });
    if (soft) setRefreshing(false);
    else setLoading(false);
    if (err) {
      setError(errorMessage(err));
      return;
    }
    setError(null);
    setData({ mode, ...result });
  }, [mode, day, month]);

  // Loads when the tab is shown, when the period changes, and when the admin comes
  // back to this tab (orders may have been delivered since)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const isDay = mode === 'day';
  const canGoNext = isDay ? day < today : month < monthStart(today);
  const move = (step) => (isDay ? setDay(shiftDay(day, step)) : setMonth(shiftMonth(month, step)));
  const openDay = (iso) => {
    setDay(iso);
    setMode('day');
  };

  // Only show the numbers that belong to the selected period (not the previous one while loading)
  const shown = data && data.mode === mode ? data : null;
  const services = shown?.services || [];
  const days = (shown?.days || []).filter((d) => d.day <= today); // no future days
  const maxDay = Math.max(1, ...days.map((d) => Number(d.revenue)));
  const total = Number(shown?.revenue || 0);
  const orders = Number(shown?.orders || 0);

  const tiles = [
    { icon: 'cash', label: 'Revenue', value: money(total), tint: colors.success },
    { icon: 'receipt', label: 'Orders', value: String(orders), tint: colors.text },
    { icon: 'bicycle', label: 'Delivery fees', value: money(shown?.fees), tint: colors.warning },
    { icon: 'stats-chart', label: 'Average order', value: money(orders ? total / orders : 0), tint: colors.danger },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load({ soft: true })} tintColor={colors.primary} colors={[colors.primary]} />}
    >
      {/* Day / Month switch */}
      <View style={styles.switch}>
        <Chip label="Daily" icon="today" selected={isDay} onPress={() => setMode('day')} />
        <Chip label="Monthly" icon="calendar" selected={!isDay} onPress={() => setMode('month')} />
      </View>

      {/* ‹ period › */}
      <View style={styles.period}>
        <TouchableOpacity onPress={() => move(-1)} style={styles.arrow} accessibilityRole="button" accessibilityLabel={isDay ? 'Previous day' : 'Previous month'}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.periodText}>{isDay ? dayLabel(day) : monthLabel(month)}</Text>
          {isDay && day !== today ? (
            <TouchableOpacity onPress={() => setDay(today)}>
              <Text style={styles.link}>Back to today</Text>
            </TouchableOpacity>
          ) : isDay ? (
            <Text style={styles.muted}>Today</Text>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={() => move(1)}
          disabled={!canGoNext}
          style={[styles.arrow, !canGoNext && { opacity: 0.3 }]}
          accessibilityRole="button"
          accessibilityLabel={isDay ? 'Next day' : 'Next month'}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>

      {error ? (
        <Card style={{ marginTop: spacing.lg }}>
          <Text style={styles.error}>Could not load the revenue: {error}</Text>
          <AppButton title="Try again" variant="outline" icon="refresh" onPress={load} style={{ marginTop: spacing.md }} />
        </Card>
      ) : !shown ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.text} />
      ) : (
        <View style={loading && { opacity: 0.6 }}>
          {/* 2 x 2 tiles */}
          <View style={styles.stats}>
            {tiles.map((t) => (
              <View key={t.label} style={styles.stat}>
                <View style={[styles.statIcon, { backgroundColor: t.tint + '22' }]}>
                  <Ionicons name={t.icon} size={20} color={t.tint} />
                </View>
                <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                  {t.value}
                </Text>
                <Text style={styles.statLabel}>{t.label}</Text>
              </View>
            ))}
          </View>

          <SectionTitle>By service</SectionTitle>
          <Card>
            {services.map((s, i) => {
              const revenue = Number(s.revenue);
              return (
                <View key={s.service} style={[styles.serviceRow, i > 0 && styles.rowBorder]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[styles.serviceName, { flex: 1 }]}>{SERVICES[s.service] || s.service}</Text>
                    <Text style={styles.muted}>
                      {s.orders} order{Number(s.orders) === 1 ? '' : 's'}
                    </Text>
                    <Text style={styles.serviceValue}>{money(revenue)}</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.bar, { width: `${total ? (revenue / total) * 100 : 0}%` }]} />
                  </View>
                </View>
              );
            })}
          </Card>

          {!isDay ? (
            <>
              <SectionTitle>Day by day</SectionTitle>
              <Card>
                {days.length === 0 ? <Text style={styles.muted}>No days yet.</Text> : null}
                {days.map((d, i) => {
                  const revenue = Number(d.revenue);
                  return (
                    <TouchableOpacity
                      key={d.day}
                      onPress={() => openDay(d.day)}
                      style={[styles.dayRow, i > 0 && styles.rowBorder]}
                      accessibilityLabel={`${dayLabel(d.day)}: ${money(revenue)}, ${d.orders} orders`}
                    >
                      <Text style={[styles.dayName, d.day === today && { color: colors.text, fontWeight: '900' }]}>{shortDayLabel(d.day)}</Text>
                      <View style={styles.dayTrack}>
                        <View style={[styles.bar, { width: `${(revenue / maxDay) * 100}%` }]} />
                      </View>
                      <Text style={[styles.dayValue, !revenue && { color: colors.muted }]}>{money(revenue)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </Card>
            </>
          ) : null}

          <Text style={styles.note}>
            Only delivered orders are counted; cancelled and unfinished orders are left out. Revenue is what students paid, delivery fees
            included. Days follow campus time (Beirut). Profit is not shown because product cost prices are not recorded yet.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    switch: { flexDirection: 'row' },
    period: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.sm,
      marginTop: spacing.sm,
      ...shadow(colors),
    },
    arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
    periodText: { fontSize: 17, fontWeight: '900', color: colors.text },
    link: { fontSize: 13, fontWeight: '700', color: colors.primary, marginTop: 2 },
    muted: { fontSize: 13, color: colors.muted, fontWeight: '600' },
    error: { color: colors.danger, fontWeight: '700' },
    stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md, marginTop: spacing.lg },
    stat: { width: '48%', backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, ...shadow(colors) },
    statIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    statValue: { fontSize: 24, fontWeight: '900', color: colors.text, marginTop: spacing.sm },
    statLabel: { fontSize: 13, color: colors.muted, fontWeight: '700' },
    serviceRow: { paddingVertical: spacing.sm },
    rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
    serviceName: { fontSize: 15, fontWeight: '800', color: colors.text },
    serviceValue: { fontSize: 15, fontWeight: '900', color: colors.text, minWidth: 80, textAlign: 'right' },
    track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, marginTop: 8, overflow: 'hidden' },
    bar: { height: '100%', borderRadius: 4, backgroundColor: colors.success },
    dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
    dayName: { width: 58, fontSize: 13, fontWeight: '700', color: colors.muted },
    dayTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.surfaceMuted, overflow: 'hidden', marginHorizontal: spacing.sm },
    dayValue: { width: 70, textAlign: 'right', fontSize: 13, fontWeight: '800', color: colors.text },
    note: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: spacing.lg },
  });
