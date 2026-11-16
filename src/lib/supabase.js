import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Connection to the Supabase backend (database + authentication).
// The values come from the .env file at the root of the project.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage, // keeps the user signed in between app launches
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Turns a Supabase / database error into a short message for the user
export function errorMessage(error) {
  if (!error) return null;
  const text = error.message || String(error);
  if (/Invalid login credentials/i.test(text)) return 'Incorrect email or password.';
  if (/Failed to fetch|Network request failed|fetch failed/i.test(text)) {
    return 'Cannot reach the server. Check your internet connection.';
  }
  return text;
}

// Throws when a Supabase call returned an error, so callers can use try/catch
export function check({ data, error }) {
  if (error) throw error;
  return data;
}
