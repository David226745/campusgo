import React, { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { AppButton, Chip, EmptyState, SectionTitle } from '../components/UI';
import { formatDate } from '../utils/time';
import { money } from '../utils/helpers';
import { useDialog } from '../context/DialogContext';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

const AMOUNTS = [5, 10, 20, 50];

// Campus wallet balance, top-up (card/Whish), and tx list — Profile → Wallet.
export default function WalletScreen({ navigation }) {
  const showDialog = useDialog();
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { wallet, topUp, whish, topUpFromWhish, reloadWallet, reloadWhish } = useApp();
  const { user } = useAuth();
  const [amount, setAmount] = useState(10);
  const [source, setSource] = useState(whish ? 'whish' : 'card'); // where the money comes from
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const fromWhish = source === 'whish' && !!whish;

  // Pull-to-refresh: wallet + Whish balances from AppContext.
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reloadWallet().catch(() => {}), reloadWhish().catch(() => {})]);
    setRefreshing(false);
  };

  const spent = wallet.transactions.filter((t) => t.type === 'debit').reduce((s, t) => s + t.amount, 0);

  const run = async (request) => {
    setBusy(true);
    const err = await request();
    setBusy(false);
    if (err) showDialog('Top up', err);
  };

  const onTopUp = () => {
    if (fromWhish && whish.balance < amount) {
      showDialog('Not enough on Whish', `Your Whish balance is ${money(whish.balance)}. Choose a smaller amount or add money to Whish.`);
      return;
    }
    showDialog(
      'Top up wallet',
      fromWhish
        ? `Move ${money(amount)} from your Whish account to your Campus Wallet?`
        : `Add ${money(amount)} to your Campus Wallet? (simulated card payment)`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Top up', onPress: () => run(() => (fromWhish ? topUpFromWhish(amount) : topUp(amount))) },
      ]
    );
  };

  const header = (
    <View>
      {/* Wallet card, styled like a bank card */}
      <View style={styles.cardFace}>
        <View style={styles.cardTop}>
          <Text style={styles.cardBrand}>CampusGo</Text>
          <Ionicons name="wifi" size={20} color={colors.onSecondaryMuted} style={{ transform: [{ rotate: '90deg' }] }} />
        </View>
        <Text style={styles.balanceLabel}>Current balance</Text>
        <Text style={styles.balance}>{money(wallet.balance)}</Text>
        <View style={styles.cardBottom}>
          <Text style={styles.cardHolder}>{user.fullName.toUpperCase()}</Text>
          <Text style={styles.cardHolder}>ID {user.studentId}</Text>
        </View>
      </View>
      <Text style={styles.spent}>
        Total spent: <Text style={styles.spentValue}>{money(spent)}</Text>
      </Text>

      <SectionTitle>Top up</SectionTitle>
      {/* Where the money comes from */}
      <View style={styles.sources}>
        <Chip label="Card" icon="card" sublabel="Simulated" selected={!fromWhish} onPress={() => setSource('card')} />
        <Chip
          label="Whish Money"
          icon="phone-portrait"
          sublabel={whish ? `Balance ${money(whish.balance)}` : 'Tap to link'}
          selected={fromWhish}
          onPress={() => (whish ? setSource('whish') : navigation.navigate('Whish'))}
        />
      </View>
      {/* Four amounts sharing one row */}
      <View style={styles.amounts}>
        {AMOUNTS.map((a) => {
          const selected = amount === a;
          return (
            <TouchableOpacity
              key={a}
              style={[styles.amount, selected && styles.amountSelected]}
              activeOpacity={0.75}
              onPress={() => setAmount(a)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${a} dollars`}
            >
              <Text style={[styles.amountText, selected && { color: colors.onPrimary }]}>${a}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <AppButton
        title={fromWhish ? `Top up ${money(amount)} from Whish` : `Top up ${money(amount)}`}
        icon="add-circle-outline"
        onPress={onTopUp}
        loading={busy}
        style={{ marginTop: spacing.md }}
      />

      <SectionTitle>Transactions</SectionTitle>
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={wallet.transactions}
      keyExtractor={(t) => t.id}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListEmptyComponent={<EmptyState icon="swap-vertical-outline" title="No transactions yet" message="Top-ups, payments and refunds will appear here." />}
      renderItem={({ item }) => {
        const credit = item.type === 'credit';
        return (
          <View style={styles.tx}>
            <View style={[styles.txIcon, { backgroundColor: credit ? colors.successLight : colors.dangerLight }]}>
              <Ionicons name={credit ? 'arrow-down' : 'arrow-up'} size={18} color={credit ? colors.success : colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.txLabel} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={styles.muted}>{formatDate(item.date)}</Text>
            </View>
            <Text style={[styles.txAmount, { color: credit ? colors.success : colors.danger }]}>
              {credit ? '+' : '−'}
              {money(item.amount)}
            </Text>
          </View>
        );
      }}
    />
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    sources: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    screen: { backgroundColor: colors.bg },
    cardFace: { backgroundColor: colors.secondary, borderRadius: radius.lg, padding: spacing.xl, ...shadow(colors) },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardBrand: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: -0.3 },
    balanceLabel: { color: colors.onSecondaryMuted, fontSize: 13, fontWeight: '700', marginTop: spacing.xl },
    balance: { color: '#FFFFFF', fontSize: 44, fontWeight: '900', letterSpacing: -1.5 },
    cardBottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl },
    cardHolder: { color: colors.onSecondaryMuted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
    spent: { textAlign: 'center', color: colors.muted, fontSize: 13, marginTop: spacing.md },
    spentValue: { color: colors.text, fontWeight: '800' },
    amounts: { flexDirection: 'row', gap: spacing.sm },
    amount: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 16,
      borderRadius: radius.md,
      backgroundColor: colors.card,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    amountSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    amountText: { fontSize: 18, fontWeight: '900', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    tx: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
      ...shadow(colors),
    },
    txIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    txLabel: { fontSize: 14, fontWeight: '800', color: colors.text },
    txAmount: { fontSize: 16, fontWeight: '900', marginLeft: spacing.sm },
  });
