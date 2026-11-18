import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { check, errorMessage, supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { useAuth } from './AuthContext';

// Admins only: password resets (requests from store teams and couriers, and the history).
// A new request shows a notification and a badge on the admin's Settings tab.

const toReset = (r) => ({
  id: r.id,
  userId: r.user_id,
  email: r.email,
  fullName: r.full_name,
  accountType: r.account_type,
  kind: r.kind,
  status: r.status,
  newPassword: r.new_password,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
});

const PasswordResetsContext = createContext({ resets: [], pendingCount: 0, decide: async () => null });

export function PasswordResetsProvider({ children }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [loaded, setLoaded] = useState({ for: null, rows: [] }); // rows of the admin they were loaded for
  const resets = useMemo(() => (isAdmin && loaded.for === user?.id ? loaded.rows : []), [isAdmin, loaded, user?.id]);
  const known = useRef(null); // ids of pending requests already seen (null before the first load)

  const load = useCallback(async () => {
    const rows = check(await supabase.from('password_resets').select('*').order('created_at', { ascending: false }).limit(200)).map(toReset);
    const pending = rows.filter((r) => r.status === 'pending');
    if (known.current) {
      pending.filter((r) => !known.current.has(r.id)).forEach((r) => notify('Password reset request', `${r.fullName} (${r.accountType}) asks for a new password.`));
    }
    known.current = new Set(pending.map((r) => r.id));
    setLoaded({ for: user?.id, rows });
  }, [user?.id]);

  useEffect(() => {
    known.current = null;
    if (!isAdmin) return undefined;
    const first = setTimeout(() => load().catch(() => {}), 0); // first load
    const channel = supabase
      .channel(`password-resets-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'password_resets' }, () => load().catch(() => {}))
      .subscribe();
    const timer = setInterval(() => load().catch(() => {}), 30000); // in case a live update is missed
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [isAdmin, user?.id, load]);

  // Approve (the new password is set) or reject a request. Returns an error message or null.
  const decide = useCallback(
    async (id, approve) => {
      const { error } = await supabase.rpc('admin_decide_password_reset', { p_id: id, p_approve: approve });
      if (error) return errorMessage(error);
      await load();
      return null;
    },
    [load]
  );

  const value = useMemo(
    () => ({ resets, pendingCount: resets.filter((r) => r.status === 'pending').length, decide, reload: load }),
    [resets, decide, load]
  );
  return <PasswordResetsContext.Provider value={value}>{children}</PasswordResetsContext.Provider>;
}

export const usePasswordResets = () => useContext(PasswordResetsContext);
