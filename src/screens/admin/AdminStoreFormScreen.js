import React, { useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import KeyboardScroll from '../../components/KeyboardScroll';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../../context/CatalogContext';
import { useStyles, useTheme } from '../../context/ThemeContext';
import { AppButton, Card, Chip, FormInput, Photo } from '../../components/UI';
import { OPEN_MODES, toMinutes } from '../../utils/time';
import { SERVICES } from '../../utils/helpers';
import { radius, spacing } from '../../theme';

const ICONS = ['restaurant', 'cafe', 'book', 'print', 'pizza', 'fast-food', 'ice-cream', 'nutrition', 'basket', 'storefront', 'medkit', 'shirt'];
const COLORS = ['#E07A3F', '#8B5E3C', '#2E7D6B', '#4A5BC4', '#C2410C', '#7C3AED', '#DB2777', '#0891B2'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Create/edit a store (from AdminStores); validates, saveStore, then goBack.
export default function AdminStoreFormScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { stores, getStore, saveStore } = useCatalog();
  const existing = route.params?.storeId ? getStore(route.params.storeId) : null;

  const [form, setForm] = useState({
    name: existing?.name || '',
    category: existing?.category || '',
    description: existing?.description || '',
    cover: existing?.cover || '',
    icon: existing?.icon || ICONS[0],
    color: existing?.color || COLORS[0],
    prepTime: String(existing?.prepTime ?? 10),
    open: existing?.open || '08:00',
    close: existing?.close || '16:00',
    openDays: existing?.openDays || [1, 2, 3, 4, 5],
    openMode: existing?.openMode || 'auto',
    serviceType: existing?.serviceType || 'other',
  });
  const [errors, setErrors] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const categories = [...new Set(stores.map((s) => s.category))];

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'Edit store' : 'New store' });
  }, [navigation, existing]);

  const toggleDay = (d) =>
    set('openDays')(form.openDays.includes(d) ? form.openDays.filter((x) => x !== d) : [...form.openDays, d].sort());

  const onSave = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Store name is required.';
    else if (stores.some((s) => s.name.toLowerCase() === form.name.trim().toLowerCase() && s.id !== existing?.id))
      e.name = 'A store with this name already exists.';
    if (!form.category.trim()) e.category = 'Category is required.';
    if (form.cover.trim() && !/^https?:\/\/\S+$/.test(form.cover.trim())) e.cover = 'Enter a web address starting with http:// or https://';
    const prep = Number(form.prepTime);
    if (!Number.isInteger(prep) || prep < 1 || prep > 120) e.prepTime = 'Preparation time must be 1–120 minutes.';
    if (!TIME.test(form.open)) e.open = 'Use HH:MM (e.g. 08:00).';
    if (!TIME.test(form.close)) e.close = 'Use HH:MM (e.g. 16:00).';
    if (!e.open && !e.close && toMinutes(form.open) >= toMinutes(form.close)) e.close = 'Closing time must be after opening time.';
    if (!form.openDays.length) e.openDays = 'Select at least one day.';
    setErrors(e);
    if (Object.keys(e).length) return;

    saveStore({
      ...(existing || {}),
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      cover: form.cover.trim(),
      icon: form.icon,
      color: form.color,
      prepTime: prep,
      open: form.open,
      close: form.close,
      openDays: form.openDays,
      openMode: form.openMode,
      serviceType: form.serviceType,
    });
    navigation.goBack();
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      {/* Live preview of the store card */}
      <View>
        {/* key: reload the preview when the address changes */}
        <Photo key={form.cover} uri={form.cover.trim()} icon={form.icon} tint={form.color} emojiSize={48} style={styles.preview} />
        <View style={styles.previewBar}>
          <View style={[styles.logo, { backgroundColor: form.color }]}>
            <Ionicons name={form.icon} size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.previewName} numberOfLines={1}>
              {form.name || 'Store name'}
            </Text>
            <Text style={styles.muted}>{form.category || 'Category'}</Text>
          </View>
        </View>
      </View>

      <Card style={styles.block}>
        <Text style={styles.group}>Details</Text>
        <FormInput label="Name" placeholder="e.g. Juice Bar" value={form.name} onChangeText={set('name')} error={errors.name} />
        <FormInput label="Category" placeholder="e.g. Drinks" value={form.category} onChangeText={set('category')} error={errors.category} />
        <View style={styles.chips}>
          {categories.map((c) => (
            <Chip key={c} label={c} selected={form.category === c} onPress={() => set('category')(c)} />
          ))}
        </View>
        <Text style={styles.label}>Service (for the revenue report)</Text>
        <View style={styles.chips}>
          {Object.entries(SERVICES).map(([k, label]) => (
            <Chip key={k} label={label} selected={form.serviceType === k} onPress={() => set('serviceType')(k)} />
          ))}
        </View>
        <FormInput label="Description" placeholder="Short description" value={form.description} onChangeText={set('description')} multiline />
        <FormInput
          label="Cover photo address (optional)"
          icon="image-outline"
          placeholder="https://…"
          value={form.cover}
          onChangeText={set('cover')}
          autoCapitalize="none"
          keyboardType="url"
          error={errors.cover}
          style={{ marginBottom: 0 }}
        />
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Look</Text>
        <Text style={styles.label}>Icon</Text>
        <View style={styles.grid}>
          {ICONS.map((i) => (
            <TouchableOpacity key={i} onPress={() => set('icon')(i)} activeOpacity={0.7} style={[styles.iconBox, form.icon === i && styles.selectedBox]}>
              <Ionicons name={i} size={22} color={form.icon === i ? colors.onPrimary : colors.muted} />
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Color</Text>
        <View style={[styles.grid, { marginBottom: 0 }]}>
          {COLORS.map((c) => (
            <TouchableOpacity key={c} onPress={() => set('color')(c)} activeOpacity={0.7} style={[styles.colorDot, { backgroundColor: c }, form.color === c && styles.colorSelected]}>
              {form.color === c ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Schedule</Text>
        <Text style={styles.label}>Open mode</Text>
        <View style={styles.chips}>
          {Object.entries(OPEN_MODES).map(([k, label]) => (
            <Chip key={k} label={label} selected={form.openMode === k} onPress={() => set('openMode')(k)} />
          ))}
        </View>
        <Text style={styles.hint}>
          {form.openMode === 'always_open'
            ? 'Takes orders at any hour, ignoring the days and times below (useful for testing).'
            : form.openMode === 'always_closed'
              ? 'Takes no orders until you change this back.'
              : 'Open on the selected days, between the opening and closing time (campus time).'}
        </Text>
        <FormInput label="Average preparation time (minutes)" icon="timer-outline" value={form.prepTime} onChangeText={set('prepTime')} keyboardType="number-pad" error={errors.prepTime} />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <FormInput label="Opens" placeholder="08:00" value={form.open} onChangeText={set('open')} error={errors.open} style={{ flex: 1 }} />
          <FormInput label="Closes" placeholder="16:00" value={form.close} onChangeText={set('close')} error={errors.close} style={{ flex: 1 }} />
        </View>
        <Text style={styles.label}>Open days</Text>
        <View style={styles.chips}>
          {DAYS.map((d, i) => (
            <Chip key={d} label={d} selected={form.openDays.includes(i)} onPress={() => toggleDay(i)} />
          ))}
        </View>
        {errors.openDays ? <Text style={styles.error}>{errors.openDays}</Text> : null}
      </Card>

      <AppButton title={existing ? 'Save changes' : 'Add store'} icon="checkmark" onPress={onSave} style={{ marginTop: spacing.xl }} />
    </KeyboardScroll>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    preview: { height: 130, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
    previewBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderBottomLeftRadius: radius.lg,
      borderBottomRightRadius: radius.lg,
      padding: spacing.lg,
    },
    logo: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    previewName: { fontSize: 17, fontWeight: '800', color: colors.text },
    muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
    block: { marginTop: spacing.lg },
    group: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg },
    iconBox: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
    selectedBox: { backgroundColor: colors.primary },
    colorDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    colorSelected: { borderWidth: 3, borderColor: colors.text },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600' },
    hint: { fontSize: 13, color: colors.muted, marginBottom: spacing.md },
  });
