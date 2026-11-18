import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import KeyboardScroll from '../components/KeyboardScroll';
import { useCatalog } from '../context/CatalogContext';
import { AppButton, Badge, Card, Chip, FormInput } from '../components/UI';
import { useApp } from '../context/AppContext';
import { isStoreOpen } from '../utils/time';
import { makeId, money } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { radius, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const BINDING_LABEL = { none: 'No binding', staple: 'Stapled', spiral: 'Spiral' };

/**
 * Printing Office form (course brief):
 * document name (simulated upload), pages, copies, color/B&W, sides, binding.
 * Live price from the price table; max 200 printed pages per order.
 * Jobs go only into the Printing Office cart, then follow the same
 * store → courier dispatch as every other campus store.
 */
export default function PrintingScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const PRICES = catalog.printPrices;
  const STORE = catalog.getStore('printing');
  const { addToCart, cart } = useApp();

  const [docName, setDocName] = useState('');
  const [pages, setPages] = useState('');
  const [copies, setCopies] = useState('1');
  const [color, setColor] = useState('bw');
  const [sides, setSides] = useState('single');
  const [binding, setBinding] = useState('none');
  const [errors, setErrors] = useState({});
  const open = isStoreOpen(STORE);

  const nPages = parseInt(pages, 10) || 0;
  const nCopies = parseInt(copies, 10) || 0;
  const perPage = PRICES[color] ?? 0;
  const printCost = nPages * nCopies * perPage;
  const bindingCost = (PRICES.binding?.[binding] ?? 0) * nCopies;
  const total = printCost + bindingCost;
  const sheets = (sides === 'double' ? Math.ceil(nPages / 2) : nPages) * nCopies;
  // pages already in the Printing Office cart (limit is per order, not per job)
  const pagesInCart = cart.storeId === 'printing' ? cart.items.reduce((s, i) => s + (i.printPages || 0), 0) : 0;

  const validate = () => {
    const e = {};
    if (!docName.trim()) e.docName = 'Enter the document name (simulated upload).';
    if (!/^\d+$/.test(pages) || nPages <= 0) e.pages = 'Number of pages must be greater than 0.';
    if (!/^\d+$/.test(copies) || nCopies <= 0) e.copies = 'Number of copies must be greater than 0.';
    if (!e.pages && !e.copies && nPages * nCopies + pagesInCart > PRICES.maxPages) {
      e.pages = `Maximum ${PRICES.maxPages} printed pages per order (pages × copies${pagesInCart ? `, ${pagesInCart} already in cart` : ''}).`;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const add = (replace = false) => {
    // Printing jobs may only sit in the Printing Office cart
    if (!replace && cart.storeId && cart.storeId !== 'printing' && cart.items.length > 0) {
      showDialog('Start a new cart?', 'Your cart has items from another store. Empty it and add this printing job?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Empty cart', style: 'destructive', onPress: () => add(true) },
      ]);
      return;
    }

    const label = `${color === 'bw' ? 'B&W' : 'Color'} · ${sides === 'double' ? 'Double-sided' : 'Single-sided'} · ${BINDING_LABEL[binding]}`;
    const item = {
      key: makeId('print-'),
      productId: 'print-job',
      name: docName.trim(),
      emoji: '🖨️',
      details: `${nPages} ${nPages > 1 ? 'pages' : 'page'} × ${nCopies} ${nCopies > 1 ? 'copies' : 'copy'} · ${label}`,
      unitPrice: +total.toFixed(2),
      qty: 1,
      fixedQty: true, // printing jobs are one cart line, not a quantity stepper
      printPages: nPages * nCopies,
      printOptions: { pages: nPages, copies: nCopies, color, sides, binding },
    };
    addToCart('printing', item, { replace });
    setDocName('');
    setPages('');
    setCopies('1');
    setColor('bw');
    setSides('single');
    setBinding('none');
    setErrors({});
    showDialog('Added to cart', 'The printing job was added to the Printing Office cart.', [
      { text: 'OK' },
      { text: 'View cart', onPress: () => navigation.navigate('CartTab', { screen: 'Cart' }) },
    ], 'cart-outline');
  };

  const onAdd = () => {
    if (validate()) add(false);
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <View style={styles.banner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>{STORE?.name || 'Printing Office'}</Text>
          <Text style={styles.bannerSub}>Ready in ~{STORE?.prepTime || 20} min, delivered to your classroom.</Text>
        </View>
        <Badge label={open ? 'Open' : 'Closed'} tone={open ? 'success' : 'danger'} />
      </View>

      <Card style={styles.block}>
        <Text style={styles.step}>1 · Document</Text>
        <FormInput
          label="Document name"
          icon="document-text-outline"
          placeholder="e.g. Lab report.pdf"
          value={docName}
          onChangeText={setDocName}
          error={errors.docName}
        />
        <Text style={styles.hint}>Simulated upload — enter the file name you want printed. No file is uploaded.</Text>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <FormInput
            label="Pages"
            placeholder="e.g. 12"
            value={pages}
            onChangeText={setPages}
            keyboardType="number-pad"
            error={errors.pages}
            style={{ flex: 1, marginBottom: 0 }}
          />
          <FormInput
            label="Copies"
            value={copies}
            onChangeText={setCopies}
            keyboardType="number-pad"
            error={errors.copies}
            style={{ flex: 1, marginBottom: 0 }}
          />
        </View>
      </Card>

      <Card style={styles.block}>
        <Text style={styles.step}>2 · Options</Text>
        <Text style={styles.label}>Color</Text>
        <View style={styles.chips}>
          <Chip label="Black & white" sublabel={`${money(PRICES.bw)}/page`} selected={color === 'bw'} onPress={() => setColor('bw')} />
          <Chip label="Color" sublabel={`${money(PRICES.color)}/page`} selected={color === 'color'} onPress={() => setColor('color')} />
        </View>
        <Text style={styles.label}>Sides</Text>
        <View style={styles.chips}>
          <Chip label="Single-sided" selected={sides === 'single'} onPress={() => setSides('single')} />
          <Chip label="Double-sided" selected={sides === 'double'} onPress={() => setSides('double')} />
        </View>
        <Text style={styles.label}>Binding</Text>
        <View style={styles.chips}>
          <Chip label="None" selected={binding === 'none'} onPress={() => setBinding('none')} />
          <Chip label="Staple" sublabel={`+${money(PRICES.binding?.staple)}`} selected={binding === 'staple'} onPress={() => setBinding('staple')} />
          <Chip label="Spiral" sublabel={`+${money(PRICES.binding?.spiral)}`} selected={binding === 'spiral'} onPress={() => setBinding('spiral')} />
        </View>
      </Card>

      {/* Live price: recalculated whenever pages, copies or an option changes */}
      <View style={styles.priceCard}>
        <Text style={styles.priceTitle}>3 · Price</Text>
        <PriceRow label={`${nPages} pages × ${nCopies} × ${money(perPage)}`} value={money(printCost)} />
        <PriceRow label={`Binding (${binding}) × ${nCopies}`} value={money(bindingCost)} />
        <PriceRow label="Sheets of paper" value={String(sheets)} />
        <View style={styles.priceDivider} />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{money(total)}</Text>
        </View>
        <Text style={styles.priceHint}>Max {PRICES.maxPages} printed pages per order · delivery added at checkout</Text>
      </View>

      <AppButton
        title={!open ? 'Printing Office is closed' : 'Add to Printing Office cart'}
        icon="bag-add-outline"
        onPress={onAdd}
        disabled={!open}
        style={{ marginTop: spacing.lg }}
      />
    </KeyboardScroll>
  );
}

function PriceRow({ label, value }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.priceRow}>
      <Text style={styles.priceLabel}>{label}</Text>
      <Text style={styles.priceValue}>{value}</Text>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    banner: { flexDirection: 'row', alignItems: 'center' },
    bannerTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
    bannerSub: { color: colors.muted, fontSize: 13, marginTop: 2 },
    block: { marginTop: spacing.lg },
    step: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    hint: { color: colors.muted, fontSize: 12, marginTop: -4, marginBottom: spacing.md, lineHeight: 17 },
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    priceCard: { backgroundColor: colors.secondary, borderRadius: radius.lg, padding: spacing.xl, marginTop: spacing.lg },
    priceTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', marginBottom: spacing.md },
    priceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    priceLabel: { color: colors.onSecondaryMuted, fontSize: 14 },
    priceValue: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
    priceDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: spacing.md },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    totalLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
    total: { color: colors.accent, fontSize: 28, fontWeight: '900' },
    priceHint: { color: colors.onSecondaryMuted, fontSize: 12, marginTop: spacing.md },
  });
