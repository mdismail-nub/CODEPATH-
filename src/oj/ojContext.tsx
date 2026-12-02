// CODEPATH OJ — user context for OJ pages.
// Derives the signed-in OJ identity from the app's Firebase auth state
// (AppStateContext) plus the Firestore `users` profile, which carries the
// OJ role. Guests get role 'guest' and uid null.

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAppState } from '../AppStateContext';
import { getProfile } from './store';
import type { OJUserProfile, UserRole } from './types';

export interface OJIdentity {
  uid: string | null;
  displayName: string;
  role: UserRole;
  profile: OJUserProfile | null;
  loading: boolean;
}

const OJContext = createContext<OJIdentity>({
  uid: null,
  displayName: 'Guest',
  role: 'guest',
  profile: null,
  loading: true,
});

export const OJProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading: authLoading } = useAppState();
  const [profile, setProfile] = useState<OJUserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getProfile(user.uid)
      .then((p) => {
        if (cancelled) return;
        setProfile(
          p ?? {
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Coder',
            role: 'user',
            rating: 0,
            solvedCount: 0,
            createdAt: Date.now(),
          },
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const value: OJIdentity = {
    uid: user?.uid ?? null,
    displayName:
      profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Guest',
    role: profile?.role ?? (user ? 'user' : 'guest'),
    profile,
    loading: loading || authLoading,
  };

  return <OJContext.Provider value={value}>{children}</OJContext.Provider>;
};

export function useOJ(): OJIdentity {
  return useContext(OJContext);
}
