import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser
} from 'firebase/auth';
import { getFirebaseAuth, googleProvider, initializeFirebaseServices } from './firebase';
import { clearEntitlementCache } from './entitlementService';
import {
  apiRequest,
  getStoredToken,
  setStoredTokens,
  clearStoredTokens
} from './apiClient';

export interface AppUser {
  uid: string;
  id?: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified?: boolean;
  role?: string;
  createdAt?: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  resource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadataJson?: string | null;
  createdAt: string;
}

export interface PaymentInvoiceItem {
  id: string;
  userId: string;
  razorpayPaymentId: string;
  razorpaySubscriptionId?: string | null;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface SubscriptionDetails {
  user_id: string;
  email: string;
  plan: 'TRIAL' | 'BASIC' | 'ENGINEER' | 'PREMIUM';
  status: 'ACTIVE' | 'HALTED' | 'CANCELLED' | 'EXPIRED';
  is_active: boolean;
  trial_expired: boolean;
  trial_started_at?: string | null;
  trial_expires_at?: string | null;
  trial_remaining_ms?: number;
  trial_remaining_hours?: number;
  renewal_date?: string | null;
  cancellation_date?: string | null;
  features?: any;
  reason?: string | null;
}

type AuthSubscriber = (user: AppUser | null, isConfigured: boolean) => void;
const subscribers: Set<AuthSubscriber> = new Set();
let currentAuthUser: AppUser | null = null;
let isInitialized = false;

function notifySubscribers(user: AppUser | null, isConfigured = true) {
  currentAuthUser = user;
  subscribers.forEach((cb) => cb(user, isConfigured));
}

// Helper to convert backend User to unified AppUser
function backendUserToAppUser(bUser: any): AppUser {
  return {
    uid: bUser.id,
    id: bUser.id,
    email: bUser.email,
    displayName: bUser.name || bUser.email?.split('@')[0] || 'User',
    photoURL: bUser.avatarUrl || null,
    emailVerified: Boolean(bUser.isEmailVerified),
    role: bUser.role || 'USER',
    createdAt: bUser.createdAt
  };
}

// Helper to convert Firebase user to AppUser
function firebaseUserToAppUser(fUser: FirebaseUser): AppUser {
  return {
    uid: fUser.uid,
    id: fUser.uid,
    email: fUser.email,
    displayName: fUser.displayName || fUser.email?.split('@')[0] || 'User',
    photoURL: fUser.photoURL,
    emailVerified: fUser.emailVerified,
    role: 'USER'
  };
}

/**
 * Initialize and verify existing session from localStorage / backend JWT
 */
export async function initializeAuthSession(): Promise<AppUser | null> {
  const token = getStoredToken();
  if (token) {
    try {
      const response = await apiRequest<{ user: any }>('/auth/me');
      if (response && response.user) {
        const appUser = backendUserToAppUser(response.user);
        localStorage.setItem('diagramai_user_session', JSON.stringify(appUser));
        notifySubscribers(appUser, true);
        return appUser;
      }
    } catch (err: any) {
      console.warn('Backend JWT validation failed, checking refresh token or clearing:', err);
      // Attempt refresh
      const refreshToken = localStorage.getItem('diagramai_refresh_token');
      if (refreshToken) {
        try {
          const refreshRes = await apiRequest<{ accessToken: string }>('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ refreshToken })
          });
          if (refreshRes && refreshRes.accessToken) {
            setStoredTokens(refreshRes.accessToken, refreshToken);
            const userRes = await apiRequest<{ user: any }>('/auth/me');
            const appUser = backendUserToAppUser(userRes.user);
            notifySubscribers(appUser, true);
            return appUser;
          }
        } catch (rfErr) {
          clearStoredTokens();
          localStorage.removeItem('diagramai_user_session');
        }
      } else {
        clearStoredTokens();
        localStorage.removeItem('diagramai_user_session');
      }
    }
  }

