import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import KeyboardScroll from '../components/KeyboardScroll';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { AppButton, Badge, Card, Chip, FormInput } from '../components/UI';
import { useApp } from '../context/AppContext';
import { isStoreOpen } from '../utils/time';
import { money } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { radius, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const SAMPLE_FILES = ['Lecture_Notes_Ch3.pdf', 'Lab_Report_Final.docx', 'Project_Presentation.pptx', 'CV_2026.pdf', 'Assignment_2.pdf'];

export default function PrintingScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const PRICES = catalog.printPrices;
  const STORE = catalog.getStore('printing'); // protected: the admin can edit it but not delete it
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
  const perPage = PRICES[color];
  const printCost = nPages * nCopies * perPage;
  const bindingCost = PRICES.binding[binding] * nCopies;
  const total = printCost + bindingCost;
  const sheets = (sides === 'double' ? Math.ceil(nPages / 2) : nPages) * nCopies;

  // Pages already in the cart from other print jobs (max 200 pages per order)
  const pagesInCart = cart.storeId === 'printing' ? cart.items.reduce((s, i) => s + (i.printPages || 0), 0) : 0;

  // Simulated upload: picks a sample file and a page count
  const simulateUpload = () => {
    const file = SAMPLE_FILES[Math.floor(Math.random() * SAMPLE_FILES.length)];
    setDocName(file);
    setPages(String(5 + Math.floor(Math.random() * 40)));
  };

  const validate = () => {
    const e = {};
    if (!docName.trim()) e.docName = 'Upload or name your document.';
    if (!/^\d+$/.test(pages) || nPages <= 0) e.pages = 'Number of pages must be greater than 0.';
    if (!/^\d+$/.test(copies) || nCopies <= 0) e.copies = 'Number of copies must be greater than 0.';
    if (!e.pages && !e.copies && nPages * nCopies + pagesInCart > PRICES.maxPages) {
      e.pages = `Maximum ${PRICES.maxPages} printed pages per order (pages × copies${pagesInCart ? `, ${pagesInCart} already in cart` : ''}).`;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const add = (replace) => {
    const label = `${color === 'bw' ? 'B&W' : 'Color'} · ${sides === 'double' ? 'Double-sided' : 'Single-sided'} · ${
      binding === 'none' ? 'No binding' : binding === 'staple' ? 'Stapled' : 'Spiral'
    }`;
    const item = {
      key: `print-${Date.now()}`,
      productId: 'print-job',
      name: docName.trim(),
      emoji: '🖨️',
      details: `${nPages} pages × ${nCopies} ${nCopies > 1 ? 'copies' : 'copy'} · ${label}`,
      unitPrice: +total.toFixed(2),
      qty: 1,
      fixedQty: true,
      printPages: nPages * nCopies,
    };
    const res = addToCart('printing', item, { replace });
    if (res === 'other_store') {
      showDialog(
        'Start a new cart?',
        'Your cart contains items from another store. Empty it and add this printing job?',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Empty cart', style: 'destructive', onPress: () => add(true) }]
      );
      return;
    }
    setDocName('');
    setPages('');
    setCopies('1');
    setErrors({});
    showDialog('Added to cart', 'Your printing job was added to the Printing Office cart.', [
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
          <Text style={styles.bannerTitle}>{STORE.name}</Text>
          <Text style={styles.bannerSub}>Ready in ~{STORE.prepTime} min, delivered to your classroom.</Text>
        </View>
        <Badge label={open ? 'Open' : 'Closed'} tone={open ? 'success' : 'danger'} />
      </View>

      <Card style={styles.block}>
        <Text style={styles.step}>1 · Document</Text>
        <TouchableOpacity style={[styles.upload, errors.docName && { borderColor: colors.danger }]} activeOpacity={0.7} onPress={simulateUpload}>
          <Ionicons name={docName ? 'document-attach' : 'cloud-upload-outline'} size={28} color={colors.text} />
          <Text style={styles.uploadText} numberOfLines={1}>
            {docName || 'Tap to choose a file'}
          </Text>
          <Text style={styles.uploadHint}>{docName ? 'Tap to pick another file' : 'Simulated upload'}</Text>
        </TouchableOpacity>
        <FormInput
          placeholder="…or type the document name"
          icon="create-outline"
          value={docName}
          onChangeText={setDocName}
          error={errors.docName}
          style={{ marginTop: spacing.md }}
        />
        {/* two inputs side by side */}
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <FormInput label="Pages" placeholder="e.g. 12" value={pages} onChangeText={setPages} keyboardType="number-pad" error={errors.pages} style={{ flex: 1, marginBottom: 0 }} />
          <FormInput label="Copies" value={copies} onChangeText={setCopies} keyboardType="number-pad" error={errors.copies} style={{ flex: 1, marginBottom: 0 }} />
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
          <Chip label="Staple" sublabel={`+${money(PRICES.binding.staple)}`} selected={binding === 'staple'} onPress={() => setBinding('staple')} />
          <Chip label="Spiral" sublabel={`+${money(PRICES.binding.spiral)}`} selected={binding === 'spiral'} onPress={() => setBinding('spiral')} />
        </View>
      </Card>

      {/* Live price: recalculated on every render from the current state */}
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
      </View>

      <AppButton
        title={open ? 'Add to cart' : 'Printing Office is closed'}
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
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
    upload: {
      alignItems: 'center',
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
      borderRadius: radius.md,
      padding: spacing.lg,
    },
    uploadText: { marginTop: 6, color: colors.text, fontWeight: '800', fontSize: 15 },
    uploadHint: { color: colors.muted, fontSize: 12, marginTop: 2 },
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
  });
