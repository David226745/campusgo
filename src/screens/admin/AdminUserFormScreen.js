import React, { useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import KeyboardScroll from '../../components/KeyboardScroll';
import { ACCOUNT_TYPES, roleOf, useAuth } from '../../context/AuthContext';
import { useStyles } from '../../context/ThemeContext';
import { AppButton, Card, Chip, FormInput } from '../../components/UI';
import { EMAIL_DOMAIN } from '../auth/LoginScreen';
import { useCatalog } from '../../context/CatalogContext';
import { spacing } from '../../theme';

const TYPE_INFO = {
  student: { label: 'Student', icon: 'school' },
  staff: { label: 'Staff', icon: 'briefcase' },
  store: { label: 'Store team', icon: 'storefront' },
  courier: { label: 'Courier', icon: 'bicycle' },
  admin: { label: 'Admin', icon: 'shield-checkmark' },
};

// Add/edit an account (from AdminStaff; params: email or role); addUser/updateUserByEmail then goBack.
export default function AdminUserFormScreen({ route, navigation }) {
  const styles = useStyles(makeStyles);
  const { faculties, teams } = useCatalog(); // stored in Supabase (settings and stores tables)
  const { user, users, addUser, updateUserByEmail } = useAuth();
  const existing = route.params?.email ? users.find((u) => u.email === route.params.email) : null;
  const isMe = existing?.email === user.email;

  const [form, setForm] = useState({
    fullName: existing?.fullName || '',
    email: existing?.email || '',
    studentId: existing?.studentId || '',
    faculty: existing?.faculty || (route.params?.role ? 'Staff' : ''),
    phone: existing?.phone || '',
    role: existing ? roleOf(existing) : route.params?.role || 'student',
    team: existing?.duty?.team || teams[0]?.id || '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const isTeamRole = form.role === 'store' || form.role === 'courier';

  // Store teams and couriers are university staff
  const chooseRole = (role) =>
    setForm((f) => ({ ...f, role, faculty: (role === 'store' || role === 'courier') && faculties.includes('Staff') ? 'Staff' : f.faculty }));

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'Edit account' : 'New account' });
  }, [navigation, existing]);

  const onSave = async () => {
    const e = {};
    if (form.fullName.trim().split(/\s+/).length < 2) e.fullName = 'Enter first and last name.';
    if (!existing) {
      const mail = form.email.trim().toLowerCase();
      if (!mail.endsWith(EMAIL_DOMAIN) || mail.length <= EMAIL_DOMAIN.length) e.email = `Email must end with ${EMAIL_DOMAIN}.`;
      if (!/^\d{8}$/.test(form.studentId.trim())) e.studentId = 'ID must be exactly 8 digits.';
    }
    if (!form.faculty) e.faculty = 'Select a faculty (or Staff).';
    if (form.role === 'store' && !form.team) e.team = 'Select the store team.';
    if (!/^(\+961)?\d{8}$/.test(form.phone.replace(/\s/g, ''))) e.phone = 'Enter a valid Lebanese number (8 digits).';
    // Password is required for a new account, optional when editing
    if (!existing || form.password) {
      if (form.password.length < 8) e.password = 'Password must be at least 8 characters.';
      else if (!/\d/.test(form.password)) e.password = 'Password must contain at least one number.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    const data = {
      fullName: form.fullName.trim(),
      faculty: form.faculty,
      phone: form.phone.replace(/\s/g, ''),
      role: form.role,
      team: form.team,
      ...(form.password ? { password: form.password } : {}),
    };
    const err = existing
      ? await updateUserByEmail(existing.email, data)
      : await addUser({ ...data, email: form.email, studentId: form.studentId.trim() });
    if (err) return setErrors({ form: err });
    navigation.goBack();
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <Card>
        <Text style={styles.group}>Identity</Text>
        <FormInput label="Full name" icon="person-outline" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} />
        <FormInput
          label="University email"
          icon="mail-outline"
          placeholder={`name${EMAIL_DOMAIN}`}
          value={form.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!existing}
          error={errors.email}
          style={existing && { opacity: 0.55 }}
        />
        <FormInput
          label="Student / Staff ID"
          icon="card-outline"
          placeholder="8 digits"
          value={form.studentId}
          onChangeText={set('studentId')}
          keyboardType="number-pad"
          maxLength={8}
          editable={!existing}
          error={errors.studentId}
          style={existing && { opacity: 0.55 }}
        />
        <FormInput label="Phone number" icon="call-outline" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={errors.phone} style={{ marginBottom: 0 }} />
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Role</Text>
        <View style={styles.chips}>
          {ACCOUNT_TYPES.map((r) => (
            <Chip
              key={r}
              label={TYPE_INFO[r].label}
              icon={TYPE_INFO[r].icon}
              selected={form.role === r}
              disabled={isMe && r !== 'admin'}
              onPress={() => chooseRole(r)}
            />
          ))}
        </View>
        {isMe ? <Text style={styles.hint}>You cannot remove your own admin role.</Text> : null}
        {isTeamRole ? (
          <Text style={styles.hint}>
            {form.role === 'store'
              ? 'Receives the orders of its store, approves them and marks them ready.'
              : 'Gets notified when an order is ready, accepts it and delivers it.'}
          </Text>
        ) : null}

        {form.role === 'store' ? (
          <>
            <Text style={[styles.group, { marginTop: spacing.md }]}>Store team</Text>
            <View style={styles.chips}>
              {teams.map((t) => (
                <Chip key={t.id} label={t.name} icon={t.icon} selected={form.team === t.id} onPress={() => set('team')(t.id)} />
              ))}
            </View>
            {errors.team ? <Text style={styles.error}>{errors.team}</Text> : null}
          </>
        ) : null}

        <Text style={[styles.group, { marginTop: spacing.md }]}>Faculty</Text>
        <View style={styles.chips}>
          {faculties.map((f) => (
            <Chip key={f} label={f} selected={form.faculty === f} onPress={() => set('faculty')(f)} />
          ))}
        </View>
        {errors.faculty ? <Text style={styles.error}>{errors.faculty}</Text> : null}
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Password</Text>
        <FormInput
          label={existing ? 'New password (leave empty to keep)' : 'Password'}
          icon="lock-closed-outline"
          value={form.password}
          onChangeText={set('password')}
          secureTextEntry
          error={errors.password}
          style={{ marginBottom: 0 }}
        />
      </Card>

      {errors.form ? <Text style={[styles.error, { marginTop: spacing.md }]}>{errors.form}</Text> : null}
      <AppButton title={existing ? 'Save changes' : 'Create account'} icon="checkmark" onPress={onSave} style={{ marginTop: spacing.xl }} />
    </KeyboardScroll>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    block: { marginTop: spacing.lg },
    group: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    hint: { color: colors.muted, fontSize: 12 },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  });
