import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import KeyboardScroll from '../components/KeyboardScroll';
import { Ionicons } from '@expo/vector-icons';
import { cartStockProblems, useCatalog } from '../context/CatalogContext';
import { useApp } from '../context/AppContext';
import { AppButton, Card, Chip, Row } from '../components/UI';
import CampusMap from '../components/CampusMap';
import OtherLocationFields from '../components/OtherLocationFields';
import { uploadLocationPhoto } from '../lib/locationPhotos';
import { useAuth } from '../context/AuthContext';
import RoomPicker, { defaultRoom, hasRooms, isValidRoom } from '../components/RoomPicker';
import { getSlotState, isStoreOpen, slotLabel } from '../utils/time';
import { deliveryFeeFor, MIN_ORDER, money, PAYMENT_LABELS, placeLabel } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { radius, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Place order from Cart: where/when/pay → OrderTracking on success.
export default function CheckoutScreen({ navigation }) {
  const showDialog = useDialog();
  const styles = useStyles(makeStyles);
  const catalog = useCatalog();
  const { cart, cartSubtotal, wallet, whish, locations, placeOrder } = useApp();
  const { user } = useAuth();
  const store = catalog.getStore(cart.storeId);

  const [buildingId, setBuildingId] = useState(null);
  const [room, setRoom] = useState('');
  const [slotId, setSlotId] = useState(null);
  const [payment, setPayment] = useState('wallet');
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false); // waiting for the server
  // "Other location": description of the place and an optional photo
  const [locationNote, setLocationNote] = useState('');
  const [locationPhoto, setLocationPhoto] = useState(null);

  if (!store) return null;

  const fee = deliveryFeeFor(cartSubtotal);
  const total = +(cartSubtotal + fee).toFixed(2);
  const building = catalog.buildings.find((b) => b.id === buildingId);
  const slot = catalog.deliverySlots.find((s) => s.id === slotId);
  const buildingName = (id) => catalog.buildings.find((b) => b.id === id)?.name;
  const otherPlace = !!building?.needs_description; // "Other location"

  // Map/tile building pick; resets room if invalid for that building.
  const chooseBuilding = (id) => {
    const b = catalog.buildings.find((x) => x.id === id);
    setBuildingId(id);
    if (!isValidRoom(b, room, catalog.rooms)) setRoom(defaultRoom(b)); // Green Field: no room to choose
  };

  // Fills building + room from a saved location chip.
  const applySaved = (loc) => {
    setBuildingId(loc.buildingId);
    setRoom(loc.room);
  };

  // Checks delivery, payment, min order, store open, and stock before placeOrder.
  const validate = () => {
    const e = {};
    if (!building) e.building = 'Choose a building.';
    if (!room) e.room = 'Choose a room.';
    else if (building && !isValidRoom(building, room, catalog.rooms)) e.room = `Choose a room of ${building.name}.`;
    if (otherPlace && locationNote.trim().length < 5) e.locationNote = 'Describe where you are (at least 5 characters).';
    if (!slot) e.slot = 'Choose a delivery time.';
    else if (getSlotState(slot, store).disabled) e.slot = 'This slot is no longer available. Choose another one.';
    if (payment === 'whish' && !whish) e.payment = 'Link your Whish account first (Profile → Whish Money).';
    else if (payment === 'whish' && whish.balance < total)
      e.payment = `Not enough money on Whish (${money(whish.balance)}). Add money to Whish or choose another payment method.`;
    if (payment === 'wallet' && wallet.balance < total)
      e.payment = `Insufficient wallet balance (${money(wallet.balance)}). Top up your wallet or pay cash on delivery.`;
    if (cartSubtotal < MIN_ORDER) e.form = `Minimum order is ${money(MIN_ORDER)}.`;
    if (!isStoreOpen(store)) e.form = `${store.name} is closed.`;
    // Last check of the quantities: the stock may have changed since the items were added
    const short = cartStockProblems(cart, catalog.products);
    if (short.length) e.form = `Not enough in stock: ${short.map((p) => `${p.name} (${p.available} available)`).join(', ')}. Go back to your cart to fix it.`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Confirm dialog then placeOrder → OrderTracking (or Whish link via Profile).
  const onPlace = () => {
    if (!validate()) return;
    showDialog(
      'Confirm order',
      `${store.name}\nDeliver to ${placeLabel(building.name, room)}${otherPlace ? ` – ${locationNote.trim()}` : ''}${
        otherPlace && locationPhoto ? ' (with photo)' : ''
      }\nTime: ${slotLabel(slot)}\nPayment: ${PAYMENT_LABELS[payment]}\nTotal: ${money(total)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Place order',
          onPress: async () => {
            // The server checks the stock and the wallet again and places the order
            setPlacing(true);
            // the photo of the place is sent first
            let photoPath = null;
            if (otherPlace && locationPhoto) {
              const uploaded = await uploadLocationPhoto(user.id, locationPhoto);
              if (uploaded.error) {
                setPlacing(false);
                setErrors({ form: uploaded.error });
                return;
              }
              photoPath = uploaded.path;
            }
            const result = await placeOrder({
              store,
              building: building.name,
              room,
              slot: slotLabel(slot),
              payment,
              locationNote: otherPlace ? locationNote.trim() : null,
              locationPhoto: photoPath,
            });
            setPlacing(false);
            if (result.error) {
              setErrors({ form: result.error });
              return;
            }
            navigation.popToTop();
            navigation.navigate('OrderTracking', { orderId: result.order.id });
          },
        },
      ]
    );
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      {/* 1. Where */}
      <Card>
        <StepTitle number="1" title="Where?" icon="location" />
        {locations.length ? (
          <>
            <Text style={styles.small}>Saved locations</Text>
            <View style={styles.chips}>
              {locations.map((l) => (
                <Chip
                  key={l.id}
                  label={l.label}
                  icon="bookmark"
                  sublabel={placeLabel(buildingName(l.buildingId), l.room)}
                  selected={buildingId === l.buildingId && room === l.room}
                  onPress={() => applySaved(l)}
                />
              ))}
            </View>
          </>
        ) : null}
        {/* tap a building on the campus map (or use the list below) */}
        <CampusMap value={buildingId} onChange={chooseBuilding} />
        <Text style={[styles.small, { marginTop: spacing.sm }]}>Building</Text>
        {/* Grid of tiles: 48% wide each, wrapping onto several rows */}
        <View style={styles.grid}>
          {catalog.buildings.map((b) => {
            const selected = buildingId === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                style={[styles.tile, selected && styles.tileSelected]}
                activeOpacity={0.75}
                onPress={() => chooseBuilding(b.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${b.name}, ${b.description}`}
              >
                {hasRooms(b) ? <Text style={[styles.tileLetter, selected && styles.onSelected]}>{b.id}</Text> : null}
                <Text style={[styles.tileName, selected && styles.onSelected]} numberOfLines={1}>
                  {b.name}
                </Text>
                <Text style={[styles.tileDesc, selected && styles.onSelected]} numberOfLines={1}>
                  {b.description}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {errors.building ? <Text style={styles.error}>{errors.building}</Text> : null}
        <View style={{ marginTop: spacing.md }}>
          {otherPlace ? (
            <OtherLocationFields
              note={locationNote}
              onNoteChange={setLocationNote}
              photo={locationPhoto}
              onPhotoChange={setLocationPhoto}
              error={errors.locationNote}
            />
          ) : (
            <RoomPicker buildingId={buildingId} value={room} onChange={setRoom} error={errors.room} />
          )}
        </View>
      </Card>

      {/* 2. When */}
      <Card style={styles.block}>
        <StepTitle number="2" title="When?" icon="time" />
        <Text style={styles.small}>
          Class-break slots · {store.name} needs ~{store.prepTime} min
        </Text>
        <View style={styles.chips}>
          {catalog.deliverySlots.map((s) => {
            const st = getSlotState(s, store);
            return (
              <Chip
                key={s.id}
                label={slotLabel(s)}
                sublabel={st.disabled ? st.reason : 'Available'}
                disabled={st.disabled}
                selected={slotId === s.id}
                onPress={() => setSlotId(s.id)}
              />
            );
          })}
        </View>
        {errors.slot ? <Text style={styles.error}>{errors.slot}</Text> : null}
      </Card>

      {/* 3. Payment */}
      <Card style={styles.block}>
        <StepTitle number="3" title="Payment" icon="card" />
        <PayOption
          icon="wallet"
          title="Campus Wallet"
          subtitle={`Balance: ${money(wallet.balance)}`}
          selected={payment === 'wallet'}
          onPress={() => setPayment('wallet')}
        />
        <PayOption
          icon="cash"
          title="Cash on delivery"
          subtitle="Pay the courier when you receive your order"
          selected={payment === 'cash'}
          onPress={() => setPayment('cash')}
        />
        <PayOption
          icon="phone-portrait"
          title="Whish Money"
          subtitle={whish ? `Demo account · balance ${money(whish.balance)}` : 'Not linked yet: tap to link your demo account'}
          selected={payment === 'whish'}
          onPress={() => (whish ? setPayment('whish') : navigation.navigate('ProfileTab', { screen: 'Whish', initial: false }))}
        />
        {errors.payment ? <Text style={styles.error}>{errors.payment}</Text> : null}
      </Card>

      {/* Summary */}
      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Order summary</Text>
        <Row label={store.name} value={`${cart.items.reduce((s, i) => s + i.qty, 0)} item(s)`} />
        <Row label="Subtotal" value={money(cartSubtotal)} />
        <Row label="Delivery fee" value={fee === 0 ? 'Free' : money(fee)} />
        <View style={styles.divider} />
        <Row label="Total" value={money(total)} bold />
      </View>
      {errors.form ? <Text style={[styles.error, { marginTop: spacing.sm }]}>{errors.form}</Text> : null}

      <AppButton
        title={placing ? 'Placing order…' : `Place order · ${money(total)}`}
        icon="checkmark-circle"
        onPress={onPlace}
        loading={placing}
        style={{ marginTop: spacing.lg }}
      />
    </KeyboardScroll>
  );
}

// Numbered section heading for Where / When / Payment steps.
function StepTitle({ number, title, icon }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <Text style={styles.stepTitle}>{title}</Text>
      <Ionicons name={icon} size={20} color={colors.text} />
    </View>
  );
}

