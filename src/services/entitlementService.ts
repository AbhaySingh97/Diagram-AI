/**
 * entitlementService.ts (Firestore-Backed Entitlement & Security Engine)
 * - Restricts each Gmail ID to exactly one 24-hour Free Trial permanently stored in Firestore.
 * - Restricts Paid Subscriptions strictly to the specific Google Account that purchased it.
 * - Prevents multi-account leakage across the same computer/browser.
 */

import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getFirebaseDb } from './firebase';
import { apiRequest, getStoredToken } from './apiClient';

export type PlanType = 'TRIAL' | 'BASIC' | 'ENGINEER' | 'PREMIUM' | 'TRIAL_EXPIRED';

export interface PlanEntitlements {
  plan: PlanType;
  allowed_llm_providers: string[];
  local_models_enabled: boolean;
  import_enabled: boolean;
  export_enabled: boolean;
  drawio_enabled: boolean;
  pdf_upload_enabled: boolean;
  word_upload_enabled: boolean;
  cloud_storage_enabled: boolean;
  advanced_features_enabled: boolean;
  monthly_usage_limit: number;
  file_size_limit_mb: number;
  storage_limit_mb: number;
  price_inr: number;
}

export interface UserEntitlementRecord {
  plan: PlanType;
  isPaid: boolean;
  isTrial: boolean;
  isExpired: boolean;
  trialExpiresAt?: number;
  trialRemainingMs?: number;
  email: string;
  userId: string;
  features: PlanEntitlements;
}

const ALL_PROVIDERS = ['groq', 'google', 'gemini', 'openrouter', 'lmstudio', 'ollama', 'openai', 'anthropic', 'mock'];

export const PLAN_CONFIGS: Record<PlanType, PlanEntitlements> = {
  TRIAL: {
    plan: 'TRIAL',
    allowed_llm_providers: ALL_PROVIDERS,
    local_models_enabled: true,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: true,
    word_upload_enabled: true,
    cloud_storage_enabled: true,
    advanced_features_enabled: true,
    monthly_usage_limit: 10000,
    file_size_limit_mb: 50,
    storage_limit_mb: 1024,
    price_inr: 0
  },
  TRIAL_EXPIRED: {
    plan: 'TRIAL_EXPIRED',
    allowed_llm_providers: ALL_PROVIDERS,
    local_models_enabled: true,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: true,
    word_upload_enabled: true,
    cloud_storage_enabled: true,
    advanced_features_enabled: true,
    monthly_usage_limit: 10000,
    file_size_limit_mb: 50,
    storage_limit_mb: 1024,
    price_inr: 0
  },
  BASIC: {
    plan: 'BASIC',
    allowed_llm_providers: ALL_PROVIDERS,
    local_models_enabled: true,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: true,
    word_upload_enabled: true,
    cloud_storage_enabled: true,
    advanced_features_enabled: true,
    monthly_usage_limit: 10000,
    file_size_limit_mb: 50,
    storage_limit_mb: 1024,
    price_inr: 79
  },
  ENGINEER: {
    plan: 'ENGINEER',
    allowed_llm_providers: ALL_PROVIDERS,
    local_models_enabled: true,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: true,
    word_upload_enabled: true,
    cloud_storage_enabled: true,
    advanced_features_enabled: true,
    monthly_usage_limit: 10000,
    file_size_limit_mb: 50,
    storage_limit_mb: 1024,
    price_inr: 99
  },
  PREMIUM: {
    plan: 'PREMIUM',
    allowed_llm_providers: ALL_PROVIDERS,
    local_models_enabled: true,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: true,
    word_upload_enabled: true,
    cloud_storage_enabled: true,
    advanced_features_enabled: true,
    monthly_usage_limit: 10000,
    file_size_limit_mb: 50,
    storage_limit_mb: 1024,
    price_inr: 149
  }
};

