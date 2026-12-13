'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import { auth, isFirebaseConfigured } from '@/src/firebase';
import {
  resendVerificationEmail,
  saveFavoritesToFirestore,
  syncFirebaseUserProfile,
} from '@/src/lib/firebaseService';
import { useAppStore } from '@/src/store/useAppStore';
import { startSimulationEngine } from '@/src/sim/engine';
import { FirebaseErrorBoundary } from './FirebaseErrorBoundary';

interface FirebaseAuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  emailVerified: boolean;
  resendVerification: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue>({
  firebaseUser: null,
  authReady: false,
  emailVerified: false,
  resendVerification: async () => {},
});

export function useFirebaseAuth() {
  return useContext(FirebaseAuthContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  const theme = useAppStore((s) => s.theme);
  const initThemeFromSystem = useAppStore((s) => s.initThemeFromSystem);
  const setSession = useAppStore((s) => s.setSession);
  const favoriteServerIds = useAppStore((s) => s.favoriteServerIds);
  const setFavoriteServerIds = useAppStore((s) => s.setFavoriteServerIds);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);

  const syncedUidRef = useRef<string | null>(null);
  const lastSyncedFavKeyRef = useRef<string>('');

  useEffect(() => {
    initThemeFromSystem();
  }, [initThemeFromSystem]);

  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', theme);
    if (theme === 'clean-light') {
      html.classList.remove('dark');
    } else {
      html.classList.add('dark');
    }
  }, [theme]);

  useEffect(() => {
    const stop = startSimulationEngine(queryClient);
    return () => stop();
  }, [queryClient]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      return;
    }
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);

      if (!user) {
        syncedUidRef.current = null;
        lastSyncedFavKeyRef.current = '';
        setSession(null);
        setAuthReady(true);
        return;
      }

      try {
        const currentFavs = useAppStore.getState().favoriteServerIds;
        const { session, favorites } = await syncFirebaseUserProfile(user, currentFavs);
        if (!active) return;

        setSession(session);
        if (user.emailVerified) {
          lastSyncedFavKeyRef.current = favorites.join(',');
          syncedUidRef.current = user.uid;
          setFavoriteServerIds(favorites);
        }
      } catch (err) {
        console.error('Firebase profile sync failed:', err);
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [setSession, setFavoriteServerIds]);

  const favKey = favoriteServerIds.join(',');
  const currentUid = firebaseUser?.uid ?? '';
  const currentEmailVerified = Boolean(firebaseUser?.emailVerified);

  useEffect(() => {
    if (!currentUid || !currentEmailVerified) return;
    if (syncedUidRef.current !== currentUid) return;
    if (favKey === lastSyncedFavKeyRef.current) return;

    lastSyncedFavKeyRef.current = favKey;
    const ids = favKey ? favKey.split(',') : [];
    saveFavoritesToFirestore(currentUid, ids).catch((err) => {
      console.error('Failed to sync favorites to Firestore:', err);
    });
  }, [favKey, currentUid, currentEmailVerified]);

  const resendVerification = useCallback(async () => {
    try {
      await resendVerificationEmail();
      toast.success('Emailul de verificare a fost retrimis. Verifică inbox-ul și folderul Spam.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Nu s-a putut retrimite emailul.');
    }
  }, []);

  const authValue = useMemo<FirebaseAuthContextValue>(
    () => ({
      firebaseUser,
      authReady,
      emailVerified: currentEmailVerified,
      resendVerification,
    }),
    [firebaseUser, authReady, currentEmailVerified, resendVerification]
  );

  return (
    <FirebaseErrorBoundary>
      <FirebaseAuthContext.Provider value={authValue}>
        <QueryClientProvider client={queryClient}>
          {children}
          <Toaster
            position="bottom-right"
            theme={theme === 'clean-light' ? 'light' : 'dark'}
            toastOptions={{
              style: {
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              },
            }}
          />
        </QueryClientProvider>
      </FirebaseAuthContext.Provider>
    </FirebaseErrorBoundary>
  );
}
