import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { shadow } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Header cart button with item-count badge — StoreMenuScreen / ProductDetails → CartTab.
export default function CartButton() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const navigation = useNavigation();
  const { cartCount } = useApp();
  return (
    <TouchableOpacity style={styles.button} activeOpacity={0.7} onPress={() => navigation.navigate('CartTab', { screen: 'Cart' })}>
      <Ionicons name="bag-handle-outline" size={22} color={colors.text} />
      {cartCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{cartCount}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    button: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadow(colors),
    },
    badge: {
      position: 'absolute',
      top: -4,
      right: -4,
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 5,
    },
    badgeText: { color: colors.onPrimary, fontSize: 11, fontWeight: '800' },
  });
