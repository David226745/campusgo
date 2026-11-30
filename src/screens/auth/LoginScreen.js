import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import KeyboardScroll from '../../components/KeyboardScroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, FormInput } from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import DbStatus from '../../components/DbStatus';
import PasswordRequestStatus from '../../components/PasswordRequestStatus';
import { radius, shadow, spacing } from '../../theme';
import { useStyles } from '../../context/ThemeContext';

export const EMAIL_DOMAIN = '@ua.edu.lb';

// Bundled image: the merged Antonine and delivery logo
const logo = require('../../../assets/campusgo-antonine-v2.png');

// Sign-in screen: university email + password → AuthContext.login, or links to SignUp / ForgotPassword
export default function LoginScreen({ navigation }) {
  const styles = useStyles(makeStyles);
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Validates @ua.edu.lb email + password length, then calls login (errors stay on the form)
  const onSubmit = async () => {
    const e = {};
    const mail = email.trim().toLowerCase();
    if (!mail) e.email = 'Email is required.';
    else if (!mail.endsWith(EMAIL_DOMAIN) || mail.length <= EMAIL_DOMAIN.length)
      e.email = `Use your university email (ending with ${EMAIL_DOMAIN}).`;
    if (!password) e.password = 'Password is required.';
    else if (password.length < 8) e.password = 'Password must be at least 8 characters.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSubmitting(true);
    const err = await login(mail, password);
    setSubmitting(false);
    if (err) setErrors({ form: err });
  };

  return (
    <KeyboardScroll style={styles.screen} contentContainerStyle={{ flexGrow: 1 }}>
      {/* Blue hero with the CampusGo logo */}
      <SafeAreaView edges={['top']} style={styles.hero}>
        <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Université Antonine" />
        <Text style={styles.title}>CampusGo</Text>
        <Text style={styles.subtitle}>
          Order on campus, get it delivered to your{'\n'}classroom during your break.
        </Text>
      </SafeAreaView>

      {/* Form card overlapping the hero */}
      <View style={styles.form}>
        <Text style={styles.formTitle}>Sign in</Text>
        {/* answer of the admin to a password request sent from this phone */}
        <PasswordRequestStatus />
        <FormInput
          label="University email"
          icon="mail-outline"
          placeholder={`name${EMAIL_DOMAIN}`}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          error={errors.email}
        />
        <FormInput
          label="Password"
          icon="lock-closed-outline"
          placeholder="••••••••"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
          error={errors.password}
        />
        <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')} style={styles.forgot} accessibilityRole="link" hitSlop={6}>
          <Text style={styles.forgotText}>Forgot password?</Text>
        </TouchableOpacity>
        {errors.form ? (
          <Text style={styles.formError} accessibilityRole="alert">
            {errors.form}
          </Text>
        ) : null}
        <AppButton title={submitting ? 'Signing in…' : 'Sign in'} icon="arrow-forward" onPress={onSubmit} loading={submitting} />

        <TouchableOpacity onPress={() => navigation.navigate('SignUp')} style={styles.link} activeOpacity={0.6} accessibilityRole="link">
          {/* nested Text: one sentence with two styles */}
          <Text style={styles.linkText}>
            New to CampusGo? <Text style={styles.linkStrong}>Create an account</Text>
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.demoBox}>
        <DbStatus />
        <Text style={[styles.demo, { marginTop: spacing.md }]}>Student demo: demo@ua.edu.lb · campus123</Text>
        <Text style={styles.demo}>Admin demo: admin@ua.edu.lb · admin1234</Text>
      </View>
    </KeyboardScroll>
  );
}

// Theme-aware styles for the hero, overlapping form card, and demo credentials footer
const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    hero: {
      backgroundColor: colors.secondary,
      alignItems: 'center',
      paddingTop: spacing.xl,
      paddingBottom: 72,
      borderBottomLeftRadius: 40,
      borderBottomRightRadius: 40,
    },
    // the wordmark is about 3.3 times wider than it is tall
    logo: { width: 132, height: 132, borderRadius: 20, marginTop: spacing.lg },
    title: { fontSize: 34, fontWeight: '900', color: '#FFFFFF', marginTop: spacing.md, letterSpacing: -1 },
    subtitle: { fontSize: 14, color: colors.onSecondaryMuted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
    form: {
      backgroundColor: colors.card,
      marginHorizontal: spacing.lg,
      width: '100%',
      maxWidth: 460, // stays readable on tablets and computers
      alignSelf: 'center',
      marginTop: -48,
      padding: spacing.xl,
      borderRadius: radius.lg,
      ...shadow(colors),
    },
    formTitle: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
    formError: {
      color: colors.danger,
      backgroundColor: colors.dangerLight,
      padding: 12,
      borderRadius: radius.sm,
      marginBottom: spacing.md,
      fontWeight: '600',
    },
    link: { marginTop: spacing.lg, alignItems: 'center' },
    linkText: { color: colors.muted, fontSize: 14 },
    linkStrong: { color: colors.primary, fontWeight: '800' },
    forgot: { alignSelf: 'flex-end', marginTop: -4, marginBottom: spacing.md },
    forgotText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
    demoBox: { alignItems: 'center', padding: spacing.xl },
    demo: { color: colors.muted, fontSize: 12, marginTop: 2 },

  });
