'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Loader2, LogIn, LogOut, Mail, Shield, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  mapFirebaseAuthError,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  syncFirebaseUserProfile,
} from '@/src/lib/firebaseService';
import { useAppStore } from '@/src/store/useAppStore';
import { getMockDb } from '@/src/api/client';
import { ro } from '@/src/i18n/ro';

const authSchema = z.object({
  email: z.string().email('Introdu o adresă de email validă.'),
  password: z.string().min(6, 'Parola trebuie să aibă cel puțin 6 caractere.'),
  username: z
    .string()
    .optional()
    .refine(
      (val) => !val || val.trim().length === 0 || /^[a-zA-Z0-9_.\-]{2,32}$/.test(val.trim()),
      'Numele de utilizator poate conține doar litere, cifre, ., _ și - (2–32 caractere).'
    ),
});

type AuthFormValues = z.infer<typeof authSchema>;

export default function AuthPage() {
  const router = useRouter();
  const session = useAppStore((s) => s.session);
  const setSession = useAppStore((s) => s.setSession);
  const setFavoriteServerIds = useAppStore((s) => s.setFavoriteServerIds);
  const favoriteServerIds = useAppStore((s) => s.favoriteServerIds);

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { email: '', password: '', username: '' },
  });

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setGoogleLoading(true);
    try {
      const user = await signInWithGoogle();
      const { session: synced, favorites } = await syncFirebaseUserProfile(user, favoriteServerIds);
      setSession(synced);
      if (user.emailVerified) {
        setFavoriteServerIds(favorites);
      }
      toast.success(
        synced.role === 'admin'
          ? 'Conectat cu succes ca Administrator.'
          : `Bine ai venit, ${synced.displayName}!`
      );
      router.push(synced.role === 'admin' || synced.role === 'moderator' ? '/admin' : '/');
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const onSubmit = async (values: AuthFormValues) => {
    setAuthError(null);
    const db = getMockDb();
    if (tab === 'register' && !db.settings.registrationsOpen) {
      toast.error('Înregistrările noi sunt dezactivate momentan din setările site-ului.');
      return;
    }

    try {
      if (tab === 'register') {
        const { user, verificationSent } = await registerWithEmail(
          values.email,
          values.password,
          values.username
        );
        const { session: synced } = await syncFirebaseUserProfile(user, favoriteServerIds);
        setSession(synced);
        toast.success(
          verificationSent
            ? 'Cont creat! Verifică emailul pentru a confirma adresa și a activa salvarea în Firestore.'
            : 'Cont creat cu succes!'
        );
        router.push(synced.role === 'admin' || synced.role === 'moderator' ? '/admin' : '/cont');
      } else {
        const user = await signInWithEmail(values.email, values.password);
        const { session: synced, favorites } = await syncFirebaseUserProfile(user, favoriteServerIds);
        setSession(synced);
        if (user.emailVerified) {
          setFavoriteServerIds(favorites);
        }
        toast.success(
          synced.role === 'admin'
            ? 'Conectat cu succes ca Administrator.'
            : `Autentificat ca ${synced.displayName}.`
        );
        router.push(synced.role === 'admin' || synced.role === 'moderator' ? '/admin' : '/');
      }
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setAuthError(msg);
      toast.error(msg);
    }
  };

  if (session) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="cs-card p-6 sm:p-8 space-y-5 text-center">
          <CheckCircle2 className="w-10 h-10 mx-auto text-[var(--success)]" />
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold">Ești deja autentificat</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Conectat ca <strong>{session.displayName}</strong> ({session.email}) · Rol:{' '}
              <span className="capitalize font-semibold text-[var(--accent)]">{session.role}</span>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {(session.role === 'admin' || session.role === 'moderator') && (
              <Link href="/admin" className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                <Shield className="w-3.5 h-3.5" />
                Panou staff
              </Link>
            )}
            <Link href="/cont" className="cs-btn-secondary px-4 py-2 text-xs">
              Contul meu
            </Link>
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                setSession(null);
                toast.success('Te-ai deconectat.');
              }}
              className="cs-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[var(--danger)]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Deconectare
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="cs-card p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {tab === 'login' ? ro.auth.loginTitle : ro.auth.registerTitle}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">{ro.auth.loginSubtitle}</p>
        </div>

        {/* Direct Google Sign-In */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={googleLoading || isSubmitting}
            onClick={handleGoogleSignIn}
            className="cs-btn-primary w-full py-2.5 px-4 text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            <span>{googleLoading ? 'Se conectează cu Google…' : 'Continuă cu Google'}</span>
          </button>
          <p className="text-[11px] text-[var(--text-muted)] text-center">
            Autentificare securizată prin Firebase Auth (Google &amp; Email/Parolă)
          </p>
        </div>

        {/* Divider */}
        <div className="relative flex items-center justify-center">
          <div className="border-t border-[var(--border-subtle)] w-full" />
          <span className="bg-[var(--bg-surface)] px-3 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            sau cu email și parolă
          </span>
          <div className="border-t border-[var(--border-subtle)] w-full" />
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-[var(--radius-btn)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setAuthError(null);
            }}
            className={`py-2 rounded-[var(--radius-btn)] transition-colors inline-flex items-center justify-center gap-1.5 ${
              tab === 'login' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold' : 'text-[var(--text-secondary)]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Autentificare
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setAuthError(null);
            }}
            className={`py-2 rounded-[var(--radius-btn)] transition-colors inline-flex items-center justify-center gap-1.5 ${
              tab === 'register' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold' : 'text-[var(--text-secondary)]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Înregistrare
          </button>
        </div>

        {authError && (
          <div className="p-3 rounded border border-[var(--danger)]/60 bg-[var(--danger)]/10 text-xs text-[var(--text-primary)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {tab === 'register' && (
            <div className="cs-field-group space-y-1.5">
              <label htmlFor="username" className="block text-xs font-medium text-[var(--text-secondary)]">
                Nume utilizator
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                placeholder="ex: vlad_cs16"
                {...register('username')}
                className="cs-input w-full px-3 py-2 text-sm"
              />
              {errors.username && <p className="text-xs text-[var(--danger)]">{errors.username.message}</p>}
            </div>
          )}

          <div className="cs-field-group space-y-1.5">
            <label htmlFor="email" className="block text-xs font-medium text-[var(--text-secondary)]">
              Adresă de email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nume@exemplu.ro"
              {...register('email')}
              className="cs-input w-full px-3 py-2 text-sm"
            />
            {errors.email && <p className="text-xs text-[var(--danger)]">{errors.email.message}</p>}
          </div>

          <div className="cs-field-group space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-[var(--text-secondary)]">
              Parolă
            </label>
            <input
              id="password"
              type="password"
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              placeholder="Minim 6 caractere"
              {...register('password')}
              className="cs-input w-full px-3 py-2 text-sm"
            />
            {errors.password && <p className="text-xs text-[var(--danger)]">{errors.password.message}</p>}
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">{ro.auth.roleHint}</p>

          <button
            type="submit"
            disabled={isSubmitting || googleLoading}
            className="cs-btn-secondary w-full py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {tab === 'login' ? 'Intră în cont cu email' : 'Creează cont nou'}
          </button>
        </form>
      </div>
    </div>
  );
}
