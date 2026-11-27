import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { check, errorMessage, supabase } from '../lib/supabase';
import { cacheClearUser, cacheSet } from '../lib/localCache';
import { useTheme } from './ThemeContext';

// Roles: 'student' and 'staff' use the ordering app, 'admin' gets the admin panel,
// 'store' (a store team, e.g. Cafeteria) and 'courier' get the order dispatch screens.
// Store teams and couriers are 'staff' accounts with a row in staff_assignments.
export const ACCOUNT_TYPES = ['student', 'staff', 'store', 'courier', 'admin'];
export const roleOf = (u) => u?.duty?.kind || u?.role || (u?.faculty === 'Staff' ? 'staff' : 'student');

const AuthContext = createContext(null);

// zones: buildings a courier delivers to (empty = all buildings)
const toDuty = (row) => (row ? { kind: row.kind, team: row.team, zones: row.delivery_zones || [] } : null);

// Database row (profiles table) -> object used by the screens
const toUser = (row, duty = null) => ({
  id: row.id,
  email: row.email,
  fullName: row.full_name,
  studentId: row.student_id,
  faculty: row.faculty,
  phone: row.phone,
  role: row.role,
  darkMode: row.dark_mode,
  duty, // { kind: 'store', team } or { kind: 'courier' }, or null
});

/**
 * Accounts are Supabase Auth users. Each one has a row in the `profiles` table
 * with the CampusGo details (name, student ID, faculty, phone, role, wallet).
 * The session and a profile mirror are kept on the phone (AsyncStorage);
 * passwords stay in Supabase Auth only.
 */
