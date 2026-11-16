import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { check, errorMessage, supabase } from '../lib/supabase';
import { useTheme } from './ThemeContext';

// Roles: 'student' and 'staff' use the ordering app, 'admin' gets the admin panel
export const ROLES = ['student', 'staff', 'admin'];
export const roleOf = (u) => u?.role || (u?.faculty === 'Staff' ? 'staff' : 'student');

const AuthContext = createContext(null);

// Database row (profiles table) -> object used by the screens
const toUser = (row) => ({
  id: row.id,
  email: row.email,
  fullName: row.full_name,
  studentId: row.student_id,
  faculty: row.faculty,
  phone: row.phone,
  role: row.role,
  darkMode: row.dark_mode,
});

/**
 * Accounts are Supabase Auth users. Each one has a row in the `profiles` table
 * with the CampusGo details (name, student ID, faculty, phone, role, wallet).
 * The session is kept on the phone, so the user stays signed in.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]); // all accounts, loaded for admins only
  const [loading, setLoading] = useState(true);
  const [dbOnline, setDbOnline] = useState(true);
  const { setDarkMode } = useTheme();

  const loadProfile = useCallback(
    async (userId) => {
      const row = check(await supabase.from('profiles').select('*').eq('id', userId).single());
      const profile = toUser(row);
      setUser(profile);
      setDarkMode(!!profile.darkMode); // the theme saved with the account
      return profile;
    },
    [setDarkMode]
  );

  // Dark mode switch: change the screen right away and save the choice in Supabase
  const setDarkPreference = async (enabled) => {
    setDarkMode(enabled);
    if (!user) return;
    setUser((u) => ({ ...u, darkMode: enabled }));
    const { error } = await supabase.from('profiles').update({ dark_mode: enabled }).eq('id', user.id);
    if (error) console.warn('Could not save the theme:', errorMessage(error));
  };

  const refreshUsers = useCallback(async () => {
    try {
      const rows = check(await supabase.from('profiles').select('*').order('created_at'));
      setUsers(rows.map(toUser));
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
    if (user?.role === 'admin') refreshUsers();
  }, [user?.role, refreshUsers]);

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
    await supabase.auth.signOut({ scope: 'local' });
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
  const addUser = async (form) => {
    const { error } = await supabase.rpc('admin_create_user', {
      p_email: form.email.trim().toLowerCase(),
      p_password: form.password,
      p_full_name: form.fullName,
      p_student_id: form.studentId,
      p_faculty: form.faculty,
      p_phone: form.phone,
      p_role: form.role,
    });
    if (error) return errorMessage(error);
    await refreshUsers();
    return null;
  };

  const updateUserByEmail = async (email, patch) => {
    const target = users.find((u) => u.email === email);
    if (!target) return 'Account not found.';
    const { error } = await supabase.rpc('admin_update_user', {
      p_user_id: target.id,
      p_full_name: patch.fullName,
      p_faculty: patch.faculty,
      p_phone: patch.phone,
      p_role: patch.role,
      p_password: patch.password || null,
    });
    if (error) return errorMessage(error);
    await refreshUsers();
    if (target.id === user.id) await loadProfile(user.id);
    return null;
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
