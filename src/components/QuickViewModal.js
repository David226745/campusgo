import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useDialog } from '../context/DialogContext';
import useProductPurchase from '../hooks/useProductPurchase';
import { AppButton, Chip, Photo, QuantityStepper } from './UI';
import { money } from '../utils/helpers';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const WIDE = 700; // wider than this: centered window; narrower: bottom sheet

/**
 * Quick view of a product, opened from a product list.
 * Shows the photo, price, description, options and quantity, and adds to the cart
 * with the same rules as the product page (useProductPurchase).
 * After adding, the quick view closes and an "Added to cart" popup offers to keep
 * browsing or to open the cart.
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
  const showDialog = useDialog();
  const { height } = useWindowDimensions();
  const buy = useProductPurchase(product, store);
  const { stock, remaining, open } = buy;
  const qty = Math.max(buy.chosen, 1);

  // Added: close the quick view, then the "Added to cart" popup
  const onAdd = () =>
    buy.add((count) => {
      onClose();
      showDialog(
        'Added to cart',
        `${count} × ${product.name}${buy.details ? ` (${buy.details})` : ''} · ${money(buy.unitPrice * count)}`,
        [{ text: 'Keep browsing' }, { text: 'View cart', onPress: onViewCart }],
        'cart-outline'
      );
    });

  const stockTone = stock === 0 ? colors.danger : stock <= 5 ? colors.warning : colors.success;
  const stockText = stock === 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : `${stock} available`;

  return (
    <View
      style={[styles.window, wide ? styles.windowWide : styles.sheet, { maxHeight: height * (wide ? 0.88 : 0.92) }]}
      accessibilityViewIsModal
      role="dialog"
      aria-modal
      aria-label={`${product.name} quick view`}
    >
      <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
        {/* Photo across the whole width, with the close button and the price on it */}
        <View>
          <Photo uri={product.image} emoji={product.emoji} emojiSize={80} tint={store.color} style={styles.photo} />
          {!wide ? <View style={styles.handle} /> : null}
          <TouchableOpacity onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.pricePill}>
            <Text style={styles.priceText}>{money(product.price)}</Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* Store line */}
          <View style={styles.storeRow}>
            <View style={[styles.storeIcon, { backgroundColor: store.color }]}>
              <Ionicons name={store.icon} size={12} color="#FFFFFF" />
            </View>
            <Text style={styles.storeText} numberOfLines={1}>
              {store.name} · {product.category}
            </Text>
          </View>

          <Text style={styles.name} accessibilityRole="header">
            {product.name}
          </Text>
          {product.description ? <Text style={styles.desc}>{product.description}</Text> : null}

          {/* Small info pills */}
          <View style={styles.pills}>
            <View style={styles.pill}>
              <View style={[styles.dot, { backgroundColor: stockTone }]} />
              <Text style={[styles.pillText, { color: stockTone }]}>{stockText}</Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="timer-outline" size={13} color={colors.muted} />
              <Text style={styles.pillText}>~{store.prepTime} min</Text>
            </View>
            {buy.inCart > 0 ? (
              <View style={styles.pill}>
                <Ionicons name="bag-check-outline" size={13} color={colors.primary} />
                <Text style={[styles.pillText, { color: colors.primary }]}>{buy.inCart} in your cart</Text>
              </View>
            ) : null}
            {!open ? (
              <View style={[styles.pill, { backgroundColor: colors.dangerLight }]}>
                <Ionicons name="moon" size={12} color={colors.danger} />
                <Text style={[styles.pillText, { color: colors.danger }]}>Closed now</Text>
              </View>
            ) : null}
          </View>

          {/* Options, each in its own block */}
          {product.options.map((opt) => (
            <View key={opt.name} style={styles.option}>
              <View style={styles.optionHead}>
                <Text style={styles.optTitle}>{opt.name}</Text>
                <Text style={[styles.optTag, !opt.multiple && styles.optTagRequired]}>{opt.multiple ? 'Optional' : 'Choose 1'}</Text>
              </View>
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

          <TouchableOpacity onPress={() => onViewDetails(product.id)} style={styles.detailsRow} accessibilityRole="link" activeOpacity={0.7}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.detailsText}>View full details</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Sticky footer: quantity + add button with the total */}
      <View style={styles.footer}>
        <View>
          <QuantityStepper value={qty} onChange={buy.setQty} max={Math.max(remaining, 1)} />
          <Text style={styles.limit}>{remaining > 0 ? `Max ${remaining}` : 'None left'}</Text>
        </View>
        <AppButton
          title={buy.canAdd ? `Add · ${money(buy.unitPrice * qty)}` : buy.buttonLabel}
          icon={buy.canAdd ? 'bag-add-outline' : undefined}
          disabled={!buy.canAdd}
          onPress={onAdd}
          style={{ flex: 1, marginLeft: spacing.lg }}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: colors.overlay },
    bottom: { justifyContent: 'flex-end' },
    center: { justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
    window: { backgroundColor: colors.card, overflow: 'hidden', ...shadow(colors) },
    sheet: { width: '100%', borderTopLeftRadius: radius.lg + 8, borderTopRightRadius: radius.lg + 8 },
    windowWide: { width: '100%', maxWidth: 520, borderRadius: radius.lg + 8 },
    photo: { height: 230 },
    handle: { position: 'absolute', top: 8, alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.85)' },
    close: {
      position: 'absolute',
      top: 14,
      right: 14,
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadow(colors),
    },
    pricePill: {
      position: 'absolute',
      left: spacing.lg,
      bottom: -18,
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      paddingHorizontal: 16,
      paddingVertical: 8,
      ...shadow(colors),
    },
    priceText: { color: colors.onPrimary, fontSize: 18, fontWeight: '900' },
    body: { padding: spacing.lg, paddingTop: spacing.xl + 8 },
    storeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    storeIcon: { width: 20, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
    storeText: { flex: 1, fontSize: 12, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
    name: { fontSize: 24, fontWeight: '900', color: colors.text, marginTop: 6, letterSpacing: -0.5 },
    desc: { fontSize: 15, color: colors.muted, marginTop: 6, lineHeight: 22 },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.md },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    dot: { width: 7, height: 7, borderRadius: 4 },
    pillText: { fontSize: 12, fontWeight: '800', color: colors.muted },
    option: { marginTop: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
    optionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
    optTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    optTag: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.muted,
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.pill,
      paddingHorizontal: 8,
      paddingVertical: 3,
      overflow: 'hidden',
    },
    optTagRequired: { color: colors.primary, backgroundColor: colors.primaryLight },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    detailsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: spacing.lg,
      paddingVertical: spacing.sm,
    },
    detailsText: { flex: 1, fontSize: 14, fontWeight: '800', color: colors.primary },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.card,
    },
    limit: { fontSize: 11, color: colors.muted, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  });