// Every account with its staff assignment (admin view)
const fetchUsers = async () => {
  const [rows, duties] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at').then(check),
    supabase.from('staff_assignments').select('*').then((r) => r.data || []),
  ]);
  return rows.map((r) => toUser(r, toDuty(duties.find((d) => d.user_id === r.id))));
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]); // all accounts, loaded for admins only
  const [loading, setLoading] = useState(true);
  const [dbOnline, setDbOnline] = useState(true);
  const { setDarkMode } = useTheme();

  const loadProfile = useCallback(
    async (userId) => {
      const [row, duty] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single().then(check),
        // no assignment (or the dispatch tables are not installed yet): a regular account
        supabase.from('staff_assignments').select('kind, team, delivery_zones').eq('user_id', userId).maybeSingle().then((r) => r.data),
      ]);
      const profile = toUser(row, toDuty(duty));
      setUser(profile);
      setDarkMode(!!profile.darkMode); // the theme saved with the account
      cacheSet(userId, 'profile', profile); // phone mirror (no password)
      return profile;
    },
    [setDarkMode]
  );

  // Courier: buildings they deliver to (ids, e.g. ['A', 'D']; empty = all). Returns an error message or null.
  const setMyDeliveryZones = async (zones) => {
    const { error } = await supabase.rpc('set_my_delivery_zones', { p_zones: zones });
    if (error) return errorMessage(error);
    setUser((u) => {
      if (!u) return u;
      const next = { ...u, duty: { ...u.duty, zones } };
      cacheSet(u.id, 'profile', next);
      return next;
    });
    return null;
  };

  // Dark mode switch: change the screen right away and save the choice in Supabase + phone mirror
  const setDarkPreference = async (enabled) => {
    setDarkMode(enabled);
    if (!user) return;
    const next = { ...user, darkMode: enabled };
    setUser(next);
    cacheSet(user.id, 'profile', next);
    const { error } = await supabase.from('profiles').update({ dark_mode: enabled }).eq('id', user.id);
    if (error) console.warn('Could not save the theme:', errorMessage(error));
  };

  const refreshUsers = useCallback(async () => {
    try {
      setUsers(await fetchUsers());
      setDbOnline(true);
    } catch (e) {
      setDbOnline(!/fetch|network/i.test(e.message || ''));
    }
  }, []);

  // On start: restore the saved session, then follow sign-in / sign-out events
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session && active) await loadProfile(data.session.user.id);
        setDbOnline(true);
      } catch (e) {
        // the session may be invalid (e.g. the account was deleted): start signed out
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        setDbOnline(!/fetch|network/i.test(e.message || ''));
      } finally {
        if (active) setLoading(false);
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setUsers([]);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe(); // cleanup
    };
  }, [loadProfile]);

  // Admins see every account
  useEffect(() => {
    if (user?.role !== 'admin') return;
    let active = true;
    fetchUsers()
      .then((list) => {
        if (!active) return;
        setUsers(list);
        setDbOnline(true);
      })
      .catch((e) => {
        if (active) setDbOnline(!/fetch|network/i.test(e.message || ''));
      });
    return () => {
      active = false;
    };
  }, [user?.role]);

  // ---------- Sign in / sign up / sign out (they return an error message, or null) ----------
  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) return errorMessage(error);
    try {
      await loadProfile(data.user.id);
      setDbOnline(true);
      return null;
    } catch (e) {
      return errorMessage(e);
    }
  };

  const signup = async (form) => {
    const { error } = await supabase.rpc('register_user', {
      p_email: form.email.trim().toLowerCase(),
      p_password: form.password,
      p_full_name: form.fullName,
      p_student_id: form.studentId,
      p_faculty: form.faculty,
      p_phone: form.phone,
    });
    if (error) return errorMessage(error);
    return login(form.email, form.password); // sign in with the new account
  };

  const logout = async () => {
    // 'local': sign out on this phone only (the same account may be open on another phone)
    const id = user?.id;
    await supabase.auth.signOut({ scope: 'local' });
    if (id) await cacheClearUser(id); // remove the phone mirror of this account
    setUser(null);
    setDarkMode(false);
  };

  // Own profile: name, faculty, phone, and optionally the password
  // (patch.password + patch.currentPassword). Returns an error message, or null.
  const updateUser = async ({ password, currentPassword, ...fields }) => {
    try {
      if (password) {
        // check the current password by signing in with it
        const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword || '' });
        if (error) return 'Current password is incorrect.';
        check(await supabase.auth.updateUser({ password }));
      }
      check(
        await supabase
          .from('profiles')
          .update({ full_name: fields.fullName, faculty: fields.faculty, phone: fields.phone })
          .eq('id', user.id)
      );
      await loadProfile(user.id);
      return null;
    } catch (e) {
      return errorMessage(e);
    }
  };

  // ---------- Admin: manage accounts (return an error message, or null) ----------
  // Store team / courier: a 'staff' account plus its assignment (team = store team id)
  const saveDuty = async (userId, role, team) => {
    const request =
      role === 'store' || role === 'courier'
        ? supabase.from('staff_assignments').upsert({ user_id: userId, kind: role, team: role === 'store' ? team : null })
        : supabase.from('staff_assignments').delete().eq('user_id', userId);
    const { error } = await request;
    return error ? errorMessage(error) : null;
  };
  const dbRole = (role) => (role === 'store' || role === 'courier' ? 'staff' : role);

  const addUser = async (form) => {
    const { data: newId, error } = await supabase.rpc('admin_create_user', {
      p_email: form.email.trim().toLowerCase(),
      p_password: form.password,
      p_full_name: form.fullName,
      p_student_id: form.studentId,
      p_faculty: form.faculty,
      p_phone: form.phone,
      p_role: dbRole(form.role),
    });
    if (error) return errorMessage(error);
    const dutyError = await saveDuty(newId, form.role, form.team);
    await refreshUsers();
    return dutyError;
  };

  const updateUserByEmail = async (email, patch) => {
    const target = users.find((u) => u.email === email);
    if (!target) return 'Account not found.';
    const { error } = await supabase.rpc('admin_update_user', {
      p_user_id: target.id,
      p_full_name: patch.fullName,
      p_faculty: patch.faculty,
      p_phone: patch.phone,
      p_role: dbRole(patch.role),
      p_password: patch.password || null,
    });
    if (error) return errorMessage(error);
    const dutyError = target.duty || patch.role === 'store' || patch.role === 'courier' ? await saveDuty(target.id, patch.role, patch.team) : null;
    await refreshUsers();
    if (target.id === user.id) await loadProfile(user.id);
    return dutyError;
  };

  // Deletes the account and its orders, wallet and saved locations
  const deleteUser = async (email) => {
    const target = users.find((u) => u.email === email);
    if (!target) return 'Account not found.';
    const { error } = await supabase.rpc('admin_delete_user', { p_user_id: target.id });
    if (error) return errorMessage(error);
    setUsers((list) => list.filter((u) => u.id !== target.id));
    return null;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        loading,
        dbOnline,
        refreshUsers,
        reloadProfile: () => (user ? loadProfile(user.id) : null),
        setDarkPreference,
        setMyDeliveryZones,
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
