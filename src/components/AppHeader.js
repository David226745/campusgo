import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Custom stack header with optional back, title, and right slot — all navigators.
export default function AppHeader({ navigation, route, options, back }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const title = options.title !== undefined ? options.title : route.name;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.bar}>
        {back ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={navigation.goBack}
            activeOpacity={0.7}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        ) : null}
        <Text style={[styles.title, back ? styles.titleSmall : styles.titleLarge]} numberOfLines={1}>
          {title}
        </Text>
        {options.headerRight ? <View style={styles.right}>{options.headerRight({})}</View> : null}
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    safe: { backgroundColor: colors.secondary },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 60,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    backBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
      ...shadow(colors),
    },
    title: { flex: 1, color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.4 },
    titleLarge: { fontSize: 28 },
    titleSmall: { fontSize: 20 },
    right: { marginLeft: spacing.md },
  });
