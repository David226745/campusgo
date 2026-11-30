import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { radius, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Supabase reachability pill (tap to recheck) — LoginScreen / AdminSettings / StaffProfile.
export default function DbStatus() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [online, setOnline] = useState(null); // null = checking
  const [stores, setStores] = useState(0);

  const ping = useCallback(async () => {
    setOnline(null);
    const { count, error } = await supabase.from('stores').select('*', { count: 'exact', head: true });
    setStores(count || 0);
    setOnline(!error);
  }, []);

  useEffect(() => {
    ping();
  }, [ping]);

  return (
    <TouchableOpacity style={styles.box} activeOpacity={0.7} onPress={ping} disabled={online === null}>
      {online === null ? (
        <ActivityIndicator size="small" color={colors.muted} />
      ) : (
        <View style={[styles.dot, { backgroundColor: online ? colors.success : colors.danger }]} />
      )}
      <View style={{ flex: 1, marginLeft: spacing.sm }}>
        <Text style={styles.title}>
          {online === null ? 'Connecting to Supabase…' : online ? `Connected to Supabase · ${stores} stores` : 'Server unreachable'}
        </Text>
        <Text style={styles.sub} numberOfLines={2}>
          {online === false ? 'Check your internet connection, then tap to retry.' : 'Accounts, orders and stock are stored online.'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    dot: { width: 10, height: 10, borderRadius: 5 },
    title: { fontSize: 13, fontWeight: '800', color: colors.text },
    sub: { fontSize: 11, color: colors.muted, marginTop: 1 },
  });
