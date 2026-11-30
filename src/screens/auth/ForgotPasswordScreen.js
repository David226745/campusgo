import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import KeyboardScroll from '../../components/KeyboardScroll';
import { AppButton, Card, FormInput } from '../../components/UI';
import { errorMessage, supabase } from '../../lib/supabase';
import { useDialog } from '../../context/DialogContext';
import { useStyles } from '../../context/ThemeContext';
import { spacing } from '../../theme';
import { EMAIL_DOMAIN } from './LoginScreen';
import { rememberPasswordRequest } from '../../components/PasswordRequestStatus';

// Reset password via email + ID + phone (students apply now; staff/courier wait for admin)
export default function ForgotPasswordScreen({ navigation }) {
  const styles = useStyles(makeStyles);
  const showDialog = useDialog();
  const [form, setForm] = useState({ email: '', studentId: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  // Field updater for each FormInput on this reset form
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  // Calls forgot_password RPC: 'done' → sign in, else rememberPasswordRequest for Login status
  const onSubmit = async () => {
    const e = {};
    const email = form.email.trim().toLowerCase();
    if (!email.endsWith(EMAIL_DOMAIN) || email.length <= EMAIL_DOMAIN.length) e.email = `Use your university email (ending with ${EMAIL_DOMAIN}).`;
    if (!form.studentId.trim()) e.studentId = 'Enter your student or staff ID.';
    if (!/^(\+961)?\d{8}$/.test(form.phone.replace(/\s/g, ''))) e.phone = 'Enter the phone number of your account (8 digits).';
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters.';
    else if (!/\d/.test(form.password)) e.password = 'Password must contain at least one number.';
    if (form.confirm !== form.password) e.confirm = 'The passwords do not match.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSending(true);
    const { data, error } = await supabase.rpc('forgot_password', {
      p_email: email,
      p_student_id: form.studentId.trim(),
      p_phone: form.phone.replace(/\s/g, ''),
      p_new_password: form.password,
    });
    setSending(false);
    if (error) {
      setErrors({ form: errorMessage(error) });
      return;
    }
    if (data === 'done') {
      showDialog('Password changed', 'You can now sign in with your new password.', [{ text: 'Sign in', onPress: () => navigation.goBack() }], 'checkmark-circle-outline');
    } else {
      // "pending:<id>": remembered so the Login / Sign-up pages show the admin's answer
      await rememberPasswordRequest({ id: Number(String(data).split(':')[1]), email });
      showDialog(
        'Request sent to the admin',
        'Store team and courier passwords must be approved by the admin. Your new password will work once the admin approves the request. The answer will appear on the sign-in page.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
        'time-outline'
      );
    }
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.intro}>
        Enter the details of your account and choose a new password. Students can change it right away; store teams and couriers need
        the admin&apos;s approval.
      </Text>
      <Card>
        <FormInput label="University email" icon="mail-outline" placeholder={`name${EMAIL_DOMAIN}`} value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" error={errors.email} />
        <FormInput label="Student / Staff ID" icon="card-outline" value={form.studentId} onChangeText={set('studentId')} keyboardType="number-pad" error={errors.studentId} />
        <FormInput label="Phone number" icon="call-outline" placeholder="e.g. 71 123 456" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={errors.phone} />
        <View style={styles.divider} />
        <FormInput label="New password" icon="lock-closed-outline" value={form.password} onChangeText={set('password')} secureTextEntry error={errors.password} />
        <FormInput label="Confirm new password" icon="lock-closed-outline" value={form.confirm} onChangeText={set('confirm')} secureTextEntry error={errors.confirm} />
        {errors.form ? (
          <Text style={styles.formError} accessibilityRole="alert">
            {errors.form}
          </Text>
        ) : null}
        <AppButton title={sending ? 'Sending…' : 'Reset password'} icon="key-outline" onPress={onSubmit} loading={sending} />
      </Card>
    </KeyboardScroll>
  );
}

// Theme-aware styles for the forgot-password form card and errors
const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    container: { padding: spacing.lg, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
    intro: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm, marginBottom: spacing.md },
    formError: { color: colors.danger, backgroundColor: colors.dangerLight, padding: 12, borderRadius: 10, marginBottom: spacing.md, fontWeight: '600' },
  });
