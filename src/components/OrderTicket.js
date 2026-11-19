import React, { useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useDialog } from '../context/DialogContext';
import { useStyles, useTheme } from '../context/ThemeContext';
import { AppButton, Badge, statusTone } from './UI';
import OpenFileButton from './OpenFileButton';
import { openLocationPhoto } from '../lib/locationPhotos';
import { formatDate } from '../utils/time';
import { money, placeLabel } from '../utils/helpers';
import { statusShort } from '../utils/orderStatus';
import { radius, shadow, spacing } from '../theme';

/**
 * One order on the board of the admin, a store team or a courier.
 * actions: [{ title, icon, variant, run }] where run() returns an error message or null.
 */
export default function OrderTicket({ order, actions = [], note }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const showDialog = useDialog();
  const { getStore } = useCatalog();
  const [busy, setBusy] = useState(false);
  const store = getStore(order.storeId);
  const tint = store?.color || colors.secondary;

  const onAction = async (a) => {
    setBusy(true);
    const err = await a.run();
    setBusy(false);
    if (err) showDialog(a.title, err);
  };

  return (
    <View style={styles.card}>
      <View style={[styles.strip, { backgroundColor: tint }]} />
      <View style={styles.body}>
        <View style={styles.top}>
          <View style={[styles.logo, { backgroundColor: tint }]}>
            <Ionicons name={store?.icon || 'storefront'} size={18} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.store}>{order.storeName}</Text>
            <Text style={styles.muted}>
              #{order.id} · {formatDate(order.createdAt)}
            </Text>
          </View>
          <Badge label={statusShort(order.status)} tone={statusTone(order.status)} />
        </View>

        <View style={styles.items}>
          {order.items.map((i) => (
            <View key={i.key}>
              <Text style={styles.item}>
                <Text style={styles.qty}>{i.qty}× </Text>
                {i.name}
                {i.details ? <Text style={styles.muted}> · {i.details}</Text> : null}
              </Text>
              {/* real upload (optional): open the student's file to print it */}
              {i.filePath ? <OpenFileButton path={i.filePath} label="Open file to print" /> : null}
            </View>
          ))}
        </View>

        <Line icon="location" text={placeLabel(order.building, order.room)} bold />
        {/* "Other location": where the student is, and the photo of the place */}
        {order.locationNote ? <Text style={styles.locationNote}>“{order.locationNote}”</Text> : null}
        <OpenFileButton path={order.locationPhoto} label="View photo of the place" icon="image-outline" opener={openLocationPhoto} />
        <Line icon="time" text={`Delivery ${order.slot}`} />
        <Line icon="person" text={order.customerName || 'Customer'} phone={order.customerPhone} />
        <Line icon="card" text={`${money(order.total)} · ${order.payment === 'wallet' ? 'Paid with wallet' : order.payment === 'whish' ? 'Paid with Whish' : 'Cash on delivery'}`} />
        {order.status !== 'Cancelled' ? (
          <Line
            icon="bicycle"
            text={order.courier ? `Courier: ${order.courier}` : 'No courier yet'}
            phone={order.courierPhone}
            muted={!order.courier}
          />
        ) : null}

        {note ? <Text style={styles.note}>{note}</Text> : null}

        {actions.length ? (
          <View style={styles.actions}>
            {actions.map((a) => (
              <AppButton
                key={a.title}
                title={a.title}
                icon={a.icon}
                variant={a.variant || 'primary'}
                disabled={busy}
                onPress={() => onAction(a)}
                style={styles.actionBtn}
              />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Icon + text line; a phone number can be tapped to call
function Line({ icon, text, phone, bold, muted }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={15} color={colors.muted} style={{ marginRight: 8 }} />
      <Text style={[styles.lineText, bold && { fontWeight: '800' }, muted && { color: colors.muted }]} numberOfLines={1}>
        {text}
      </Text>
      {phone ? (
        <TouchableOpacity onPress={() => Linking.openURL(`tel:${phone}`)} hitSlop={8} style={styles.call}>
          <Ionicons name="call" size={13} color={colors.onPrimary} />
          <Text style={styles.callText}>{phone}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    card: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: spacing.lg, overflow: 'hidden', ...shadow(colors) },
    strip: { width: 6 },
    body: { flex: 1, padding: spacing.lg },
    top: { flexDirection: 'row', alignItems: 'center' },
    logo: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    store: { fontSize: 16, fontWeight: '800', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    items: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, marginVertical: spacing.md, gap: 4 },
    item: { fontSize: 14, color: colors.text, fontWeight: '600' },
    qty: { fontWeight: '900' },
    line: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
    lineText: { flex: 1, fontSize: 13, color: colors.text, fontWeight: '600' },
    call: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
    callText: { color: colors.onPrimary, fontSize: 12, fontWeight: '800' },
    locationNote: { fontSize: 13, color: colors.text, fontStyle: 'italic', marginTop: 4, marginLeft: 23 },
    note: { fontSize: 13, color: colors.muted, fontWeight: '700', marginTop: spacing.md },
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    actionBtn: { flex: 1, paddingVertical: 12, paddingHorizontal: spacing.md },
  });
