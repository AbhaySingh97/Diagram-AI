import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const DEFAULT_FIREBASE_CONFIG: FirebaseConfig = {
  apiKey: "AIzaSyAnB7CysMi0PGi4bsBc3WDZzOTWmTkH024",
  authDomain: "diagram-ai-13572.firebaseapp.com",
  projectId: "diagram-ai-13572",
  storageBucket: "diagram-ai-13572.firebasestorage.app",
  messagingSenderId: "1006379584771",
  appId: "1:1006379584771:web:d526257bb5ffdba230ed36"
};

// Read from Vite environment variables first, then fallback to default project config
export function getStoredFirebaseConfig(): FirebaseConfig {
  const envApiKey = (import.meta as any).env?.VITE_FIREBASE_API_KEY || '';
  const envProjectId = (import.meta as any).env?.VITE_FIREBASE_PROJECT_ID || '';

  if (envApiKey && envProjectId) {
    return {
      apiKey: envApiKey,
      authDomain: (import.meta as any).env?.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_FIREBASE_CONFIG.authDomain,
      projectId: envProjectId,
      storageBucket: (import.meta as any).env?.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT_FIREBASE_CONFIG.storageBucket,
      messagingSenderId: (import.meta as any).env?.VITE_FIREBASE_MESSAGING_SENDER_ID || DEFAULT_FIREBASE_CONFIG.messagingSenderId,
      appId: (import.meta as any).env?.VITE_FIREBASE_APP_ID || DEFAULT_FIREBASE_CONFIG.appId
    };
  }

  return DEFAULT_FIREBASE_CONFIG;
}

export function saveFirebaseConfig(config: FirebaseConfig): void {
  try {
    localStorage.setItem('diagramai_firebase_config', JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save Firebase config:', e);
  }
}

let firebaseApp: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let firestoreInstance: Firestore | null = null;

export function initializeFirebaseServices(): {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  isConfigured: boolean;
} {
  const config = getStoredFirebaseConfig();

  if (!config.apiKey || !config.projectId) {
    return {
      app: null,
      auth: null,
      db: null,
      isConfigured: false
    };
  }

  try {
    if (getApps().length === 0) {
      firebaseApp = initializeApp(config);
    } else {
      firebaseApp = getApp();
    }

    authInstance = getAuth(firebaseApp);
    firestoreInstance = getFirestore(firebaseApp);

    return {
      app: firebaseApp,
      auth: authInstance,
      db: firestoreInstance,
      isConfigured: true
    };
  } catch (err) {
    console.warn('Firebase initialization error:', err);
    return {
      app: null,
      auth: null,
      db: null,
      isConfigured: false
    };
  }
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export function getFirebaseAuth(): Auth | null {
  if (!authInstance) {
    const { auth } = initializeFirebaseServices();
    return auth;
  }
  return authInstance;
}

export function getFirebaseDb(): Firestore | null {
  if (!firestoreInstance) {
    const { db } = initializeFirebaseServices();
    return db;
  }
  return firestoreInstance;
}
