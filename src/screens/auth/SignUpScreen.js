import PasswordRequestStatus from '../../components/PasswordRequestStatus';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import KeyboardScroll from '../../components/KeyboardScroll';
import { AppButton, Card, Chip, FormInput } from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import { EMAIL_DOMAIN } from './LoginScreen';
import { spacing } from '../../theme';
import { useCatalog } from '../../context/CatalogContext';
import { useStyles } from '../../context/ThemeContext';

const initial = { fullName: '', email: '', studentId: '', faculty: '', phone: '', password: '', confirm: '' };

// Checks UA email, 8-digit ID, Lebanese phone, faculty, and password rules before signup
function validate(f) {
  const e = {};
  if (f.fullName.trim().split(/\s+/).length < 2) e.fullName = 'Enter your first and last name.';
  const mail = f.email.trim().toLowerCase();
  if (!mail.endsWith(EMAIL_DOMAIN) || mail.length <= EMAIL_DOMAIN.length)
    e.email = `Email must end with ${EMAIL_DOMAIN}.`;
  if (!/^\d{8}$/.test(f.studentId.trim())) e.studentId = 'ID must be exactly 8 digits (e.g. 20231234).';
  if (!f.faculty) e.faculty = 'Select your faculty.';
  if (!/^(\+961)?\d{8}$/.test(f.phone.replace(/\s/g, ''))) e.phone = 'Enter a valid Lebanese number (8 digits, e.g. 71 123 456).';
  if (f.password.length < 8) e.password = 'Password must be at least 8 characters.';
  else if (!/\d/.test(f.password)) e.password = 'Password must contain at least one number.';
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match.';
  return e;
}

// Registration screen: Antonine student/staff details → AuthContext.signup after validate()
export default function SignUpScreen() {
  const styles = useStyles(makeStyles);
  const { faculties } = useCatalog(); // list stored in Supabase (settings table)
  const { signup } = useAuth();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false); // waiting for the server
  // Field updater for FormInputs / faculty chips (one key at a time)
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  // Runs validate, strips confirm, trims fields, then signup(); form errors show inline
  const onSubmit = async () => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) return;
    const { confirm, ...data } = form;
    setSubmitting(true);
    const err = await signup({
      ...data,
      fullName: data.fullName.trim(),
      studentId: data.studentId.trim(),
      phone: data.phone.replace(/\s/g, ''),
    });
    setSubmitting(false);
    if (err) setErrors({ form: err });
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.intro}>Join CampusGo with your Université Antonine details.</Text>
      <PasswordRequestStatus />

      <Card>
        <Text style={styles.group}>About you</Text>
        <FormInput label="Full name" icon="person-outline" placeholder="e.g. Rami Khoury" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} />
        <FormInput
          label="University email"
          icon="mail-outline"
          placeholder={`name${EMAIL_DOMAIN}`}
          value={form.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          keyboardType="email-address"
          error={errors.email}
        />
        <FormInput
          label="Student / Staff ID"
          icon="card-outline"
          placeholder="8 digits"
          value={form.studentId}
          onChangeText={set('studentId')}
          keyboardType="number-pad"
          maxLength={8}
          error={errors.studentId}
        />
        <FormInput
          label="Phone number"
          icon="call-outline"
          placeholder="71 123 456"
          value={form.phone}
          onChangeText={set('phone')}
          keyboardType="phone-pad"
          error={errors.phone}
          style={{ marginBottom: 0 }}
        />
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Faculty</Text>
        {/* flexWrap: the chips wrap onto several lines */}
        <View style={styles.chips}>
          {faculties.map((f) => (
            <Chip key={f} label={f} selected={form.faculty === f} onPress={() => set('faculty')(f)} />
          ))}
        </View>
        {errors.faculty ? <Text style={styles.error}>{errors.faculty}</Text> : null}
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Security</Text>
        <FormInput label="Password" icon="lock-closed-outline" placeholder="At least 8 characters" value={form.password} onChangeText={set('password')} secureTextEntry error={errors.password} />
        <FormInput label="Confirm password" icon="lock-closed-outline" value={form.confirm} onChangeText={set('confirm')} secureTextEntry error={errors.confirm} style={{ marginBottom: 0 }} />
      </Card>

      {errors.form ? <Text style={styles.formError}>{errors.form}</Text> : null}
      <AppButton
        title={submitting ? 'Creating account…' : 'Create account'}
        icon="checkmark"
        onPress={onSubmit}
        loading={submitting}
        style={{ marginTop: spacing.xl }}
      />
    </KeyboardScroll>
  );
}

// Theme-aware styles for the signup cards, faculty chips, and form errors
const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    container: { padding: spacing.lg, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
    intro: { color: colors.muted, fontSize: 15, marginBottom: spacing.lg },
    group: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    block: { marginTop: spacing.lg },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600' },
    formError: {
      color: colors.danger,
      backgroundColor: colors.dangerLight,
      padding: 12,
      borderRadius: 10,
      marginTop: spacing.lg,
      fontWeight: '600',
    },
  });