export function parseTimestampMs(value: any): number {
  if (!value) return 0;
  if (typeof value === 'number') {
    // If it's in seconds (10 digits), convert to milliseconds
    return value < 10000000000 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!isNaN(parsed)) return parsed;
    const num = Number(value);
    if (!isNaN(num)) return num < 10000000000 ? num * 1000 : num;
  }
  if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') return value.toMillis();
    if (typeof value.toDate === 'function') return value.toDate().getTime();
    if (typeof value.seconds === 'number') return value.seconds * 1000;
    if (value instanceof Date) return value.getTime();
  }
  return 0;
}

// In-memory entitlement cache indexed by User UID to prevent cross-account leak
const userEntitlementMemory: Record<string, UserEntitlementRecord> = {};

export function getEffectiveEntitlements(plan?: PlanType): PlanEntitlements {
  const targetPlan = plan || 'TRIAL';
  return PLAN_CONFIGS[targetPlan] || PLAN_CONFIGS.TRIAL;
}

/**
 * Resolves the authenticated user's entitlement and enforces the 24-hour trial strictly via Firestore.
 */
export async function resolveUserEntitlement(user: User | null): Promise<UserEntitlementRecord> {
  const now = Date.now();
  const TRIAL_DURATION_MS = 24 * 60 * 60 * 1000; // Exactly 24 Hours

  // 1. Authoritative Backend Check (If user has backend JWT token)
  const token = getStoredToken();
  if (token) {
    try {
      const backendSub = await apiRequest<any>('/subscription/me');
      if (backendSub && backendSub.plan) {
        const plan = (backendSub.plan as PlanType) || 'TRIAL';
        const isPaid = plan === 'BASIC' || plan === 'ENGINEER' || plan === 'PREMIUM';
        const isExpired = Boolean(backendSub.trial_expired && !isPaid);
        const trialExpiresAt = backendSub.trial_expires_at ? new Date(backendSub.trial_expires_at).getTime() : undefined;
        const trialRemainingMs = backendSub.trial_remaining_ms || 0;

        const record: UserEntitlementRecord = {
          plan: isExpired ? 'TRIAL_EXPIRED' : plan,
          isPaid,
          isTrial: plan === 'TRIAL',
          isExpired,
          trialExpiresAt,
          trialRemainingMs,
          email: backendSub.email || (user?.email || ''),
          userId: backendSub.user_id || (user?.uid || ''),
          features: PLAN_CONFIGS[isExpired ? 'TRIAL_EXPIRED' : plan] || PLAN_CONFIGS.TRIAL
        };
        if (record.userId) {
          userEntitlementMemory[record.userId] = record;
        }
        return record;
      }
    } catch {
      // Backend not reached or unauthenticated - proceed to Firestore / local evaluation
    }
  }

  if (!user) {
    // For anonymous/unauthenticated users, track single device 24-hour trial via localStorage
    let deviceTrialStart = 0;
    try {
      const stored = localStorage.getItem('diagramai_device_trial_start');
      if (stored) {
        deviceTrialStart = parseTimestampMs(stored);
      } else {
        deviceTrialStart = now;
        localStorage.setItem('diagramai_device_trial_start', String(now));
      }
    } catch {
      deviceTrialStart = now;
    }

    const trialExpiresAt = (deviceTrialStart || now) + TRIAL_DURATION_MS;
    const isExpired = now >= trialExpiresAt;

    if (isExpired) {
      return {
        plan: 'TRIAL_EXPIRED',
        isPaid: false,
        isTrial: true,
        isExpired: true,
        trialExpiresAt,
        trialRemainingMs: 0,
        email: '',
        userId: '',
        features: PLAN_CONFIGS.TRIAL_EXPIRED
      };
    }

    return {
      plan: 'TRIAL',
      isPaid: false,
      isTrial: true,
      isExpired: false,
      trialExpiresAt,
      trialRemainingMs: Math.max(0, trialExpiresAt - now),
      email: '',
      userId: '',
      features: PLAN_CONFIGS.TRIAL
    };
  }

  const userId = user.uid;
  const rawEmail = user.email || '';
  const email = rawEmail.toLowerCase().trim();

  // If email is empty, fallback to UID
  const emailKey = email || userId;
  const db = getFirebaseDb();

  if (!db) {
    // If DB is offline, check local fallback
    let localStart = 0;
    try {
      const stored = localStorage.getItem(`diagramai_trial_start_${emailKey}`);
      if (stored) localStart = parseTimestampMs(stored);
      else {
        localStart = now;
        localStorage.setItem(`diagramai_trial_start_${emailKey}`, String(now));
      }
    } catch {
      localStart = now;
    }
    const trialExpiresAt = (localStart || now) + TRIAL_DURATION_MS;
    const isExpired = now >= trialExpiresAt;

    return {
      plan: isExpired ? 'TRIAL_EXPIRED' : 'TRIAL',
      isPaid: false,
      isTrial: true,
      isExpired,
      trialExpiresAt,
      trialRemainingMs: Math.max(0, trialExpiresAt - now),
      email,
      userId,
      features: isExpired ? PLAN_CONFIGS.TRIAL_EXPIRED : PLAN_CONFIGS.TRIAL
    };
  }

  try {
    // 1. Check if user has an active PAID subscription in Firestore
    const userDocRef = doc(db, 'users', userId);
    let userData: any = null;
    try {
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        userData = userSnap.data();
        if (userData.isPaid === true && userData.status === 'ACTIVE' && userData.plan && userData.plan !== 'TRIAL') {
          const paidPlan = userData.plan as PlanType;
          const record: UserEntitlementRecord = {
            plan: paidPlan,
            isPaid: true,
            isTrial: false,
            isExpired: false,
            email,
            userId,
            features: PLAN_CONFIGS[paidPlan] || PLAN_CONFIGS.BASIC
          };
          userEntitlementMemory[userId] = record;
          return record;
        }
      }
    } catch (e) {
      console.warn('Could not read users doc:', e);
    }

    // Also check subscription collection by email
    try {
      const subDocRef = doc(db, 'subscriptions', emailKey);
      const subSnap = await getDoc(subDocRef);

      if (subSnap.exists()) {
        const subData = subSnap.data();
        if (subData.isPaid === true && subData.status === 'ACTIVE' && subData.plan && subData.plan !== 'TRIAL') {
          const paidPlan = subData.plan as PlanType;
          const record: UserEntitlementRecord = {
            plan: paidPlan,
            isPaid: true,
            isTrial: false,
            isExpired: false,
            email,
            userId,
            features: PLAN_CONFIGS[paidPlan] || PLAN_CONFIGS.BASIC
          };
          userEntitlementMemory[userId] = record;
          return record;
        }
      }
    } catch (e) {
      console.warn('Could not read subscriptions doc:', e);
    }

    // 2. No Paid Subscription — Check Permanent 24-Hour Free Trial in Firestore
    let trialData: any = null;
    let trialDocRef: any = null;

    // Check trials/{emailKey} first
    try {
      trialDocRef = doc(db, 'trials', emailKey);
      const trialSnap = await getDoc(trialDocRef);
      if (trialSnap.exists()) {
        trialData = trialSnap.data();
      }
    } catch (e) {
      console.warn('Could not read trials collection (permission rule), checking users/{userId}:', e);
    }

    // Fallback: check users/{userId} trial data
    if (!trialData && userData && (userData.trialStartedAt || userData.trialExpiresAt)) {
      trialData = {
        trialStartedAt: userData.trialStartedAt,
        trialExpiresAt: userData.trialExpiresAt,
        isExpired: userData.isExpired,
        trialUsed: true
      };
    }

    // Also check localStorage fallback for trial start timestamp
    let localSavedStart = 0;
    try {
      const stored = localStorage.getItem(`diagramai_trial_start_${emailKey}`);
      if (stored) localSavedStart = parseTimestampMs(stored);
    } catch {}

    if (!trialData && !localSavedStart) {
      // First time this Gmail ID has ever logged in — Start 24-Hour Trial
      const expiresAt = now + TRIAL_DURATION_MS;
      
      try {
        if (trialDocRef) {
          await setDoc(trialDocRef, {
            email: emailKey,
            userId,
            trialStartedAt: now,
            trialExpiresAt: expiresAt,
            trialUsed: true,
            isExpired: false,
            createdAt: now
          });
        }
      } catch (e) {
        console.warn('Could not write to trials collection, writing to users/{userId}:', e);
      }

      try {
        await setDoc(userDocRef, {
          email: emailKey,
          trialStartedAt: now,
          trialExpiresAt: expiresAt,
          trialUsed: true,
          isExpired: false,
          updatedAt: now
        }, { merge: true });
      } catch (e) {
        console.warn('Could not write trial to users doc:', e);
      }

      try {
        localStorage.setItem(`diagramai_trial_start_${emailKey}`, String(now));
      } catch {}

      const record: UserEntitlementRecord = {
        plan: 'TRIAL',
        isPaid: false,
        isTrial: true,
        isExpired: false,
        trialExpiresAt: expiresAt,
        trialRemainingMs: TRIAL_DURATION_MS,
        email,
        userId,
        features: PLAN_CONFIGS.TRIAL
      };
      userEntitlementMemory[userId] = record;
      return record;
    }

    // Trial record exists — accurately parse timestamps
    const startedAt = parseTimestampMs(trialData?.trialStartedAt) || parseTimestampMs(trialData?.createdAt) || localSavedStart || now;
    let trialExpiresAt = parseTimestampMs(trialData?.trialExpiresAt);
    if (!trialExpiresAt || isNaN(trialExpiresAt)) {
      trialExpiresAt = startedAt + TRIAL_DURATION_MS;
    }
    const isPastExpiry = now >= trialExpiresAt;

    if (isPastExpiry || trialData?.isExpired === true) {
      // Permanently expired
      if (!trialData?.isExpired) {
        try {
          if (trialDocRef) await setDoc(trialDocRef, { isExpired: true, expiredAt: now }, { merge: true });
        } catch {}
        try {
          await setDoc(userDocRef, { isExpired: true, expiredAt: now }, { merge: true });
        } catch {}
      }

      const record: UserEntitlementRecord = {
        plan: 'TRIAL_EXPIRED',
        isPaid: false,
        isTrial: true,
        isExpired: true,
        trialExpiresAt,
        trialRemainingMs: 0,
        email,
        userId,
        features: PLAN_CONFIGS.TRIAL_EXPIRED
      };
      userEntitlementMemory[userId] = record;
      return record;
    }

    // Trial is still currently active
    const remainingMs = Math.max(0, trialExpiresAt - now);
    const record: UserEntitlementRecord = {
      plan: 'TRIAL',
      isPaid: false,
      isTrial: true,
      isExpired: false,
      trialExpiresAt,
      trialRemainingMs: remainingMs,
      email,
      userId,
      features: PLAN_CONFIGS.TRIAL
    };
    userEntitlementMemory[userId] = record;
    return record;

  } catch (err) {
    console.error('Error resolving user entitlement:', err);
    // Strict fallback: use local storage timestamp to prevent infinite access
    let localSavedStart = 0;
    try {
      const stored = localStorage.getItem(`diagramai_trial_start_${emailKey}`);
      if (stored) localSavedStart = parseTimestampMs(stored);
      else {
        localSavedStart = now;
        localStorage.setItem(`diagramai_trial_start_${emailKey}`, String(now));
      }
    } catch {
      localSavedStart = now;
    }
    const trialExpiresAt = localSavedStart + TRIAL_DURATION_MS;
    const isExpired = now >= trialExpiresAt;

    return {
      plan: isExpired ? 'TRIAL_EXPIRED' : 'TRIAL',
      isPaid: false,
      isTrial: true,
      isExpired,
      trialExpiresAt,
      trialRemainingMs: Math.max(0, trialExpiresAt - now),
      email,
      userId,
      features: isExpired ? PLAN_CONFIGS.TRIAL_EXPIRED : PLAN_CONFIGS.TRIAL
    };
  }
}