  // Fallback to local stored session if offline
  const cached = localStorage.getItem('diagramai_user_session');
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      notifySubscribers(parsed, true);
      return parsed;
    } catch {}
  }

  return null;
}

/**
 * Register with Email and Password
 */
export async function registerWithEmail(
  email: string,
  password: string,
  name?: string
): Promise<{ user: AppUser | null; error?: string }> {
  try {
    const res = await apiRequest<{
      user: any;
      accessToken: string;
      refreshToken: string;
      message: string;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name })
    });

    if (res.accessToken) {
      setStoredTokens(res.accessToken, res.refreshToken);
      const appUser = backendUserToAppUser(res.user);
      localStorage.setItem('diagramai_user_session', JSON.stringify(appUser));
      clearEntitlementCache();
      notifySubscribers(appUser, true);
      return { user: appUser };
    }

    return { user: null, error: 'Registration succeeded but no token received.' };
  } catch (err: any) {
    return { user: null, error: err.message || 'Registration failed.' };
  }
}

/**
 * Sign in with Email and Password
 */
export async function loginWithEmail(
  email: string,
  password: string
): Promise<{ user: AppUser | null; error?: string }> {
  try {
    const res = await apiRequest<{
      user: any;
      accessToken: string;
      refreshToken: string;
      message: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (res.accessToken) {
      setStoredTokens(res.accessToken, res.refreshToken);
      const appUser = backendUserToAppUser(res.user);
      localStorage.setItem('diagramai_user_session', JSON.stringify(appUser));
      clearEntitlementCache();
      notifySubscribers(appUser, true);
      return { user: appUser };
    }

    return { user: null, error: 'Login succeeded but no token received.' };
  } catch (err: any) {
    return { user: null, error: err.message || 'Invalid email or password.' };
  }
}

/**
 * Sign in with Google (Firebase SSO + Backend Database Sync)
 */
export async function loginWithGoogle(): Promise<{ user: AppUser | null; error?: string }> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return {
      user: null,
      error: 'Google authentication service is not initialized.'
    };
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    const fUser = result.user;

    // Sync with backend SQLite database to obtain backend JWT & entitlement
    try {
      const idToken = await fUser.getIdToken();
      const syncRes = await apiRequest<{
        user: any;
        accessToken: string;
        refreshToken: string;
      }>('/auth/google-sync', {
        method: 'POST',
        body: JSON.stringify({
          idToken,
          email: fUser.email,
          name: fUser.displayName,
          avatarUrl: fUser.photoURL
        })
      });

      if (syncRes && syncRes.accessToken) {
        setStoredTokens(syncRes.accessToken, syncRes.refreshToken);
        const appUser = backendUserToAppUser(syncRes.user);
        localStorage.setItem('diagramai_user_session', JSON.stringify(appUser));
        clearEntitlementCache();
        notifySubscribers(appUser, true);
        return { user: appUser };
      }
    } catch (syncErr) {
      console.warn('Backend sync warning, continuing with client session:', syncErr);
    }

    const appUser = firebaseUserToAppUser(fUser);
    localStorage.setItem('diagramai_user_session', JSON.stringify(appUser));
    clearEntitlementCache();
    notifySubscribers(appUser, true);
    return { user: appUser };
  } catch (err: any) {
    console.error('Google Sign-In Error:', err);
    let message = err.message || 'Failed to sign in with Google.';
    if (err.code === 'auth/popup-closed-by-user') {
      message = 'Sign-in window was closed.';
    } else if (err.code === 'auth/cancelled-popup-request') {
      message = 'Sign-in was cancelled.';
    } else if (err.code === 'auth/network-request-failed') {
      message = 'Network error during Google sign-in. Please check your internet connection.';
    }
    return { user: null, error: message };
  }
}

/**
 * Update Profile (Name & Avatar)
 */
