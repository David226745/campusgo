import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useStyles, useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme';

// AsyncStorage key for password-reset requests started on this device (ForgotPasswordScreen).
const KEY = 'campusgo.passwordRequests';
const CHECK_MS = 15000;

// Loads remembered password-reset requests — PasswordRequestStatus / rememberPasswordRequest.
async function readRequests() {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
  } catch {
    return [];
  }
}
// Persists remembered password-reset requests — PasswordRequestStatus dismiss/refresh.
async function writeRequests(list) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage not available: the message is simply not kept
  }
}

// Remembers a sent password-reset request locally — ForgotPasswordScreen → Login/SignUp banners.
export async function rememberPasswordRequest(request) {
  const list = (await readRequests()).filter((r) => r.email !== request.email); // one per account
  await writeRequests([...list, request]);
}

// Banner of admin answers to password-reset requests — LoginScreen / SignUpScreen.
export default function PasswordRequestStatus() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [items, setItems] = useState([]); // [{ id, email, status }]

  const check = useCallback(async () => {
    const requests = await readRequests();
    const results = await Promise.all(
      requests.map(async (r) => {
        const { data } = await supabase.rpc('password_request_result', { p_id: r.id, p_email: r.email });
        return { ...r, status: data || null };
      })
    );
    // forget requests that no longer exist (e.g. replaced by a newer one)
    const known = results.filter((r) => r.status);
    if (known.length !== requests.length) await writeRequests(known.map(({ id, email }) => ({ id, email })));
    setItems(known);
  }, []);

  // Check when the page is shown (e.g. back from "Forgot password") and every 15 s,
  // because the admin may answer while the page is open
  useFocusEffect(
    useCallback(() => {
      const first = setTimeout(check, 0);
      const timer = setInterval(check, CHECK_MS);
      return () => {
        clearTimeout(first);
        clearInterval(timer);
      };
    }, [check])
  );

  const dismiss = async (item) => {
    await writeRequests((await readRequests()).filter((r) => r.id !== item.id));
    setItems((list) => list.filter((r) => r.id !== item.id));
  };

  if (!items.length) return null;
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const tone =
          item.status === 'approved'
            ? { bg: colors.successLight, fg: colors.success, icon: 'checkmark-circle', title: 'New password approved' }
            : item.status === 'rejected'
              ? { bg: colors.dangerLight, fg: colors.danger, icon: 'close-circle', title: 'Password request rejected' }
              : { bg: colors.warningLight, fg: colors.warning, icon: 'time', title: 'Password request waiting' };
        const message =
          item.status === 'approved'
            ? 'The admin approved your request. Sign in with your new password.'
            : item.status === 'rejected'
              ? 'The admin rejected your request. Your old password still works.'
              : 'Your request is waiting for the admin. Your old password works until it is approved.';
        return (
          <View key={item.id} style={[styles.banner, { backgroundColor: tone.bg }]} accessibilityRole="alert">
            <Ionicons name={tone.icon} size={22} color={tone.fg} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: tone.fg }]}>{tone.title}</Text>
              <Text style={styles.text}>
                {item.email} · {message}
              </Text>
            </View>
            {item.status !== 'pending' ? (
              <TouchableOpacity onPress={() => dismiss(item)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Dismiss">
                <Ionicons name="close" size={18} color={colors.muted} />
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    list: { gap: spacing.sm, marginBottom: spacing.md },
    banner: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
    title: { fontSize: 14, fontWeight: '800' },
    text: { fontSize: 13, color: colors.text, marginTop: 2, lineHeight: 18 },
  });