/**
 * Saves paid subscription permanently in Firestore tied specifically to this User UID & Gmail ID.
 */
export async function saveUserPaidSubscription(
  user: User,
  plan: 'BASIC' | 'ENGINEER' | 'PREMIUM',
  paymentDetails?: any
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !user) return false;

  const userId = user.uid;
  const rawEmail = user.email || '';
  const email = rawEmail.toLowerCase().trim() || userId;
  const now = Date.now();
  const expiresAt = now + (30 * 24 * 60 * 60 * 1000); // 30 Days

  try {
    // 1. Save to users/{userId}
    await setDoc(doc(db, 'users', userId), {
      email,
      plan,
      status: 'ACTIVE',
      isPaid: true,
      purchasedAt: now,
      expiresAt,
      paymentDetails: paymentDetails || {},
      updatedAt: now
    }, { merge: true });

    // 2. Save to subscriptions/{email}
    await setDoc(doc(db, 'subscriptions', email), {
      userId,
      email,
      plan,
      status: 'ACTIVE',
      isPaid: true,
      purchasedAt: now,
      expiresAt,
      paymentDetails: paymentDetails || {},
      updatedAt: now
    }, { merge: true });

    // Update in-memory record
    userEntitlementMemory[userId] = {
      plan,
      isPaid: true,
      isTrial: false,
      isExpired: false,
      email,
      userId,
      features: PLAN_CONFIGS[plan]
    };

    return true;
  } catch (err) {
    console.error('Error saving paid subscription to Firestore:', err);
    return false;
  }
}

