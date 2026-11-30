import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Linking, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { AppButton, Card, Photo, Row } from '../components/UI';
import OpenFileButton from '../components/OpenFileButton';
import { openLocationPhoto } from '../lib/locationPhotos';
import { formatDate, formatTime } from '../utils/time';
import { money, PAYMENT_LABELS, placeLabel } from '../utils/helpers';
import { ORDER_STEPS, statusLabel, stepHint } from '../utils/orderStatus';
import { useDialog } from '../context/DialogContext';
import { useKeyboardHeight } from '../components/KeyboardScroll';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const STEP_ICONS = ['receipt', 'restaurant', 'bag-check', 'person', 'bicycle', 'checkmark-done'];

// Live order status, timeline, cancel, and rating — opened from OrdersScreen.
export default function OrderTrackingScreen({ route }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  // Status changes (store, then courier) arrive live through AppContext
  const { orders, cancelOrder, updateOrder, reloadOrders } = useApp();
  const order = orders.find((o) => o.id === route.params.orderId);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const keyboardHeight = useKeyboardHeight(); // room to scroll the comment box above the keyboard

  // Pull-to-refresh: latest status from AppContext (also updated live).
  const onRefresh = async () => {
    setRefreshing(true);
    await reloadOrders().catch(() => {});
    setRefreshing(false);
  };

  if (!order) return null;

  const currentIdx = ORDER_STEPS.indexOf(order.status);
  const cancelled = order.status === 'Cancelled';
  const delivered = order.status === 'Delivered';
  const inProgress = !cancelled && !delivered;

  const onCancel = () =>
    showDialog(
      'Cancel order?',
      order.payment === 'wallet'
        ? `${money(order.total)} will be refunded to your wallet.`
        : order.payment === 'whish'
          ? `${money(order.total)} will be refunded to your Whish account.`
          : 'This cannot be undone.',
      [
        { text: 'Keep order', style: 'cancel' },
        {
          text: 'Cancel order',
          style: 'destructive',
          onPress: async () => {
            // refused by the server if the order has moved past "Received" meanwhile
            const err = await cancelOrder(order.id);
            if (err) showDialog('Cannot cancel', err);
          },
        },
      ]
    );

  const submitRating = async () => {
    if (!stars) {
      showDialog('Rating', 'Please choose between 1 and 5 stars.');
      return;
    }
    const err = await updateOrder(order.id, { rating: stars, comment: comment.trim() });
    if (err) showDialog('Rating', err);
  };

  const header = (
    <View>
      {/* Big status card */}
      <View style={[styles.statusCard, cancelled && { backgroundColor: colors.dangerSurface }]}>
        <View style={styles.statusTop}>
          <Text style={styles.orderId}>Order #{order.id}</Text>
          {inProgress ? <ActivityIndicator color="#FFFFFF" /> : null}
        </View>
        <Text style={styles.statusText}>{delivered ? 'Delivered 🎉' : statusLabel(order.status)}</Text>
        <Text style={styles.statusSub}>
          {order.storeName} · {formatDate(order.createdAt)}
        </Text>

        {/* Progress bar made of 4 segments that share the row equally (flex: 1) */}
        {!cancelled ? (
          <View style={styles.segments}>
            {ORDER_STEPS.map((s, i) => (
              <View key={s} style={[styles.segment, i <= currentIdx && { backgroundColor: colors.accent }]} />
            ))}
          </View>
        ) : null}
      </View>

      {/* Info tiles: 2 per row */}
      <View style={styles.infoGrid}>
        <InfoTile
          icon="bicycle"
          label="Courier"
          value={order.courier || (cancelled ? '—' : 'Not assigned yet')}
          onPress={order.courierPhone && inProgress ? () => Linking.openURL(`tel:${order.courierPhone}`) : null}
        />
        <InfoTile icon="time" label="Estimated delivery" value={order.slot} />
        <InfoTile icon="location" label="Deliver to" value={placeLabel(order.building, order.room)} />
        <InfoTile icon="card" label="Payment" value={PAYMENT_LABELS[order.payment] || order.payment} />
      </View>

      {/* "Other location": the description and photo sent with the order */}
      {order.locationNote || order.locationPhoto ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={styles.cardTitle}>Where you are</Text>
          {order.locationNote ? <Text style={styles.comment}>“{order.locationNote}”</Text> : null}
          <OpenFileButton path={order.locationPhoto} label="View my photo" icon="image-outline" opener={openLocationPhoto} />
        </Card>
      ) : null}

      {cancelled ? (
        <View style={styles.cancelledBox}>
          <Ionicons name="close-circle" size={22} color={colors.danger} />
          <Text style={styles.cancelledText}>
            This order was cancelled
            {order.payment === 'wallet' ? ' and refunded to your wallet' : order.payment === 'whish' ? ' and refunded to your Whish account' : ''}.
          </Text>
        </View>
      ) : (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={styles.cardTitle}>Timeline</Text>
          {ORDER_STEPS.map((step, i) => {
            const done = i <= currentIdx;
            const isCurrent = i === currentIdx && !delivered;
            const isLast = i === ORDER_STEPS.length - 1;
            const label = isLast
              ? `Delivered to ${placeLabel(order.building, order.room)}`
              : step === 'Assigned' && order.courier
                ? `Courier assigned: ${order.courier}`
                : statusLabel(step);
            return (
              <View key={step} style={styles.step}>
                <View style={styles.stepLeft}>
                  <View style={[styles.dot, done && styles.dotDone, isCurrent && styles.dotCurrent]}>
                    <Ionicons name={STEP_ICONS[i]} size={16} color={isCurrent ? colors.onPrimary : done ? colors.onSuccess : colors.muted} />
                  </View>
                  {!isLast ? <View style={[styles.line, i < currentIdx && styles.lineDone]} /> : null}
                </View>
                <View style={{ flex: 1, paddingBottom: isLast ? 0 : spacing.lg }}>
                  <View style={styles.stepHead}>
                    <Text style={[styles.stepLabel, !done && { color: colors.muted }]}>{label}</Text>
                    {order.statusTimes?.[step] ? <Text style={styles.stepTime}>{formatTime(order.statusTimes[step])}</Text> : null}
                  </View>
                  <Text style={[styles.stepHint, isCurrent && { color: colors.text, fontWeight: '700' }]}>
                    {stepHint(step, order)}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <Text style={styles.sectionTitle}>Items</Text>
    </View>
  );

  const footer = (
    <View>
      <Card style={{ marginTop: spacing.sm }}>
        <Row label="Subtotal" value={money(order.subtotal)} />
        <Row label="Delivery fee" value={order.fee === 0 ? 'Free' : money(order.fee)} />
        <Row label="Total" value={money(order.total)} bold />
      </Card>

      {order.status === 'Received' ? (
        <>
          <AppButton title="Cancel order" variant="danger" icon="close-circle-outline" onPress={onCancel} style={{ marginTop: spacing.lg }} />
          <Text style={styles.cancelHint}>You can cancel until the store confirms your order.</Text>
        </>
      ) : null}

      {delivered ? (
        <Card style={{ marginTop: spacing.lg }}>
          <Text style={styles.cardTitle}>{order.rating ? 'Your rating' : 'How was your order?'}</Text>
          {order.rating ? (
            <>
              <Stars value={order.rating} />
              {order.comment ? <Text style={styles.comment}>“{order.comment}”</Text> : null}
            </>
          ) : (
            <>
              <Stars value={stars} onChange={setStars} />
              <TextInput
                style={styles.input}
                placeholder="Leave a comment (optional)"
                placeholderTextColor={colors.muted}
                value={comment}
                onChangeText={setComment}
                multiline
              />
              <AppButton title="Submit rating" icon="star" onPress={submitRating} style={{ marginTop: spacing.md }} />
            </>
          )}
        </Card>
      ) : null}
      <View style={{ height: keyboardHeight }} />
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
      data={order.items}
      keyExtractor={(i) => i.key}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      renderItem={({ item }) => (
        <View style={styles.item}>
          <Photo uri={item.image} emoji={item.emoji} emojiSize={22} style={styles.itemImage} />
          <View style={{ flex: 1 }}>
            <Text style={styles.itemName}>
              {item.qty} × {item.name}
            </Text>
            {item.details ? <Text style={styles.muted}>{item.details}</Text> : null}
            <OpenFileButton path={item.filePath} label="View my file" />
          </View>
          <Text style={styles.itemPrice}>{money(item.unitPrice * item.qty)}</Text>
        </View>
      )}
    />
  );
}

// Courier / ETA / place / payment tile (tappable to call) — OrderTrackingScreen header.
function InfoTile({ icon, label, value, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <TouchableOpacity style={styles.infoTile} onPress={onPress} disabled={!onPress} activeOpacity={0.7}>
      <View style={styles.infoTop}>
        <Ionicons name={icon} size={18} color={colors.text} />
        {onPress ? <Ionicons name="call" size={16} color={colors.success} /> : null}
      </View>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </TouchableOpacity>
  );
}

// 1–5 star picker for post-delivery rating — OrderTrackingScreen rating card.
function Stars({ value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: spacing.md, gap: 8 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => onChange?.(n)} disabled={!onChange} activeOpacity={0.6}>
          <Ionicons name={n <= value ? 'star' : 'star-outline'} size={36} color={colors.text} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    statusCard: { backgroundColor: colors.secondary, borderRadius: radius.lg, padding: spacing.xl },
    statusTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    orderId: { color: colors.onSecondaryMuted, fontSize: 13, fontWeight: '700' },
    statusText: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', letterSpacing: -0.8, marginTop: 4 },
    statusSub: { color: colors.onSecondaryMuted, fontSize: 13, marginTop: 2 },
    segments: { flexDirection: 'row', gap: 6, marginTop: spacing.lg },
    segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
    infoGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md, marginTop: spacing.md },
    infoTile: { width: '48%', backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.md, ...shadow(colors) },
    infoTop: { flexDirection: 'row', justifyContent: 'space-between' },
    cancelHint: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },
    infoLabel: { fontSize: 11, color: colors.muted, fontWeight: '700', textTransform: 'uppercase', marginTop: 6 },
    infoValue: { fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 2 },
    cardTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    step: { flexDirection: 'row' },
    stepLeft: { alignItems: 'center', marginRight: spacing.md },
    dot: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
    dotDone: { backgroundColor: colors.success },
    dotCurrent: { backgroundColor: colors.primary },
    line: { width: 3, flex: 1, borderRadius: 2, backgroundColor: colors.surfaceMuted, marginVertical: 2 },
    lineDone: { backgroundColor: colors.success },
    stepHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
    stepLabel: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.text, marginRight: spacing.sm },
    stepTime: { fontSize: 12, color: colors.muted, fontWeight: '700' },
    stepHint: { fontSize: 12, color: colors.muted, marginTop: 2 },
    cancelledBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.dangerLight,
      padding: spacing.lg,
      borderRadius: radius.md,
      marginTop: spacing.md,
    },
    cancelledText: { color: colors.danger, marginLeft: 8, flex: 1, fontWeight: '600' },
    sectionTitle: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      padding: spacing.md,
      borderRadius: radius.md,
      marginBottom: spacing.sm,
      ...shadow(colors),
    },
    itemImage: { width: 48, height: 48, borderRadius: radius.sm, marginRight: spacing.md },
    itemName: { fontSize: 14, fontWeight: '800', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    itemPrice: { fontSize: 15, fontWeight: '800', color: colors.text, marginLeft: spacing.sm },
    input: {
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.md,
      padding: spacing.md,
      minHeight: 76,
      textAlignVertical: 'top',
      color: colors.text,
      fontSize: 15,
    },
    comment: { fontSize: 14, color: colors.text, fontStyle: 'italic', textAlign: 'center' },
  });
