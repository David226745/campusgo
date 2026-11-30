import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';
import { useRevealOnFocus } from './KeyboardScroll';

// Theme colors + styles shorthand for the shared UI primitives below.
function useUI() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return { colors, styles };
}

// Pill CTA button (optional spinner/icon) — forms, checkout, auth, dialogs.
export function AppButton({ title, onPress, variant = 'primary', disabled, loading, icon, style }) {
  const { colors, styles } = useUI();
  const variants = {
    primary: { bg: colors.primary, border: colors.primary, text: colors.onPrimary },
    dark: { bg: colors.secondary, border: colors.secondary, text: '#FFFFFF' },
    outline: { bg: 'transparent', border: colors.border, text: colors.text },
    danger: { bg: colors.dangerLight, border: colors.dangerLight, text: colors.danger },
  };
  const v = variants[variant];
  const off = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={off}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      // array of styles: base style + dynamic colors + optional overrides
      style={[styles.button, { backgroundColor: v.bg, borderColor: v.border }, disabled && !loading && styles.disabled, style]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.text} style={{ marginRight: 8 }} />
      ) : icon ? (
        <Ionicons name={icon} size={18} color={v.text} style={{ marginRight: 8 }} />
      ) : null}
      <Text style={[styles.buttonText, { color: v.text }]} numberOfLines={1}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

// Labeled text field with optional icon / password eye — Login, SignUp, forms.
export function FormInput({ label, error, style, icon, secureTextEntry, onFocus, onBlur, ...props }) {
  const { colors, styles } = useUI();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const reveal = useRevealOnFocus(); // provided by KeyboardScroll, if the field is inside one
  return (
    <View style={[{ marginBottom: spacing.md }, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {/* the border turns blue while typing, red when there is an error */}
      <View style={[styles.inputWrap, focused && styles.inputFocused, error && { borderColor: colors.danger }]}>
        {icon ? <Ionicons name={icon} size={18} color={focused ? colors.primary : colors.muted} style={{ marginRight: 8 }} /> : null}
        <TextInput
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel={label || props.placeholder}
          secureTextEntry={secureTextEntry && hidden}
          onFocus={(e) => {
            setFocused(true);
            // keep the field above the keyboard when moving from one field to another
            if (reveal) setTimeout(reveal, 150);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {secureTextEntry ? (
          <TouchableOpacity
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

// Selectable pill for options or filters — menus, checkout, RoomPicker, admin lists.
export function Chip({ label, selected, onPress, disabled, sublabel, icon }) {
  const { colors, styles } = useUI();
  const textColor = selected ? colors.onPrimary : disabled ? colors.muted : colors.text;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={sublabel ? `${label}, ${sublabel}` : label}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={[styles.chip, selected && styles.chipSelected, disabled && styles.chipDisabled]}
    >
      <View style={styles.chipRow}>
        {icon ? <Ionicons name={icon} size={15} color={textColor} style={{ marginRight: 6 }} /> : null}
        <Text style={[styles.chipText, { color: textColor }]}>{label}</Text>
      </View>
      {sublabel ? <Text style={[styles.chipSub, selected && { color: colors.onPrimaryMuted }]}>{sublabel}</Text> : null}
    </TouchableOpacity>
  );
}

// Colored status pill with a dot — OrdersScreen, OrderTicket, store menus, admin.
export function Badge({ label, tone = 'neutral' }) {
  const { colors, styles } = useUI();
  const tones = {
    success: [colors.successLight, colors.success],
    danger: [colors.dangerLight, colors.danger],
    warning: [colors.warningLight, colors.warning],
    info: [colors.primary, colors.onPrimary],
    neutral: [colors.surfaceMuted, colors.muted],
  };
  const [bg, fg] = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: fg }]} />
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

// Maps order status → Badge tone — OrdersScreen / OrderTicket.
export function statusTone(status) {
  if (status === 'Delivered') return 'success';
  if (status === 'Cancelled') return 'danger';
  if (status === 'Received' || status === 'Ready') return 'warning'; // waiting for the store / a courier
  return 'info';
}

// Elevated content panel — Cart, Checkout, auth forms, OrderTracking.
export function Card({ children, style }) {
  const { styles } = useUI();
  return <View style={[styles.card, style]}>{children}</View>;
}

// Section heading with optional right slot — Profile, Wallet, admin screens.
export function SectionTitle({ children, right }) {
  const { styles } = useUI();
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

// − / qty / + stepper — Cart, ProductDetails, QuickView, admin stock.
export function QuantityStepper({ value, onChange, min = 1, max = Infinity }) {
  const { colors, styles } = useUI();
  const atMin = value <= min;
  const atMax = value >= max;
  return (
    <View style={styles.stepper}>
      <TouchableOpacity
        style={[styles.stepBtn, atMin && { opacity: 0.4 }]}
        onPress={() => onChange(value - 1)}
        disabled={atMin}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
      >
        <Ionicons name="remove" size={18} color={colors.text} />
      </TouchableOpacity>
      <Text style={styles.stepValue} accessibilityLabel={`Quantity ${value}`}>
        {value}
      </Text>
      <TouchableOpacity
        style={[styles.stepBtn, styles.stepBtnPlus, atMax && { opacity: 0.35 }]}
        onPress={() => onChange(value + 1)}
        disabled={atMax}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
      >
        <Ionicons name="add" size={18} color={colors.onPrimary} />
      </TouchableOpacity>
    </View>
  );
}

// Centered empty placeholder for lists with no data — Orders, Cart, admin boards.
export function EmptyState({ icon, title, message, children }) {
  const { colors, styles } = useUI();
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={40} color={colors.text} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMsg}>{message}</Text> : null}
      {children}
    </View>
  );
}

// Label / value summary line — Cart totals, Checkout, OrderTracking.
export function Row({ label, value, bold }) {
  const { styles } = useUI();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowBold]}>{value}</Text>
    </View>
  );
}

