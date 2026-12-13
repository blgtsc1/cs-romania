'use client';

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from '@/src/firebase';
import { handleFirestoreError, OperationType } from '@/src/lib/firestoreErrors';
import type { AuthSession } from '@/src/store/useAppStore';
import type { ForumThread, Role, ServerEntry } from '@/src/types/domain';

const AVATAR_PALETTE = [
  '#f59e0b',
  '#4f46e5',
  '#10b981',
  '#a855f7',
  '#0ea5e9',
  '#ef4444',
  '#ec4899',
];

const inflightProfileSync = new Map<
  string,
  Promise<{ session: AuthSession; favorites: string[] }>
>();

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function sanitizeUsername(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_.\-]/g, '_').slice(0, 32);
  if (cleaned.length >= 2) return cleaned;
  return `jucator_${cleaned || 'ro'}`.slice(0, 32);
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `doc_${Date.now()}`;
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Adresa de email sau parola este incorectă.';
    case 'auth/email-already-in-use':
      return 'Există deja un cont înregistrat cu această adresă de email.';
    case 'auth/weak-password':
      return 'Parola trebuie să aibă cel puțin 6 caractere.';
    case 'auth/invalid-email':
      return 'Adresa de email nu are un format valid.';
    case 'auth/popup-closed-by-user':
      return 'Fereastra de autentificare Google a fost închisă înainte de finalizare.';
    case 'auth/popup-blocked':
      return 'Browserul a blocat fereastra pop-up Google. Permite ferestrele pop-up și încearcă din nou.';
    case 'auth/operation-not-allowed':
      return 'Autentificarea cu Email și Parolă nu este încă activată în Firebase Console (Authentication → Sign-in method → Email/Password). Între timp te poți conecta cu Google.';
    case 'auth/too-many-requests':
      return 'Prea multe încercări consecutive. Așteaptă câteva minute și încearcă din nou.';
    case 'auth/network-request-failed':
      return 'Eroare de rețea la conectarea cu Firebase. Verifică conexiunea la internet.';
    default:
      return error instanceof Error ? error.message : 'Eroare la autentificare. Încearcă din nou.';
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  username?: string
): Promise<{ user: User; verificationSent: boolean }> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const displayName = (username?.trim() || email.split('@')[0] || 'Jucător').slice(0, 60);

  try {
    await updateProfile(result.user, { displayName });
  } catch {
    // Non-fatal if profile displayName update fails
  }

  let verificationSent = false;
  try {
    await sendEmailVerification(result.user);
    verificationSent = true;
  } catch {
    // Non-fatal if verification email rate-limited
  }

  return { user: result.user, verificationSent };
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Nu ești autentificat.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function signOutUser(): Promise<void> {
  inflightProfileSync.clear();
  await signOut(auth);
}

