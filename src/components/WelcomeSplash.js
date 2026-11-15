import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Bundled (static) images: the Antonine University logo, in blue for the light
// theme and in white for the dark theme
const logo = require('../../assets/campusgo-antonine-v2.png');

// Shown while the app starts (loading the session and the user's data)
export default function WelcomeSplash() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    // Hide the native splash once this screen is drawn, so there is no blank flash in between
    <View style={styles.container} onLayout={() => SplashScreen.hideAsync().catch(() => {})}>
      <View style={styles.center}>
        <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Université Antonine" />
        <Text style={styles.title}>CampusGo</Text>
        <Text style={styles.welcome}>Welcome!</Text>
        <Text style={styles.subtitle}>
          Food, coffee, stationery and printing{'\n'}delivered to your classroom between classes.
        </Text>
      </View>

      <View style={styles.footer}>
        <ActivityIndicator color={colors.text} />
        <Text style={styles.footerText}>Université Antonine</Text>
      </View>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg, padding: spacing.xl },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    // the wordmark is about 3.3 times wider than it is tall
    logo: { width: 160, height: 160, borderRadius: 24 },
    title: { fontSize: 40, fontWeight: '900', color: colors.text, marginTop: spacing.xl, letterSpacing: -1 },
    welcome: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
    subtitle: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: spacing.sm, lineHeight: 22 },
    footer: { alignItems: 'center', paddingBottom: spacing.xl },
    footerText: { fontSize: 13, color: colors.muted, marginTop: spacing.md, fontWeight: '600' },
  });
