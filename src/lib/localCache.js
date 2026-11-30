import AsyncStorage from '@react-native-async-storage/async-storage';

// Local phone mirror of user data. Supabase stays the source of truth.
// Linked to AuthContext (profile) and AppContext (cart, orders, wallet…).

/** Builds the AsyncStorage key for one user field. */
const key = (userId, name) => `campusgo.${userId}.${name}`;

/** Reads one cached value for this user. Linked to AppContext load on sign-in. */
export async function cacheGet(userId, name, fallback = null) {
  if (!userId) return fallback;
  try {
    const raw = await AsyncStorage.getItem(key(userId, name));
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Saves one cached value for this user. Linked to AppContext after every update. */
export async function cacheSet(userId, name, value) {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(key(userId, name), JSON.stringify(value));
  } catch (e) {
    console.warn('Could not save local cache:', e?.message);
  }
}

/** Clears this user's local mirror on logout. Linked to AuthContext.logout. */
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
