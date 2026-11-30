import React, { useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import KeyboardScroll from '../../components/KeyboardScroll';
import { stockOf, useCatalog } from '../../context/CatalogContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { AppButton, Card, Chip, FormInput, Photo } from '../../components/UI';
import { money } from '../../utils/helpers';
import { radius, spacing } from '../../theme';

// Create/edit a product for a store (from AdminProducts); validates, saveProduct, then goBack.
export default function AdminProductFormScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { products, getStore, getProduct, saveProduct } = useCatalog();
  const store = getStore(route.params.storeId);
  const existing = route.params.productId ? getProduct(route.params.productId) : null;

  const [form, setForm] = useState({
    name: existing?.name || '',
    category: existing?.category || '',
    price: existing ? String(existing.price) : '',
    emoji: existing?.emoji || '',
    image: existing?.image || '',
    description: existing?.description || '',
    stock: existing ? String(stockOf(existing)) : '10',
  });
  const [errors, setErrors] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const categories = [...new Set(products.filter((p) => p.storeId === store?.id).map((p) => p.category))];
  const priceNumber = Number(form.price.replace(',', '.'));
  const stockNumber = Number(form.stock);

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'Edit product' : 'New product' });
  }, [navigation, existing]);

  const onSave = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Product name is required.';
    if (!form.category.trim()) e.category = 'Category is required.';
    if (!form.price || Number.isNaN(priceNumber) || priceNumber <= 0) e.price = 'Price must be a number greater than 0.';
    else if (priceNumber > 500) e.price = 'Price looks too high (max $500).';
    if (!/^\d+$/.test(form.stock.trim()) || stockNumber > 999) e.stock = 'Quantity must be a whole number from 0 to 999.';
    if (!form.emoji.trim()) e.emoji = 'Add an emoji (shown if there is no photo).';
    if (form.image.trim() && !/^https?:\/\/\S+$/.test(form.image.trim())) e.image = 'Enter a web address starting with http:// or https://';
    setErrors(e);
    if (Object.keys(e).length) return;

    saveProduct({
      ...(existing || {}),
      storeId: store.id,
      name: form.name.trim(),
      category: form.category.trim(),
      price: Math.round(priceNumber * 100) / 100,
      emoji: form.emoji.trim(),
      image: form.image.trim(),
      description: form.description.trim(),
      stock: stockNumber,
      inStock: stockNumber > 0,
    });
    navigation.goBack();
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      {/* Live preview of the product card */}
      <View style={styles.preview}>
        {/* key: reload the preview when the address changes */}
        <Photo key={form.image} uri={form.image.trim()} emoji={form.emoji || '🛍️'} emojiSize={40} style={styles.previewImage} />
        <View style={{ flex: 1 }}>
          <Text style={styles.previewName} numberOfLines={2}>
            {form.name || 'Product name'}
          </Text>
          <Text style={[styles.muted, { color: colors.onSecondaryMuted }]}>{store?.name}</Text>
          <Text style={styles.previewPrice}>{money(priceNumber || 0)}</Text>
        </View>
      </View>

      <Card style={styles.block}>
        <Text style={styles.group}>Details</Text>
        <FormInput label="Name" placeholder="e.g. Club Sandwich" value={form.name} onChangeText={set('name')} error={errors.name} />
        <FormInput label="Category" placeholder="e.g. Sandwiches" value={form.category} onChangeText={set('category')} error={errors.category} />
        {categories.length ? (
          <View style={styles.chips}>
            {categories.map((c) => (
              <Chip key={c} label={c} selected={form.category === c} onPress={() => set('category')(c)} />
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <FormInput label="Price ($)" placeholder="3.50" value={form.price} onChangeText={set('price')} keyboardType="decimal-pad" error={errors.price} style={{ flex: 1 }} />
          <FormInput label="Emoji" placeholder="🥪" value={form.emoji} onChangeText={set('emoji')} error={errors.emoji} style={{ flex: 1 }} />
        </View>
        <FormInput label="Description" placeholder="Short description" value={form.description} onChangeText={set('description')} multiline />
        <FormInput
          label="Photo address (optional)"
          icon="image-outline"
          placeholder="https://…"
          value={form.image}
          onChangeText={set('image')}
          autoCapitalize="none"
          keyboardType="url"
          error={errors.image}
          style={{ marginBottom: 0 }}
        />
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Stock</Text>
        <FormInput
          label="Available quantity"
          icon="cube-outline"
          placeholder="e.g. 10"
          value={form.stock}
          onChangeText={set('stock')}
          keyboardType="number-pad"
          maxLength={3}
          error={errors.stock}
          style={{ marginBottom: 6 }}
        />
        <Text style={styles.muted}>
          Students cannot order more than this quantity. It goes down when an order is placed. 0 means out of stock.
        </Text>
      </Card>

      {existing?.options?.length ? (
        <Text style={[styles.muted, { marginTop: spacing.md }]}>
          This product has {existing.options.length} option group(s) (e.g. {existing.options[0].name}); they are kept as they are.
        </Text>
      ) : null}

      <AppButton title={existing ? 'Save changes' : 'Add product'} icon="checkmark" onPress={onSave} style={{ marginTop: spacing.xl }} />
    </KeyboardScroll>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    preview: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.secondary, borderRadius: radius.lg, padding: spacing.lg },
    previewImage: { width: 92, height: 92, borderRadius: radius.md, marginRight: spacing.lg },
    previewName: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
    previewPrice: { fontSize: 22, fontWeight: '900', color: colors.accent, marginTop: 4 },
    muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
    block: { marginTop: spacing.lg },
    group: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    switchRow: { flexDirection: 'row', alignItems: 'center' },
    switchTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  });
