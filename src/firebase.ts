'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '').trim();
const projectId = (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '').trim();
const authDomain = (process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '').trim();
const storageBucket = (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '').trim();
const messagingSenderId = (process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '').trim();
const appId = (process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '').trim();
const firestoreDatabaseId = (
  process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID || '(default)'
).trim();
const measurementId = (process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '').trim();

export const isFirebaseConfigured = Boolean(
  apiKey &&
    projectId &&
    apiKey !== 'YOUR_FIREBASE_API_KEY' &&
    projectId !== 'your-project-id'
);

const firebaseConfig = isFirebaseConfigured
  ? {
      apiKey,
      authDomain,
      projectId,
      storageBucket,
      messagingSenderId,
      appId,
      ...(measurementId ? { measurementId } : {}),
    }
  : {
      apiKey: 'demo-unconfigured-key',
      authDomain: 'demo-cs-romania.firebaseapp.com',
      projectId: 'demo-cs-romania',
      storageBucket: 'demo-cs-romania.firebasestorage.app',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:0000000000000000000000',
    };

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Always pass configured firestoreDatabaseId explicitly when provided
export const db =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = (
  process.env.NEXT_PUBLIC_BOOTSTRAPPED_ADMIN_EMAIL || ''
).trim();
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firestoreDatabaseId;

async function testConnection() {
  if (!isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  testConnection();
}