// Pulsing placeholder block while content loads — AppSkeleton and loading UIs.
export function Skeleton({ style }) {
  const { styles } = useUI();
  const [pulse] = useState(() => new Animated.Value(0.5)); // created once
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop(); // cleanup
  }, [pulse]);
  return <Animated.View style={[styles.skeleton, style, { opacity: pulse }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

// Remote image with emoji/icon fallback while loading/failed — menus, cart, product cards.
export function Photo({ uri, emoji, icon, tint, style, emojiSize = 34, resizeMode = 'cover' }) {
  const { colors, styles } = useUI();
  const [loading, setLoading] = useState(!!uri);
  const [failed, setFailed] = useState(false);
  const showImage = uri && !failed;
  return (
    <View style={[styles.photo, { backgroundColor: tint ? tint + '22' : colors.surfaceMuted }, style]}>
      {showImage ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode={resizeMode}
          onLoadEnd={() => setLoading(false)}
          onError={() => setFailed(true)}
        />
      ) : icon ? (
        <Ionicons name={icon} size={emojiSize} color={tint || colors.text} />
      ) : (
        <Text style={{ fontSize: emojiSize }}>{emoji || '🛍️'}</Text>
      )}
      {showImage && loading ? <ActivityIndicator color={colors.text} /> : null}
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 52,
      paddingVertical: 13,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.pill,
      borderWidth: 1.5,
    },
    buttonText: { fontSize: 16, fontWeight: '800' },
    disabled: { opacity: 0.4 },
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
    inputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: 'transparent',
      paddingHorizontal: 14,
    },
    inputFocused: { borderColor: colors.primary, backgroundColor: colors.card },
    input: { flex: 1, paddingVertical: 13, fontSize: 16, color: colors.text, outlineStyle: 'none' },
    error: { color: colors.danger, fontSize: 13, marginTop: 4, fontWeight: '600' },
    chip: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: radius.pill,
      backgroundColor: colors.card,
      borderWidth: 1.5,
      borderColor: colors.border,
      marginRight: 8,
      marginBottom: 8,
      alignItems: 'center',
    },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipDisabled: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted },
    chipRow: { flexDirection: 'row', alignItems: 'center' },
    chipText: { fontSize: 14, fontWeight: '700' },
    chipSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      alignSelf: 'flex-start',
    },
    badgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
    badgeText: { fontSize: 12, fontWeight: '800' },
    card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, ...shadow(colors) },
    sectionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.xl,
      marginBottom: spacing.md,
    },
    sectionTitle: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    stepper: { flexDirection: 'row', alignItems: 'center' },
    stepBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnPlus: { backgroundColor: colors.primary },
    stepValue: { minWidth: 34, textAlign: 'center', fontSize: 16, fontWeight: '800', color: colors.text },
    empty: { alignItems: 'center', padding: spacing.xl, marginTop: 48 },
    emptyIcon: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
    emptyMsg: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: spacing.lg, lineHeight: 20 },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
    rowLabel: { fontSize: 15, color: colors.muted },
    rowValue: { fontSize: 15, color: colors.text, fontWeight: '600' },
    rowBold: { fontWeight: '800', color: colors.text, fontSize: 18 },
    photo: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    skeleton: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md },
  });