// Payment method row (wallet / cash / Whish) in the Payment step.
function PayOption({ icon, title, subtitle, selected, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.pay, selected && styles.paySelected]}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${subtitle}`}
    >
      <View style={[styles.payIcon, selected && { backgroundColor: colors.primary }]}>
        <Ionicons name={icon} size={20} color={selected ? colors.onPrimary : colors.muted} />
      </View>
      <View style={{ flex: 1, marginLeft: spacing.md }}>
        <Text style={styles.payTitle}>{title}</Text>
        <Text style={styles.paySub}>{subtitle}</Text>
      </View>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? colors.primary : colors.border} />
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    block: { marginTop: spacing.lg },
    stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
    stepNumber: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    stepNumberText: { color: colors.onPrimary, fontWeight: '900', fontSize: 14 },
    stepTitle: { flex: 1, fontSize: 19, fontWeight: '800', color: colors.text, marginLeft: spacing.md },
    small: { fontSize: 13, color: colors.muted, marginBottom: 8, fontWeight: '600' },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
    tile: { width: '48%', backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, borderWidth: 1.5, borderColor: 'transparent' },
    tileSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    tileLetter: { fontSize: 22, fontWeight: '900', color: colors.text },
    tileName: { fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 2 },
    tileDesc: { fontSize: 11, color: colors.muted, marginTop: 1 },
    onSelected: { color: colors.onPrimary },
    error: { color: colors.danger, fontSize: 13, marginTop: spacing.sm, fontWeight: '600', lineHeight: 18 },
    pay: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1.5,
      borderColor: 'transparent',
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    paySelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
    payIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
    payTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
    paySub: { fontSize: 12, color: colors.muted, marginTop: 1 },
    summary: {
      marginTop: spacing.lg,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.border,
      padding: spacing.lg,
    },
    summaryTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  });
