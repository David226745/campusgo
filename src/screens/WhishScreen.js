import React, { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { AppButton, Card, EmptyState, FormInput, SectionTitle } from '../components/UI';
import KeyboardScroll from '../components/KeyboardScroll';
import { formatDate } from '../utils/time';
import { money } from '../utils/helpers';
import { radius, shadow, spacing } from '../theme';
import { useStyles, useTheme } from '../context/ThemeContext';

// Color of the Whish Money card (a dummy account: no real money, no real Whish connection)
export const WHISH_RED = '#D7193F';

// Masks phone to last 4 digits on the Whish card — LinkedAccount.
const maskPhone = (phone) => `•••• ${phone.slice(-4)}`;

// Routes to link form or linked account — Profile / Wallet → Whish.
export default function WhishScreen({ navigation }) {
  const { whish } = useApp();
  return whish ? <LinkedAccount whish={whish} navigation={navigation} /> : <LinkForm />;
}

// Phone + name + simulated SMS code to link demo Whish — WhishScreen when unlinked.
function LinkForm() {
  const styles = useStyles(makeStyles);
  const showDialog = useDialog();
  const { user } = useAuth();
  const { linkWhish } = useApp();
  const [phone, setPhone] = useState(user?.phone || '');
  const [holder, setHolder] = useState(user?.fullName || '');
  const [sentCode, setSentCode] = useState(null); // the simulated SMS code
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState({});
  const [linking, setLinking] = useState(false);

  // Simulates SMS verification code — LinkedAccount via linkWhish after check.
  const sendCode = () => {
    const e = {};
    if (!/^(\+961)?\d{8}$/.test(phone.replace(/\s/g, ''))) e.phone = 'Enter a valid Lebanese phone number (8 digits).';
    if (holder.trim().length < 2) e.holder = 'Enter the name on the Whish account.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const newCode = String(Math.floor(1000 + Math.random() * 9000));
    setSentCode(newCode);
    setCode('');
    showDialog('Whish (simulated SMS)', `Your Whish verification code is ${newCode}.`, [{ text: 'OK' }], 'chatbubble-ellipses-outline');
  };

  // Confirms code then calls AppContext.linkWhish — Wallet / Checkout payments.
  const onLink = async () => {
    if (code.trim() !== sentCode) {
      setErrors({ code: 'Wrong code. Check the code you received.' });
      return;
    }
    setLinking(true);
    const err = await linkWhish(phone.replace(/\s/g, ''), holder.trim());
    setLinking(false);
    if (err) setErrors({ form: err });
    else showDialog('Whish linked', 'Your demo Whish account is ready with $100.', [{ text: 'OK' }], 'checkmark-circle-outline');
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <View style={styles.intro}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>whish</Text>
        </View>
        <Text style={styles.introTitle}>Link your Whish Money account</Text>
        <Text style={styles.introText}>
          Pay your orders and top up your CampusGo wallet with Whish. This is a demo account: no real money is used, and it starts
          with $100.
        </Text>
      </View>

      <Card style={{ marginTop: spacing.lg }}>
        <FormInput
          label="Whish phone number"
          icon="call-outline"
          placeholder="e.g. 71 123 456"
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            setSentCode(null);
          }}
          keyboardType="phone-pad"
          error={errors.phone}
        />
        <FormInput label="Name on the account" icon="person-outline" value={holder} onChangeText={setHolder} error={errors.holder} />
        {sentCode ? (
          <FormInput
            label="Verification code"
            icon="keypad-outline"
            placeholder="4 digits"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={4}
            error={errors.code}
          />
        ) : null}
        {errors.form ? <Text style={styles.error}>{errors.form}</Text> : null}
        {sentCode ? (
          <>
            <AppButton title="Link account" icon="link" onPress={onLink} loading={linking} style={{ backgroundColor: WHISH_RED, borderColor: WHISH_RED }} />
            <AppButton title="Send a new code" variant="outline" onPress={sendCode} style={{ marginTop: spacing.sm }} />
          </>
        ) : (
          <AppButton title="Send code" icon="chatbubble-ellipses-outline" onPress={sendCode} style={{ backgroundColor: WHISH_RED, borderColor: WHISH_RED }} />
        )}
      </Card>
    </KeyboardScroll>
  );
}

