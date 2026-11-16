import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useApp } from '../context/AppContext';
import useProductPurchase from '../hooks/useProductPurchase';
import { AppButton, Badge, Chip, Photo, QuantityStepper } from './UI';
import { money } from '../utils/helpers';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const WIDE = 700; // wider than this: centered window; narrower: bottom sheet

/**
 * Quick view of a product, opened from a product list.
 * Shows the photo, price, description, options and quantity, and adds to the cart
 * with the same rules as the product page (useProductPurchase).
 * Closes with the X button, the Escape key / Android back button, or a tap outside.
 * On the web the Modal keeps keyboard focus inside the window while it is open.
 *
 * Props: productId (null = closed), onClose, onViewDetails(productId), onViewCart
 */
export default function QuickViewModal({ productId, onClose, onViewDetails, onViewCart }) {
  const styles = useStyles(makeStyles);
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const catalog = useCatalog();
  const product = productId ? catalog.getProduct(productId) : null;
  const store = product ? catalog.getStore(product.storeId) : null;
  const visible = !!product && !!store;

  return (
    <Modal visible={visible} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.backdrop, wide ? styles.center : styles.bottom]}>
        {/* tap outside the window to close */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close quick view" />
        {visible ? (
          // key: start fresh (options, quantity) for each product
          <QuickViewContent
            key={product.id}
            product={product}
            store={store}
            wide={wide}
            onClose={onClose}
            onViewDetails={onViewDetails}
            onViewCart={onViewCart}
          />
        ) : null}
      </View>
    </Modal>
  );
}

function QuickViewContent({ product, store, wide, onClose, onViewDetails, onViewCart }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { height } = useWindowDimensions();
  const { cartCount } = useApp();
  const buy = useProductPurchase(product, store);
  const [added, setAdded] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []); // cleanup

  const onAdd = () =>
    buy.add(() => {
      setAdded(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setAdded(false), 1800);
    });

  const { stock, remaining, open } = buy;

  return (
    <View
      style={[styles.window, wide ? styles.windowWide : styles.sheet, { maxHeight: height * (wide ? 0.85 : 0.9) }]}
      accessibilityViewIsModal
      role="dialog"
      aria-modal
      aria-label={`${product.name} quick view`}
    >
      {!wide ? <View style={styles.handle} /> : null}

      <ScrollView contentContainerStyle={{ padding: spacing.lg }} bounces={false}>
        <View>
          <Photo uri={product.image} emoji={product.emoji} emojiSize={72} style={styles.photo} />
          <TouchableOpacity onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.titleRow}>
          <Text style={styles.name} accessibilityRole="header">
            {product.name}
          </Text>
          <Text style={styles.price}>{money(product.price)}</Text>
        </View>
        <Text style={styles.store}>
          {store.name} · {product.category}
        </Text>
        {product.description ? <Text style={styles.desc}>{product.description}</Text> : null}

        <View style={styles.badges}>
          <Badge
            label={stock === 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : `${stock} available`}
            tone={stock === 0 ? 'danger' : stock <= 5 ? 'warning' : 'success'}
          />
          {!open ? <Badge label={`${store.name} is closed`} tone="danger" /> : null}
          {buy.inCart > 0 ? <Text style={styles.muted}>{buy.inCart} in your cart</Text> : null}
        </View>

        {product.options.map((opt) => (
          <View key={opt.name} style={{ marginTop: spacing.md }}>
            <Text style={styles.optTitle}>
              {opt.name} <Text style={styles.muted}>{opt.multiple ? 'optional' : 'choose one'}</Text>
            </Text>
            <View style={styles.chips}>
              {opt.choices.map((c) => (
                <Chip
                  key={c.label}
                  label={c.label}
                  sublabel={c.price ? `+${money(c.price)}` : undefined}
                  selected={(buy.selected[opt.name] || []).includes(c.label)}
                  onPress={() => buy.toggle(opt, c.label)}
                />
              ))}
            </View>
          </View>
        ))}

        <View style={styles.qtyRow}>
          <View>
            <Text style={[styles.optTitle, { marginBottom: 0 }]}>Quantity</Text>
            <Text style={styles.muted}>{remaining > 0 ? `Up to ${remaining}` : 'No more available'}</Text>
          </View>
          <QuantityStepper value={Math.max(buy.chosen, 1)} onChange={buy.setQty} max={Math.max(remaining, 1)} />
        </View>

        <View style={styles.links}>
          <TouchableOpacity onPress={() => onViewDetails(product.id)} accessibilityRole="link" hitSlop={6}>
            <Text style={styles.link}>View full details</Text>
          </TouchableOpacity>
          {cartCount > 0 ? (
            <TouchableOpacity onPress={onViewCart} accessibilityRole="link" accessibilityLabel={`View cart, ${cartCount} items`} hitSlop={6}>
              <Text style={styles.link}>View cart ({cartCount})</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>

      {/* footer: total and add button */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{money(buy.unitPrice * Math.max(buy.chosen, 1))}</Text>
        </View>
        <AppButton
          title={added ? 'Added ✓' : buy.buttonLabel}
          icon={!added && buy.canAdd ? 'bag-add-outline' : undefined}
          disabled={!buy.canAdd && !added}
          onPress={added ? undefined : onAdd}
          style={[{ flex: 1, marginLeft: spacing.lg }, added && { backgroundColor: colors.success, borderColor: colors.success }]}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
    bottom: { justifyContent: 'flex-end' },
    center: { justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
    window: { backgroundColor: colors.card, overflow: 'hidden', ...shadow(colors) },
    sheet: { width: '100%', borderTopLeftRadius: radius.lg + 8, borderTopRightRadius: radius.lg + 8 },
    windowWide: { width: '100%', maxWidth: 480, borderRadius: radius.lg + 8 },
    handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: 10 },
    photo: { height: 200, borderRadius: radius.lg },
    close: {
      position: 'absolute',
      top: 10,
      right: 10,
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadow(colors),
    },
    titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.lg },
    name: { flex: 1, fontSize: 21, fontWeight: '900', color: colors.text, marginRight: spacing.md },
    price: { fontSize: 20, fontWeight: '900', color: colors.text },
    store: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
    desc: { fontSize: 14, color: colors.muted, marginTop: spacing.sm, lineHeight: 20 },
    badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: spacing.md },
    muted: { fontSize: 13, color: colors.muted, fontWeight: '500' },
    optTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.lg },
    links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg },
    link: { fontSize: 14, fontWeight: '800', color: colors.primary, textDecorationLine: 'underline' },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.lg,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.card,
    },
    totalLabel: { fontSize: 12, color: colors.muted, fontWeight: '700', textTransform: 'uppercase' },
    total: { fontSize: 22, fontWeight: '900', color: colors.text },
  });
