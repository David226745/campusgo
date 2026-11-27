import AsyncStorage from '@react-native-async-storage/async-storage';

// Local mirror of the signed-in user's data.
// Supabase stays the source of truth; AsyncStorage is a copy on the phone
// (faster reopen + a fallback if the network is slow).
// Passwords are NEVER stored here — only Supabase Auth holds them.

const key = (userId, name) => `campusgo.${userId}.${name}`;

export async function cacheGet(userId, name, fallback = null) {
  if (!userId) return fallback;
  try {
    const raw = await AsyncStorage.getItem(key(userId, name));
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function cacheSet(userId, name, value) {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(key(userId, name), JSON.stringify(value));
  } catch (e) {
    console.warn('Could not save local cache:', e?.message);
  }
}

// Clears the mirror for one account (called on log out)
export async function cacheClearUser(userId) {
  if (!userId) return;
  try {
    const prefix = `campusgo.${userId}.`;
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter((k) => k.startsWith(prefix));
    if (mine.length) await AsyncStorage.multiRemove(mine);
  } catch (e) {
    console.warn('Could not clear local cache:', e?.message);
  }
}
