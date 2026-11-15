import React, { useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { qtyInCart, stockOf, useCatalog } from '../context/CatalogContext';
import CartButton from '../components/CartButton';
import { AppButton, Badge, Chip, EmptyState, Photo, QuantityStepper } from '../components/UI';
import { useApp } from '../context/AppContext';
import { isStoreOpen } from '../utils/time';
import { money } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { radius, shadow, spacing } from '../theme';
import { useStyles } from '../context/ThemeContext';

export default function ProductDetailsScreen({ route, navigation }) {
  const showDialog = useDialog();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const product = catalog.getProduct(route.params.productId);
  const store = product ? catalog.getStore(product.storeId) : null;
  const { addToCart, cart } = useApp();

  // selections: { [optionName]: [choiceLabel, ...] } — single-choice groups default to the first choice
  const [selected, setSelected] = useState(() =>
    Object.fromEntries((product?.options || []).map((o) => [o.name, o.multiple ? [] : [o.choices[0].label]]))
  );
  const [qty, setQty] = useState(1);

  useLayoutEffect(() => {
    navigation.setOptions({ title: store?.name || '', headerRight: () => <CartButton /> });
  }, [navigation, store]);

  // The product or its store may have been removed by the admin
  if (!product || !store) {
    return (
      <View style={styles.screen}>
        <EmptyState icon="fast-food-outline" title="Product not available" message="This product no longer exists." />
      </View>
    );
  }
  const open = isStoreOpen(store);

  const toggle = (opt, label) =>
    setSelected((s) => {
      if (!opt.multiple) return { ...s, [opt.name]: [label] };
      const cur = s[opt.name];
      return { ...s, [opt.name]: cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label] };
    });

  const extras = product.options.reduce(
    (sum, o) => sum + o.choices.filter((c) => selected[o.name].includes(c.label)).reduce((a, c) => a + c.price, 0),
    0
  );
  const unitPrice = product.price + extras;
  const details = product.options
    .map((o) => selected[o.name].join(', '))
    .filter(Boolean)
    .join(' · ');

  // Available quantity (set by the admin), minus what is already in the cart
  const stock = stockOf(product);
  const inCart = cart.storeId === store.id ? qtyInCart(cart, product.id) : 0;
  const remaining = Math.max(0, stock - inCart);
  const chosen = Math.min(qty, remaining); // never more than what is left
  const canAdd = remaining > 0 && open;

  const doAdd = (replace) => {
    const item = {
      key: `${product.id}|${details}`,
      productId: product.id,
      name: product.name,
      emoji: product.emoji,
      image: product.image,
      details,
      unitPrice,
      qty: chosen,
    };
    const res = addToCart(store.id, item, { replace });
    if (res === 'other_store') {
      const other = catalog.getStore(cart.storeId);
      showDialog(
        'Start a new cart?',
        `Your cart already contains items from ${other?.name || 'another store'}. A cart can only contain products from one store. Empty it and add this item?`,
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Empty cart', style: 'destructive', onPress: () => doAdd(true) }]
      );
      return;
    }
    setQty(1);
    showDialog('Added to cart', `${chosen} × ${product.name}`, [
      { text: 'Keep browsing', onPress: () => navigation.goBack() },
      { text: 'View cart', onPress: () => navigation.navigate('CartTab', { screen: 'Cart' }) },
    ], 'cart-outline');
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: spacing.lg, paddingBottom: 24 }}>
        <Photo uri={product.image} emoji={product.emoji} emojiSize={96} style={styles.hero} />

        {/* Sheet that overlaps the photo (negative margin) */}
        <View style={styles.sheet}>
          <View style={styles.titleRow}>
            <Text style={styles.name}>{product.name}</Text>
            {/* nested Text: big price + small label on the same line */}
            <Text style={styles.price}>
              {money(product.price)}
              <Text style={styles.priceHint}> base</Text>
            </Text>
          </View>
          <Text style={styles.category}>{product.category}</Text>
          {product.description ? <Text style={styles.desc}>{product.description}</Text> : null}

          {/* Availability */}
          <View style={styles.stockRow}>
            <Badge
              label={stock === 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : `${stock} available`}
              tone={stock === 0 ? 'danger' : stock <= 5 ? 'warning' : 'success'}
            />
            {inCart > 0 ? <Text style={styles.inCart}>{inCart} already in your cart</Text> : null}
          </View>
          {stock > 0 && !open ? <Badge label={`${store.name} is closed`} tone="danger" /> : null}

          {product.options.map((opt) => (
            <View key={opt.name} style={styles.optBlock}>
              <Text style={styles.optTitle}>
                {opt.name} <Text style={styles.optHint}>{opt.multiple ? 'optional' : 'choose one'}</Text>
              </Text>
              <View style={styles.chips}>
                {opt.choices.map((c) => (
                  <Chip
                    key={c.label}
                    label={c.label}
                    sublabel={c.price ? `+${money(c.price)}` : undefined}
                    selected={selected[opt.name].includes(c.label)}
                    onPress={() => toggle(opt, c.label)}
                  />
                ))}
              </View>
            </View>
          ))}

          <View style={styles.qtyRow}>
            <View>
              <Text style={[styles.optTitle, { marginBottom: 0 }]}>Quantity</Text>
              <Text style={styles.maxHint}>{remaining > 0 ? `You can add up to ${remaining}` : 'No more available'}</Text>
            </View>
            <QuantityStepper value={Math.max(chosen, 1)} onChange={setQty} max={Math.max(remaining, 1)} />
          </View>
        </View>
      </ScrollView>

      {/* Bottom bar: total on the left, button on the right */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{money(unitPrice * Math.max(chosen, 1))}</Text>
        </View>
        <AppButton
          title={stock === 0 ? 'Out of stock' : remaining === 0 ? 'All in your cart' : !open ? 'Store closed' : 'Add to cart'}
          icon={canAdd ? 'bag-add-outline' : undefined}
          disabled={!canAdd}
          onPress={() => doAdd(false)}
          style={{ flex: 1, marginLeft: spacing.lg }}
        />
      </View>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    hero: { height: 260, marginHorizontal: spacing.lg, borderRadius: radius.lg },
    sheet: {
      backgroundColor: colors.card,
      marginHorizontal: spacing.lg,
      marginTop: -32,
      borderRadius: radius.lg,
      padding: spacing.xl,
      ...shadow(colors),
    },
    titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    name: { flex: 1, fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: -0.5, marginRight: spacing.md },
    price: { fontSize: 22, fontWeight: '900', color: colors.text },
    priceHint: { fontSize: 12, fontWeight: '600', color: colors.muted },
    category: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
    desc: { fontSize: 15, color: colors.muted, marginTop: spacing.md, marginBottom: spacing.sm, lineHeight: 22 },
    optBlock: { marginTop: spacing.lg },
    optTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
    optHint: { fontSize: 13, fontWeight: '500', color: colors.muted },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    stockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm, marginBottom: 4 },
    inCart: { fontSize: 13, color: colors.muted, fontWeight: '600' },
    maxHint: { fontSize: 12, color: colors.muted, marginTop: 2 },
    qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.lg },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      backgroundColor: colors.card,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      ...shadow(colors),
    },
    totalLabel: { fontSize: 12, color: colors.muted, fontWeight: '700', textTransform: 'uppercase' },
    total: { fontSize: 24, fontWeight: '900', color: colors.text },
  });
