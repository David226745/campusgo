import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import KeyboardScroll from '../components/KeyboardScroll';
import { useAuth } from '../context/AuthContext';
import { AppButton, Card, Chip, FormInput } from '../components/UI';
import { useDialog } from '../context/DialogContext';
import { spacing } from '../theme';
import { useCatalog } from '../context/CatalogContext';
import { useStyles } from '../context/ThemeContext';

// Edit name, faculty, phone, optional password — Profile → Edit profile.
export default function EditProfileScreen({ navigation }) {
  const showDialog = useDialog();
  const styles = useStyles(makeStyles);
  const { faculties } = useCatalog(); // list stored in Supabase (settings table)
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName);
  const [faculty, setFaculty] = useState(user.faculty);
  const [phone, setPhone] = useState(user.phone);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false); // waiting for the server

  const onSave = async () => {
    const e = {};
    if (fullName.trim().split(/\s+/).length < 2) e.fullName = 'Enter your first and last name.';
    if (!/^(\+961)?\d{8}$/.test(phone.replace(/\s/g, ''))) e.phone = 'Enter a valid Lebanese number (8 digits).';
    // Password change is optional: only validated if a new password is typed
    if (password) {
      if (!current) e.current = 'Enter your current password.';
      if (password.length < 8) e.password = 'Password must be at least 8 characters.';
      else if (!/\d/.test(password)) e.password = 'Password must contain at least one number.';
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    // The server checks the current password before changing it
    setSaving(true);
    const err = await updateUser({
      fullName: fullName.trim(),
      faculty,
      phone: phone.replace(/\s/g, ''),
      ...(password ? { password, currentPassword: current } : {}),
    });
    setSaving(false);
    if (err) {
      setErrors(err === 'Current password is incorrect.' ? { current: err } : { form: err });
      return;
    }
    showDialog('Profile updated', 'Your changes were saved.', [{ text: 'OK', onPress: () => navigation.goBack() }], 'checkmark-circle-outline');
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <Card>
        <Text style={styles.group}>Account</Text>
        <FormInput label="Email" icon="mail-outline" value={user.email} editable={false} style={{ opacity: 0.55 }} />
        <FormInput label="Student / Staff ID" icon="card-outline" value={user.studentId} editable={false} style={{ opacity: 0.55, marginBottom: 0 }} />
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Personal details</Text>
        <FormInput label="Full name" icon="person-outline" value={fullName} onChangeText={setFullName} error={errors.fullName} />
        <FormInput label="Phone number" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={errors.phone} />
        <Text style={styles.label}>Faculty</Text>
        <View style={styles.chips}>
          {faculties.map((f) => (
            <Chip key={f} label={f} selected={faculty === f} onPress={() => setFaculty(f)} />
          ))}
        </View>
      </Card>

      <Card style={styles.block}>
        <Text style={styles.group}>Change password</Text>
        <Text style={styles.hint}>Optional — leave empty to keep your current password.</Text>
        <FormInput label="Current password" icon="lock-closed-outline" value={current} onChangeText={setCurrent} secureTextEntry error={errors.current} />
        <FormInput label="New password" icon="key-outline" value={password} onChangeText={setPassword} secureTextEntry error={errors.password} style={{ marginBottom: 0 }} />
      </Card>

      {errors.form ? <Text style={styles.formError}>{errors.form}</Text> : null}
      <AppButton title={saving ? 'Saving…' : 'Save changes'} icon="checkmark" onPress={onSave} loading={saving} style={{ marginTop: spacing.xl }} />
    </KeyboardScroll>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { backgroundColor: colors.bg },
    block: { marginTop: spacing.lg },
    group: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
    formError: { color: colors.danger, fontSize: 13, fontWeight: '600', marginTop: spacing.lg },
    hint: { fontSize: 13, color: colors.muted, marginBottom: spacing.md, marginTop: -6 },
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
  });
