import React from 'react';
import { Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { radius, spacing } from '../theme';

// Dark-mode switch saved on the account — ProfileScreen / StaffProfile / AdminSettings.
export default function AppearanceToggle() {
  const { colors, dark } = useTheme();
  const { setDarkPreference } = useAuth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.card }}>
      <Ionicons name={dark ? 'moon' : 'moon-outline'} size={20} color={colors.text} />
      <Text style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: '700' }}>Dark mode</Text>
      <Switch
        accessibilityLabel="Dark mode"
        value={dark}
        onValueChange={setDarkPreference}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={dark ? colors.onPrimary : colors.card}
      />
    </View>
  );
}
