import React from 'react';
import { Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme';

export default function AppearanceToggle() {
  const { colors, dark, setDarkMode } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.card }}>
      <Ionicons name={dark ? 'moon' : 'moon-outline'} size={20} color={colors.text} />
      <Text style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: '700' }}>Dark mode</Text>
      <Switch accessibilityLabel="Dark mode" value={dark} onValueChange={setDarkMode}
        trackColor={{ false: colors.border, true: colors.primary }} thumbColor={dark ? colors.onPrimary : colors.card} />
    </View>
  );
}