export async function updateUserProfile(
  name?: string,
  avatarUrl?: string
): Promise<{ success: boolean; user?: AppUser; error?: string }> {
  try {
    const res = await apiRequest<{ message: string; user: any }>('/auth/update-profile', {
      method: 'POST',
      body: JSON.stringify({ name, avatarUrl })
    });

    const appUser = backendUserToAppUser(res.user);
    localStorage.setItem('diagramai_user_session', JSON.stringify(appUser));
    notifySubscribers(appUser, true);
    return { success: true, user: appUser };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update profile.' };
  }
}

/**
 * Change Password
 */
export async function changeUserPassword(
  oldPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await apiRequest('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword })
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to change password.' };
  }
}

/**
 * Request Password Reset Token
 */
export async function requestPasswordReset(
  email: string
): Promise<{ success: boolean; message: string; resetToken?: string; error?: string }> {
  try {
    const res = await apiRequest<{ message: string; resetToken?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
    return { success: true, message: res.message, resetToken: res.resetToken };
  } catch (err: any) {
    return { success: false, message: '', error: err.message || 'Failed to request password reset.' };
  }
}

/**
 * Reset Password using Token
 */
export async function confirmPasswordReset(
  email: string,
  token: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, token, newPassword })
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to reset password.' };
  }
}

/**
 * Fetch User Activity & Security Audit Logs
 */
export async function fetchUserAuditLogs(): Promise<AuditLogItem[]> {
  try {
    return await apiRequest<AuditLogItem[]>('/auth/audit-logs');
  } catch (err) {
    console.warn('Could not fetch audit logs:', err);
    return [];
  }
}

/**
 * Fetch User Subscription & Trial Info
 */
export async function fetchSubscriptionDetails(): Promise<SubscriptionDetails | null> {
  try {
    return await apiRequest<SubscriptionDetails>('/subscription/me');
  } catch (err) {
    console.warn('Could not fetch subscription details:', err);
    return null;
  }
}

/**
 * Fetch Billing Payment History
 */
export async function fetchPaymentHistory(): Promise<PaymentInvoiceItem[]> {
  try {
    return await apiRequest<PaymentInvoiceItem[]>('/billing/payments');
  } catch (err) {
    console.warn('Could not fetch payment history:', err);
    return [];
  }
}

/**
 * Cancel Active Paid Subscription
 */
export async function cancelUserSubscription(): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const res = await apiRequest<{ message: string; expiryDate: string }>('/billing/cancel-subscription', {
      method: 'POST'
    });
    return { success: true, message: res.message };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to cancel subscription.' };
  }
}

/**
 * Sign Out
 */
export async function logoutUser(): Promise<{ success: boolean; error?: string }> {
  clearStoredTokens();
  localStorage.removeItem('diagramai_user_session');
  clearEntitlementCache();

  const auth = getFirebaseAuth();
  if (auth) {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Firebase sign-out warning:', err);
    }
  }

  notifySubscribers(null, true);
  return { success: true };
}

/**
 * Get currently logged-in user synchronously
 */
export function getCurrentAuthUser(): AppUser | null {
  return currentAuthUser;
}

/**
 * Subscribe to Authentication State
 */
export function subscribeToAuth(callback: (user: any | null, isConfigured: boolean) => void): () => void {
  subscribers.add(callback);

  // Deliver current cached state immediately
  if (currentAuthUser) {
    callback(currentAuthUser, true);
  }

  // Initialize once
  if (!isInitialized) {
    isInitialized = true;
    initializeAuthSession().then((user) => {
      if (user) {
        callback(user, true);
      }
    });

    const { auth, isConfigured } = initializeFirebaseServices();
    if (auth && isConfigured) {
      onAuthStateChanged(auth, async (fUser) => {
        if (fUser) {
          const appUser = firebaseUserToAppUser(fUser);
          notifySubscribers(appUser, true);
        } else if (!getStoredToken()) {
          notifySubscribers(null, true);
        }
      });
    }
  }

  return () => {
    subscribers.delete(callback);
  };
}