/**
 * Resets test plans to clean trial or expires trial on demand.
 */
export async function resetTestPlanToTrial(user: User, expireNow: boolean = false): Promise<void> {
  const db = getFirebaseDb();
  if (!db || !user) return;
  const userId = user.uid;
  const email = (user.email || '').toLowerCase().trim() || userId;
  const now = Date.now();

  try {
    await setDoc(doc(db, 'users', userId), {
      isPaid: false,
      status: expireNow ? 'EXPIRED' : 'ACTIVE',
      plan: expireNow ? 'TRIAL_EXPIRED' : 'TRIAL',
      updatedAt: now
    }, { merge: true });

    await setDoc(doc(db, 'subscriptions', email), {
      isPaid: false,
      status: expireNow ? 'EXPIRED' : 'ACTIVE',
      plan: expireNow ? 'TRIAL_EXPIRED' : 'TRIAL',
      updatedAt: now
    }, { merge: true });

    if (expireNow) {
      await setDoc(doc(db, 'trials', email), {
        email,
        userId,
        isExpired: true,
        trialExpiresAt: now - 1000,
        expiredAt: now
      }, { merge: true });
    }
  } catch (err) {
    console.error('Failed to reset test plan in Firestore:', err);
  }
}

/**
 * Clears cached user state on sign out so the next account does not inherit any permissions.
 */
export function clearEntitlementCache(): void {
  for (const key in userEntitlementMemory) {
    delete userEntitlementMemory[key];
  }
  try {
    localStorage.removeItem('diagramai_active_plan');
  } catch {}
}

export function getActivePlan(userId?: string): PlanType {
  if (userId && userEntitlementMemory[userId]) {
    return userEntitlementMemory[userId].plan;
  }
  return 'TRIAL';
}

export function setActivePlan(plan: PlanType, userId?: string): void {
  if (userId && userEntitlementMemory[userId]) {
    userEntitlementMemory[userId].plan = plan;
  }
}

