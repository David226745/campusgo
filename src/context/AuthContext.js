import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import data from '../data/campus.json';
import { db, isRefusal } from '../data/db';

const USERS_KEY = 'campusgo2:users'; // copy of the accounts kept on the phone
const SESSION_KEY = 'campusgo2:session';
const PENDING_KEY = 'campusgo2:pendingUsers'; // accounts created while the database was unreachable

// Roles: 'student' and 'staff' use the ordering app, 'admin' gets the admin panel
export const ROLES = ['student', 'staff', 'admin'];
export const roleOf = (u) => u?.role || (u?.faculty === 'Staff' ? 'staff' : 'student');

const AuthContext = createContext(null);

/**
 * Accounts are stored in the local database (server/db.json, see server/db-server.js).
 * The phone also keeps a copy in AsyncStorage, so the app still works when the
 * database is not running: accounts created meanwhile are sent to it the next
 * time it is reachable.
 */
export function AuthProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dbOnline, setDbOnline] = useState(false);

  const saveLocal = async (list) => {
    setUsers(list);
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(list));
  };

  const readPending = async () => JSON.parse((await AsyncStorage.getItem(PENDING_KEY)) || '[]');
  const addPending = async (email) => {
    const pending = await readPending();
    if (!pending.includes(email)) await AsyncStorage.setItem(PENDING_KEY, JSON.stringify([...pending, email]));
  };

  // Load the accounts: from the database when it answers, otherwise from the phone's copy
  const loadUsers = async () => {
    const raw = await AsyncStorage.getItem(USERS_KEY);
    let local = raw ? JSON.parse(raw) : [];
    // Make sure the demo student and the admin accounts always exist
    const seeds = [data.demoUser, data.adminUser].filter((s) => !local.some((u) => u.email === s.email));
    if (seeds.length) local = [...seeds, ...local];

    try {
      let remote = await db.listUsers();
      // Send the accounts that were created while the database was unreachable
      for (const email of await readPending()) {
        const waiting = local.find((u) => u.email === email);
        if (waiting && !remote.some((u) => u.email === email)) {
          try {
            remote = [...remote, await db.createUser(waiting)];
          } catch (err) {
            if (!isRefusal(err)) throw err; // unreachable again: keep it for next time
          }
        }
      }
      await AsyncStorage.removeItem(PENDING_KEY);
      setDbOnline(true);
      await saveLocal(remote); // the database is the reference
      return remote;
    } catch {
      setDbOnline(false);
      await saveLocal(local);
      return local;
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await loadUsers();
        const session = await AsyncStorage.getItem(SESSION_KEY);
        if (session) setUser(list.find((u) => u.email === session) || null);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Returns an error message, or null on success
  const login = async (email, password) => {
    const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!found || found.password !== password) return 'Incorrect email or password.';
    setUser(found);
    await AsyncStorage.setItem(SESSION_KEY, found.email);
    return null;
  };

  // Checks shared by sign-up and the admin "add account" form
  const checkUnique = (form) => {
    const email = form.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === email)) return 'An account with this email already exists.';
    if (users.some((u) => u.studentId === form.studentId)) return 'This ID is already registered.';
    return null;
  };

  /**
   * Saves a new account in the database (server/db.json) and on the phone.
   * Returns { error } when the account is refused, otherwise { user }.
   */
  const createAccount = async (account) => {
    const err = checkUnique(account);
    if (err) return { error: err };

    let saved = account;
    try {
      saved = await db.createUser(account); // written to db.json
      setDbOnline(true);
    } catch (e) {
      if (isRefusal(e)) return { error: e.message }; // e.g. email already used on another phone
      setDbOnline(false); // database not running: keep the account on the phone for now
      await addPending(account.email);
    }
    await saveLocal([...users, saved]);
    return { user: saved };
  };

  // Applies a change to an account, in the database and on the phone
  const patchAccount = async (email, patch) => {
    const updated = users.map((u) => (u.email === email ? { ...u, ...patch, email } : u));
    try {
      await db.updateUser(email, patch);
      setDbOnline(true);
    } catch (e) {
      if (!isRefusal(e)) setDbOnline(false);
    }
    await saveLocal(updated);
    return updated.find((u) => u.email === email);
  };

  const signup = async (form) => {
    const account = { ...form, email: form.email.trim().toLowerCase(), role: form.faculty === 'Staff' ? 'staff' : 'student' };
    const result = await createAccount(account);
    if (result.error) return result.error;
    setUser(result.user);
    await AsyncStorage.setItem(SESSION_KEY, result.user.email);
    return null;
  };

  // Update profile fields of the logged-in user (email stays the same: it identifies the account)
  const updateUser = async (patch) => {
    setUser(await patchAccount(user.email, patch));
  };

  // ---------- Admin: manage accounts ----------
  const addUser = async (form) => {
    const result = await createAccount({ ...form, email: form.email.trim().toLowerCase() });
    return result.error || null;
  };

  const updateUserByEmail = async (email, patch) => {
    const updated = await patchAccount(email, patch);
    if (user?.email === email) setUser(updated);
    return null;
  };

  // Deletes the account and its saved data (cart, wallet, orders). An admin cannot delete themselves.
  const deleteUser = async (email) => {
    if (email === user?.email) return 'You cannot delete your own account.';
    try {
      await db.deleteUser(email);
      setDbOnline(true);
    } catch (e) {
      if (!isRefusal(e)) setDbOnline(false);
    }
    await saveLocal(users.filter((u) => u.email !== email));
    await AsyncStorage.removeItem(`campusgo2:data:${email}`);
    return null;
  };

  const logout = async () => {
    setUser(null);
    await AsyncStorage.removeItem(SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        loading,
        dbOnline,
        refreshUsers: loadUsers,
        login,
        signup,
        logout,
        updateUser,
        addUser,
        updateUserByEmail,
        deleteUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