// Linked Whish balance, demo funds, wallet shortcut, unlink — WhishScreen when linked.
function LinkedAccount({ whish, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const showDialog = useDialog();
  const { addWhishDemoFunds, unlinkWhish, reloadWhish } = useApp();
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Pull-to-refresh: Whish balance + transactions from AppContext.
  const onRefresh = async () => {
    setRefreshing(true);
    await reloadWhish().catch(() => {});
    setRefreshing(false);
  };

  // Adds demo Whish balance via AppContext.addWhishDemoFunds — Checkout payments.
  const onAddFunds = async () => {
    setAdding(true);
    const err = await addWhishDemoFunds();
    setAdding(false);
    if (err) showDialog('Whish', err);
  };

  // Confirms then AppContext.unlinkWhish — returns to LinkForm.
  const onUnlink = () =>
    showDialog('Unlink Whish?', 'Your demo Whish account and its history will be removed. Your CampusGo wallet is not changed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unlink',
        style: 'destructive',
        onPress: async () => {
          const err = await unlinkWhish();
          if (err) showDialog('Whish', err);
        },
      },
    ]);

  const header = (
    <View>
      <View style={styles.cardFace}>
        <View style={styles.cardTop}>
          <Text style={styles.cardBrand}>whish money</Text>
          <Text style={styles.demoTag}>DEMO</Text>
        </View>
        <Text style={styles.balanceLabel}>Balance</Text>
        <Text style={styles.balance}>{money(whish.balance)}</Text>
        <View style={styles.cardBottom}>
          <Text style={styles.cardHolder}>{whish.holderName.toUpperCase()}</Text>
          <Text style={styles.cardHolder}>{maskPhone(whish.phone)}</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton title="Add $50" icon="add-circle-outline" variant="outline" onPress={onAddFunds} loading={adding} style={{ flex: 1 }} />
        <AppButton title="Top up wallet" icon="wallet-outline" onPress={() => navigation.navigate('Wallet')} style={{ flex: 1 }} />
      </View>
      <Text style={styles.hint}>
        &quot;Add $50&quot; adds demo money to Whish. Use Whish to pay at checkout, or to top up your CampusGo wallet.
      </Text>

      <SectionTitle>Whish transactions</SectionTitle>
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 32 }}
      data={whish.transactions}
      keyExtractor={(t) => String(t.id)}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      ListEmptyComponent={<EmptyState icon="swap-vertical-outline" title="No transactions yet" />}
      ListFooterComponent={
        <AppButton title="Unlink Whish account" variant="danger" icon="unlink-outline" onPress={onUnlink} style={{ marginTop: spacing.xl }} />
      }
      renderItem={({ item }) => {
        const credit = item.type === 'credit';
        return (
          <View style={styles.tx}>
            <View style={[styles.txIcon, { backgroundColor: credit ? colors.successLight : colors.dangerLight }]}>
              <Ionicons name={credit ? 'arrow-down' : 'arrow-up'} size={18} color={credit ? colors.success : colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.txLabel}>{item.label}</Text>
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
    screen: { flex: 1, backgroundColor: colors.bg },
    intro: { alignItems: 'center', paddingTop: spacing.md },
    logo: { width: 84, height: 84, borderRadius: 24, backgroundColor: WHISH_RED, alignItems: 'center', justifyContent: 'center', ...shadow(colors) },
    logoText: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
    introTitle: { fontSize: 20, fontWeight: '900', color: colors.text, marginTop: spacing.lg, textAlign: 'center' },
    introText: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600', marginBottom: spacing.md },
    cardFace: { backgroundColor: WHISH_RED, borderRadius: radius.lg, padding: spacing.xl, ...shadow(colors) },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardBrand: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
    demoTag: { color: WHISH_RED, backgroundColor: '#FFFFFF', fontSize: 11, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
    balanceLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '700', marginTop: spacing.xl },
    balance: { color: '#FFFFFF', fontSize: 42, fontWeight: '900', letterSpacing: -1.5 },
    cardBottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg },
    cardHolder: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
    hint: { color: colors.muted, fontSize: 12, marginTop: spacing.sm, lineHeight: 18 },
    tx: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, ...shadow(colors) },
    txIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
    txLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
    muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
    txAmount: { fontSize: 15, fontWeight: '900' },
  });