async function runProfileSync(
  user: User,
  localFavorites: string[]
): Promise<{ session: AuthSession; favorites: string[] }> {
  const email = (user.email || 'membru@csromania.online').trim().slice(0, 120);
  const rawName = user.displayName || email.split('@')[0] || 'jucator';
  const defaultUsername = sanitizeUsername(rawName);
  const defaultDisplayName = rawName.trim().slice(0, 60) || defaultUsername;
  const defaultColor = pickAvatarColor(user.uid);
  const bootstrappedAdmin = isBootstrappedAdminEmail(user.email);

  // Unverified email/password accounts cannot write to Firestore (rules require email_verified == true).
  // Keep them signed in with a clean local session until they verify their email.
  if (!user.emailVerified) {
    return {
      session: {
        userId: user.uid,
        username: defaultUsername,
        displayName: defaultDisplayName,
        email,
        role: bootstrappedAdmin ? 'admin' : 'member',
        avatarColor: defaultColor,
        emailVerified: false,
      },
      favorites: localFavorites,
    };
  }

  let resolvedRole: Role = bootstrappedAdmin ? 'admin' : 'member';

  if (!bootstrappedAdmin) {
    const adminPath = `admins/${user.uid}`;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        resolvedRole = 'admin';
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, adminPath);
    }
  }

  // 1. Atomic get-or-create for /publicProfiles/{uid} (prevents create->update race)
  const profilePath = `publicProfiles/${user.uid}`;
  const profileRef = doc(db, 'publicProfiles', user.uid);
  let username = defaultUsername;
  let displayName = defaultDisplayName;
  let avatarColor = defaultColor;

  try {
    const existingProfile = await runTransaction(db, async (tx) => {
      const snap = await tx.get(profileRef);
      if (snap.exists()) {
        return snap.data();
      }
      tx.set(profileRef, {
        uid: user.uid,
        username,
        displayName,
        avatarColor,
        role: resolvedRole,
        bio: '',
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return null;
    });

    if (existingProfile) {
      if (typeof existingProfile.username === 'string' && existingProfile.username.length >= 2) {
        username = existingProfile.username;
      }
      if (typeof existingProfile.displayName === 'string' && existingProfile.displayName.length >= 1) {
        displayName = existingProfile.displayName;
      }
      if (
        typeof existingProfile.avatarColor === 'string' &&
        /^#[0-9a-fA-F]{3,8}$/.test(existingProfile.avatarColor)
      ) {
        avatarColor = existingProfile.avatarColor;
      }
      if (
        !bootstrappedAdmin &&
        (existingProfile.role === 'admin' ||
          existingProfile.role === 'moderator' ||
          existingProfile.role === 'member')
      ) {
        resolvedRole = existingProfile.role;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  // 2. Atomic get-or-create for /userPrivate/{uid}
  const privatePath = `userPrivate/${user.uid}`;
  const privateRef = doc(db, 'userPrivate', user.uid);
  let favorites = localFavorites
    .filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 128)
    .slice(0, 50);

  try {
    const existingPrivate = await runTransaction(db, async (tx) => {
      const snap = await tx.get(privateRef);
      if (snap.exists()) {
        return snap.data();
      }
      tx.set(privateRef, {
        uid: user.uid,
        email,
        favoriteServerIds: favorites,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return null;
    });

    if (existingPrivate && Array.isArray(existingPrivate.favoriteServerIds)) {
      favorites = existingPrivate.favoriteServerIds
        .filter((item): item is string => typeof item === 'string' && item.length <= 128)
        .slice(0, 50);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return {
    session: {
      userId: user.uid,
      username,
      displayName,
      email,
      role: resolvedRole,
      avatarColor,
      emailVerified: true,
    },
    favorites,
  };
}

export function syncFirebaseUserProfile(
  user: User,
  localFavorites: string[] = []
): Promise<{ session: AuthSession; favorites: string[] }> {
  const key = `${user.uid}:${user.emailVerified ? '1' : '0'}`;
  const existing = inflightProfileSync.get(key);
  if (existing) {
    return existing;
  }

  const promise = runProfileSync(user, localFavorites).finally(() => {
    inflightProfileSync.delete(key);
  });
  inflightProfileSync.set(key, promise);
  return promise;
}

export async function saveFavoritesToFirestore(uid: string, favoriteServerIds: string[]): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || !user.emailVerified) {
    return;
  }
  const sanitized = favoriteServerIds
    .filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128)
    .slice(0, 50);
  const email = (user.email || 'membru@csromania.online').trim().slice(0, 120);

  const path = `userPrivate/${uid}`;
  const privateRef = doc(db, 'userPrivate', uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(privateRef);
      if (snap.exists()) {
        tx.update(privateRef, {
          favoriteServerIds: sanitized,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(privateRef, {
          uid,
          email,
          favoriteServerIds: sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistCommunityServerToFirestore(server: ServerEntry): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return false;
  }

  const serverId = sanitizeDocId(server.id);
  const path = `communityServers/${serverId}`;
  const rawCode = server.verificationCode || 'CSRO-ABCD12';
  const verificationCode = /^CSRO-[A-Z0-9]{4,12}$/.test(rawCode) ? rawCode : 'CSRO-ABCD12';

  try {
    await setDoc(doc(db, 'communityServers', serverId), {
      id: serverId,
      ownerId: user.uid,
      ownerUsername: sanitizeUsername(server.ownerUsername || user.displayName || 'jucator'),
      name: server.name.trim().slice(0, 80),
      game: server.game,
      ip: server.ip.trim().slice(0, 45),
      port: Math.max(1, Math.min(65535, Math.trunc(server.port))),
      region: server.region.trim().slice(0, 40),
      mode: (server.mode || 'Public').trim().slice(0, 40),
      description: (server.description || '').trim().slice(0, 600),
      tags: (server.tags || [])
        .map((t) => t.trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, 6),
      verificationCode,
      verificationStatus: 'under_review',
      isPublic: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistForumThreadToFirestore(thread: ForumThread, content: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return false;
  }

  const threadId = sanitizeDocId(thread.id);
  const forumId = sanitizeDocId(thread.forumId).slice(0, 64);
  const path = `forumThreads/${threadId}`;

  try {
    await setDoc(doc(db, 'forumThreads', threadId), {
      id: threadId,
      forumId,
      title: thread.title.trim().slice(0, 140),
      content: (content.trim() || thread.title.trim()).slice(0, 10000),
      authorId: user.uid,
      authorUsername: sanitizeUsername(thread.authorUsername || user.displayName || 'jucator'),
      prefix: (thread.prefix || '').slice(0, 30),
      status: 'open',
      isPublic: true,
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
