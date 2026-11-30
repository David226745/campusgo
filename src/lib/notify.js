import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Notifications shown by the phone itself (local notifications): order status changes,
// new orders for a store, password requests for the admin.
// They are shown ONLY while the app is open and on screen: nothing is shown when the
// app is in the background, closed, or the phone is locked / off.
// On the web, the browser's own notifications are used while the tab is visible, if the
// user allows them.

let ready = null;

// Asks for permission once and prepares Android's channel; called from AppContext on app start.
export function setupNotifications() {
  if (ready) return ready;
  ready = (async () => {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        return;
      }
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      if (Platform.OS === 'android') {
        // the channel must exist before asking for permission (Android 13+)
        await Notifications.setNotificationChannelAsync('orders', {
          name: 'Orders',
          // eslint-disable-next-line import/namespace -- exported through "export *" (NotificationChannelManager.types)
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
      }
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') await Notifications.requestPermissionsAsync();
    } catch (e) {
      console.warn('Notifications are not available:', e?.message || e);
    }
  })();
  return ready;
}

// true while the user is looking at the app
function appOnScreen() {
  if (Platform.OS === 'web') return typeof document === 'undefined' || document.visibilityState === 'visible';
  return AppState.currentState === 'active';
}

// Shows a local notification while the app is on screen (AppContext, OrderBoardContext, PasswordResetsContext).
export async function notify(title, body) {
  if (!appOnScreen()) return;
  try {
    await setupNotifications();
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, icon: '/favicon.ico' });
      }
      return;
    }
    await Notifications.scheduleNotificationAsync({ content: { title, body, sound: 'default' }, trigger: null });
  } catch (e) {
    console.warn('Could not show the notification:', e?.message || e);
  }
}
