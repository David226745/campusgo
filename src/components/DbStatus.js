import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { dbUrl } from '../data/db';
import { radius, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Shows whether the local database (server/db.json) is reachable. Tap to check again.
export default function DbStatus() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { dbOnline, users, refreshUsers } = useAuth();
  const [checking, setChecking] = useState(false);

  const retry = async () => {
    setChecking(true);
    await refreshUsers();
    setChecking(false);
  };

  return (
    <TouchableOpacity style={styles.box} activeOpacity={0.7} onPress={retry} disabled={checking}>
      {checking ? (
        <ActivityIndicator size="small" color={colors.muted} />
      ) : (
        <View style={[styles.dot, { backgroundColor: dbOnline ? colors.success : colors.danger }]} />
      )}
      <View style={{ flex: 1, marginLeft: spacing.sm }}>
        <Text style={styles.title}>
          {dbOnline ? `Database connected · ${users.length} accounts` : 'Database offline'}
        </Text>
        <Text style={styles.sub} numberOfLines={2}>
          {dbOnline
            ? `Accounts are saved in server/db.json (${dbUrl()})`
            : 'Accounts are kept on this phone. Run "npm run db" on the computer, then tap to retry.'}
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
