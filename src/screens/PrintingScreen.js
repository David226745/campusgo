import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import KeyboardScroll from '../components/KeyboardScroll';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { AppButton, Badge, Card, Chip, FormInput } from '../components/UI';
import { useApp } from '../context/AppContext';
import { isStoreOpen } from '../utils/time';
import { money } from '../utils/helpers';
import { countPdfPages } from '../utils/pdfPages';
import { readLocalFile } from '../lib/readLocalFile';
import { uploadPrintFile } from '../lib/printFiles';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { radius, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Files the Printing Office can print
const FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/*',
];
const MAX_FILE_MB = 25;

// Formats byte size for the chosen print file row (“2.4 MB”, “830 KB”).
const fileSize = (bytes) => (!bytes ? '' : bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Ionicons name for PDF / Word / PPT / image in the document step.
function fileIcon(name = '') {
  const ext = name.split('.').pop().toLowerCase();
  if (ext === 'pdf') return 'document-text';
  if (['doc', 'docx'].includes(ext)) return 'document';
  if (['ppt', 'pptx'].includes(ext)) return 'easel';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic'].includes(ext)) return 'image';
  return 'document-attach';
}

// Print Office flow (Print tab): file + options → cart (or Cart tab after add).
export default function PrintingScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const PRICES = catalog.printPrices;
  const STORE = catalog.getStore('printing'); // protected: the admin can edit it but not delete it
  const { addToCart, cart } = useApp();
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false); // sending the file to the Printing Office
  const [file, setFile] = useState(null); // { name, size, uri, mimeType } of the chosen file
  const [reading, setReading] = useState(false); // counting the pages of a PDF
  const [detectedPages, setDetectedPages] = useState(0);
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

  // DocumentPicker for the print job; PDFs get page count via countPdfPages.
  const chooseFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, multiple: false, copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_FILE_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, file: `This file is too big (${fileSize(asset.size)}). The maximum is ${MAX_FILE_MB} MB.` }));
      return;
    }
    // asset.file: the browser's File object (web only), uploaded as it is
    setFile({ name: asset.name, size: asset.size, uri: asset.uri, mimeType: asset.mimeType, file: asset.file });
    setErrors((e) => ({ ...e, file: undefined }));
    setDetectedPages(0);

    // PDF: read the number of pages from the file
    const isPdf = asset.mimeType === 'application/pdf' || /\.pdf$/i.test(asset.name);
    const isImage = (asset.mimeType || '').startsWith('image/');
    if (isImage) setPages('1');
    if (isPdf) {
      setReading(true);
      let n = 0;
      try {
        const data = await readLocalFile(asset); // web: File object, phone: bytes
        n = countPdfPages(data instanceof ArrayBuffer ? data : await data.arrayBuffer());
      } catch {
        n = 0; // unknown: the student types the number of pages
      }
      setReading(false);
      if (n > 0) {
        setDetectedPages(n);
        setPages(String(n));
      }
    }
  };

  // Clears the selected file and page fields in the Document step.
  const removeFile = () => {
    setFile(null);
    setDetectedPages(0);
    setPages('');
  };

  // Validates file, pages, copies, and max printed pages (incl. cart).
  const validate = () => {
    const e = {};
    if (!file) e.file = 'Choose the file to print.';
    if (!/^\d+$/.test(pages) || nPages <= 0) e.pages = 'Number of pages must be greater than 0.';
    if (!/^\d+$/.test(copies) || nCopies <= 0) e.copies = 'Number of copies must be greater than 0.';
    if (!e.pages && !e.copies && nPages * nCopies + pagesInCart > PRICES.maxPages) {
      e.pages = `Maximum ${PRICES.maxPages} printed pages per order (pages × copies${pagesInCart ? `, ${pagesInCart} already in cart` : ''}).`;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Uploads file, addToCart as print job; may replace other-store cart first.
  const add = async (replace) => {
    // One store per cart: ask first, before uploading anything
    if (!replace && cart.storeId && cart.storeId !== 'printing' && cart.items.length > 0) {
      showDialog(
        'Start a new cart?',
        'Your cart contains items from another store. Empty it and add this printing job?',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Empty cart', style: 'destructive', onPress: () => add(true) }]
      );
      return;
    }

    // Send the file to the Printing Office (private storage)
    setUploading(true);
    const uploaded = await uploadPrintFile(user.id, file);
    setUploading(false);
    if (uploaded.error) {
      setErrors({ file: uploaded.error });
      return;
    }

    const label = `${color === 'bw' ? 'B&W' : 'Color'} · ${sides === 'double' ? 'Double-sided' : 'Single-sided'} · ${
      binding === 'none' ? 'No binding' : binding === 'staple' ? 'Stapled' : 'Spiral'
    }`;
    const item = {
      key: `print-${Date.now()}`,
      productId: 'print-job',
      name: file.name,
      emoji: '🖨️',
      details: `${nPages} ${nPages > 1 ? 'pages' : 'page'} × ${nCopies} ${nCopies > 1 ? 'copies' : 'copy'} · ${label}${file.size ? ` · ${fileSize(file.size)}` : ''}`,
      unitPrice: +total.toFixed(2),
      qty: 1,
      fixedQty: true,
      printPages: nPages * nCopies,
      filePath: uploaded.path, // where the Printing Office finds the file
      fileName: file.name,
    };
    addToCart('printing', item, { replace });
    setFile(null);
    setDetectedPages(0);
    setPages('');
    setCopies('1');
    setErrors({});
    showDialog('Added to cart', 'Your file was sent and the printing job was added to your cart.', [
      { text: 'OK' },
      { text: 'View cart', onPress: () => navigation.navigate('CartTab', { screen: 'Cart' }) },
    ], 'cart-outline');
  };

  // “Add to cart” button: validate then add(false) → Cart dialog.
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
        {file ? (
          // the chosen file: icon, name, size, page count
          <View style={styles.fileRow}>
            <View style={styles.fileIcon}>
              <Ionicons name={fileIcon(file.name)} size={24} color={colors.onPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fileName} numberOfLines={2}>
                {file.name}
              </Text>
              <Text style={styles.uploadHint}>
                {[fileSize(file.size), reading ? 'Counting pages…' : detectedPages ? `${detectedPages} pages found` : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
            {reading ? <ActivityIndicator color={colors.primary} style={{ marginRight: spacing.sm }} /> : null}
            <TouchableOpacity onPress={chooseFile} style={styles.fileAction} accessibilityRole="button" accessibilityLabel="Choose another file" hitSlop={6}>
              <Ionicons name="swap-horizontal" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={removeFile} style={styles.fileAction} accessibilityRole="button" accessibilityLabel="Remove file" hitSlop={6}>
              <Ionicons name="close" size={18} color={colors.danger} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.upload, errors.file && { borderColor: colors.danger }]}
            activeOpacity={0.7}
            onPress={chooseFile}
            accessibilityRole="button"
            accessibilityLabel="Choose a file to print"
          >
            <Ionicons name="cloud-upload-outline" size={28} color={colors.primary} />
            <Text style={styles.uploadText}>Choose a file</Text>
            <Text style={styles.uploadHint}>PDF, Word, PowerPoint or image · up to {MAX_FILE_MB} MB</Text>
          </TouchableOpacity>
        )}
        {errors.file ? <Text style={styles.error}>{errors.file}</Text> : null}
        <View style={{ height: spacing.md }} />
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
        title={!open ? 'Printing Office is closed' : uploading ? 'Uploading file…' : 'Add to cart'}
        icon="bag-add-outline"
        onPress={onAdd}
        disabled={!open || reading}
        loading={uploading}
        style={{ marginTop: spacing.lg }}
      />
    </KeyboardScroll>
  );
}

// One line in the live print price summary (step 3).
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
    fileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.primaryLight,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    fileIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
    fileName: { color: colors.text, fontWeight: '800', fontSize: 15 },
    fileAction: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
    error: { color: colors.danger, fontSize: 13, marginTop: 6, fontWeight: '600' },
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
