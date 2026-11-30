import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

// Round header action button (e.g. add) — AdminStores / AdminProducts / AdminStaff.
export default function HeaderButton({ icon = 'add', onPress }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      hitSlop={8}
      // inline style: the color depends on the current theme
      style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={icon} size={24} color={colors.onPrimary} />
    </TouchableOpacity>
  );
}
