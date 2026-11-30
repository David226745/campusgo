import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Keyboard, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from './ThemeContext';
import { AppButton } from '../components/UI';
import { radius, spacing } from '../theme';

const DialogContext = createContext(null);
export const useDialog = () => useContext(DialogContext);

// Queued in-app confirm/alert modals used across screens (logout, checkout, etc.).
export function DialogProvider({ children }) {
  const { colors } = useTheme();
  const [queue, setQueue] = useState([]);
  const handled = useRef(null);
  // Enqueue a titled dialog with buttons; screens call showDialog(...).
  const showDialog = useCallback((title, message, buttons = [{ text: 'OK' }], icon) => {
    Keyboard.dismiss();
    setQueue((items) => [...items, { title, message, buttons, icon }]);
  }, []);
  const dialog = queue[0];
  const destructive = dialog?.buttons.some((button) => button.style === 'destructive');
  // Close current dialog and run its button handler.
  const dismiss = (button) => {
    if (!dialog || handled.current === dialog) return;
    handled.current = dialog;
    setQueue((items) => items.slice(1));
    button?.onPress?.();
  };

  return (
    <DialogContext.Provider value={showDialog}>
      {children}
      {dialog && (
        <Modal transparent animationType="fade" visible statusBarTranslucent
          onRequestClose={() => {
            const cancel = dialog.buttons.find((button) => button.style === 'cancel');
            if (cancel || dialog.buttons.length === 1) dismiss(cancel || dialog.buttons[0]);
          }}>
          <SafeAreaView style={styles.backdrop}>
            <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
                <View style={[styles.icon, { backgroundColor: destructive ? colors.dangerLight : colors.primaryLight }]}>
                  <Ionicons name={dialog.icon || (destructive ? 'alert-circle-outline' : 'information-circle-outline')}
                    size={28} color={destructive ? colors.danger : colors.text} />
                </View>
                <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{dialog.title}</Text>
                <Text style={[styles.message, { color: colors.muted }]}>{dialog.message}</Text>
                <View style={styles.actions}>
                  {dialog.buttons.map((button, index) => (
                    <AppButton key={button.text} title={button.text}
                      variant={button.style === 'destructive' ? 'danger' : index === dialog.buttons.length - 1 ? 'primary' : 'outline'}
                      onPress={() => dismiss(button)} />
                  ))}
                </View>
              </ScrollView>
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </DialogContext.Provider>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: 'rgba(10,18,31,0.62)' },
  panel: { width: '100%', maxWidth: 380, maxHeight: '95%', borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  content: { padding: spacing.xl },
  icon: { width: 52, height: 52, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg },
  title: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  message: { fontSize: 15, lineHeight: 22, marginTop: spacing.sm },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
});
