import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Skeleton } from './UI';
import { radius, spacing } from '../theme';
import { useStyles } from '../context/ThemeContext';

/**
 * Shown once right after signing in, while the account's data (orders, wallet,
 * cart...) is downloaded. It has the shape of the screen that is coming:
 * blue header, content blocks and the bottom tab bar.
 *   variant 'home' -> student home (hero, two tiles, search, store cards)
 *   variant 'list' -> admin and staff (a list of cards)
 */
export default function AppSkeleton({ variant = 'home', tabs = 5 }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.screen} accessibilityLabel="Loading your account" accessibilityRole="progressbar">
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerBar}>
          <Skeleton style={styles.headerTitle} />
          {variant === 'home' ? <Skeleton style={styles.headerButton} /> : null}
        </View>
      </SafeAreaView>

      <View style={styles.content}>
        {variant === 'home' ? (
          <>
            <Skeleton style={styles.hero} />
            <View style={styles.row}>
              <Skeleton style={styles.tile} />
              <Skeleton style={styles.tile} />
            </View>
            <Skeleton style={styles.search} />
            <View style={styles.row}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} style={styles.chip} />
              ))}
            </View>
            <Skeleton style={styles.cardTall} />
          </>
        ) : (
          <>
            <View style={styles.row}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} style={styles.chip} />
              ))}
            </View>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} style={styles.card} />
            ))}
          </>
        )}
      </View>

      <SafeAreaView edges={['bottom']} style={styles.tabBar}>
        {Array.from({ length: tabs }, (_, i) => (
          <View key={i} style={styles.tab}>
            <Skeleton style={styles.tabIcon} />
            <Skeleton style={styles.tabLabel} />
          </View>
        ))}
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 760, alignSelf: 'center' },
    header: { backgroundColor: colors.secondary },
    headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, paddingHorizontal: spacing.lg },
    headerTitle: { width: 150, height: 26, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.25)' },
    headerButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.25)' },
    content: { flex: 1, padding: spacing.lg, gap: spacing.md, overflow: 'hidden' },
    hero: { height: 170, borderRadius: radius.lg },
    row: { flexDirection: 'row', gap: spacing.md },
    tile: { flex: 1, height: 96, borderRadius: radius.lg },
    search: { height: 50, borderRadius: radius.pill },
    chip: { width: 84, height: 38, borderRadius: radius.pill },
    cardTall: { height: 220, borderRadius: radius.lg },
    card: { height: 130, borderRadius: radius.lg },
    tabBar: { flexDirection: 'row', backgroundColor: colors.navigationBar, paddingTop: 10, paddingBottom: 8 },
    tab: { flex: 1, alignItems: 'center', gap: 5 },
    tabIcon: { width: 24, height: 24, borderRadius: 8 },
    tabLabel: { width: 36, height: 8, borderRadius: 4 },
  });
