import { NativeModules, Platform } from 'react-native';
import config from '../config';

// Client of the small local database (server/db-server.js).
// Every function returns the server's answer, or throws if the server cannot be reached.

const TIMEOUT_MS = 2500; // give up quickly when the database is not running

// The database runs on the same computer as the Expo dev server, so its
// address is taken from the address the app was loaded from.
export function dbHost() {
  if (config.DB_HOST) return config.DB_HOST;
  if (Platform.OS === 'web') return typeof window !== 'undefined' ? window.location.hostname : null;
  const source = NativeModules?.SourceCode;
  const scriptURL = source?.getConstants?.()?.scriptURL || source?.scriptURL; // e.g. http://192.168.1.20:8081/index.bundle
  const match = scriptURL && String(scriptURL).match(/^https?:\/\/([^:/]+)/);
  return match ? match[1] : null;
}

export function dbUrl() {
  const host = dbHost();
  return host ? `http://${host}:${config.DB_PORT}` : null;
}

async function request(path, { method = 'GET', body } = {}) {
  const base = dbUrl();
  if (!base) throw new Error('Database address unknown');

  // fetch has no timeout of its own: abort the request after TIMEOUT_MS
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      // the server answered, but refused (e.g. 409: email already used)
      const error = new Error(data?.error || `Database error ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

const userPath = (email) => `/users/${encodeURIComponent(email)}`;

export const db = {
  listUsers: () => request('/users'),
  createUser: (user) => request('/users', { method: 'POST', body: user }),
  updateUser: (email, patch) => request(userPath(email), { method: 'PUT', body: patch }),
  deleteUser: (email) => request(userPath(email), { method: 'DELETE' }),
};

// true when the error means "the server answered no", false when it could not be reached
export const isRefusal = (error) => typeof error?.status === 'number';
