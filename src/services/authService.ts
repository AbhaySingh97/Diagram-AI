import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User
} from 'firebase/auth';
import { getFirebaseAuth, googleProvider, initializeFirebaseServices } from './firebase';
import { clearEntitlementCache } from './entitlementService';

export interface AuthState {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  error: string | null;
}

export async function loginWithGoogle(): Promise<{ user: User | null; error?: string }> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return {
      user: null,
      error: 'Firebase is not configured. Please enter your Firebase project credentials in Settings.'
    };
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return { user: result.user };
  } catch (err: any) {
    console.error('Google Sign-In Error:', err);
    let message = err.message || 'Failed to sign in with Google.';
    if (err.code === 'auth/popup-closed-by-user') {
      message = 'Sign-in window was closed.';
    } else if (err.code === 'auth/cancelled-popup-request') {
      message = 'Sign-in was cancelled.';
    } else if (err.code === 'auth/network-request-failed') {
      message = 'Network error during Google sign-in. Please check your internet connection.';
    } else if (err.code === 'auth/configuration-not-found' || err.code === 'auth/invalid-api-key') {
      message = 'Invalid Firebase configuration. Please verify your Firebase project settings.';
    }
    return { user: null, error: message };
  }
}

export async function logoutUser(): Promise<{ success: boolean; error?: string }> {
  const auth = getFirebaseAuth();
  clearEntitlementCache();
  if (!auth) return { success: true };

  try {
    await signOut(auth);
    return { success: true };
  } catch (err: any) {
    console.error('Sign Out Error:', err);
    return { success: false, error: err.message || 'Failed to sign out.' };
  }
}

export function subscribeToAuth(callback: (user: User | null, isConfigured: boolean) => void): () => void {
  const { auth, isConfigured } = initializeFirebaseServices();
  if (!auth || !isConfigured) {
    callback(null, false);
    return () => {};
  }

  return onAuthStateChanged(auth, (user) => {
    callback(user, true);
  });
}
