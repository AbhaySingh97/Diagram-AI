export type PlanType = 'TRIAL' | 'BASIC' | 'ENGINEER' | 'PREMIUM';
export type SubscriptionStatus = 'ACTIVE' | 'HALTED' | 'CANCELLED' | 'EXPIRED';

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

export const PLAN_CONFIGS: Record<PlanType, PlanEntitlements> = {
  TRIAL: {
    plan: 'TRIAL',
    allowed_llm_providers: ['groq'],
    local_models_enabled: false,
    import_enabled: false,
    export_enabled: false,
    drawio_enabled: false,
    pdf_upload_enabled: false,
    word_upload_enabled: false,
    cloud_storage_enabled: false,
    advanced_features_enabled: false,
    monthly_usage_limit: 20,
    file_size_limit_mb: 1,
    storage_limit_mb: 0,
    price_inr: 0
  },
  BASIC: {
    plan: 'BASIC',
    allowed_llm_providers: ['groq', 'google', 'openrouter'],
    local_models_enabled: false,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: false,
    word_upload_enabled: false,
    cloud_storage_enabled: false,
    advanced_features_enabled: false,
    monthly_usage_limit: 500,
    file_size_limit_mb: 5,
    storage_limit_mb: 0,
    price_inr: 79
  },
  ENGINEER: {
    plan: 'ENGINEER',
    allowed_llm_providers: ['groq', 'google', 'openrouter', 'lmstudio', 'ollama'],
    local_models_enabled: true,
    import_enabled: true,
    export_enabled: true,
    drawio_enabled: true,
    pdf_upload_enabled: false,
    word_upload_enabled: false,
    cloud_storage_enabled: false,
    advanced_features_enabled: false,
    monthly_usage_limit: 2000,
    file_size_limit_mb: 10,
    storage_limit_mb: 0,
    price_inr: 99
  },
  PREMIUM: {
    plan: 'PREMIUM',
    allowed_llm_providers: ['groq', 'google', 'openrouter', 'lmstudio', 'ollama'],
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
    storage_limit_mb: 1024, // 1 GB
    price_inr: 149
  }
};

export interface EvaluatedUserEntitlement {
  plan: PlanType;
  status: SubscriptionStatus;
  is_active: boolean;
  trial_expired: boolean;
  trial_expires_at?: Date | null;
  entitlements: PlanEntitlements;
  reason?: string;
}

/**
 * Calculates effective user entitlements based on subscription & trial server records.
 */
export function evaluateUserEntitlement(
  subscription: {
    plan: string;
    status: string;
    expiryDate?: Date | null;
  } | null,
  trialRecord: {
    trialStartedAt: Date;
    trialExpiresAt: Date;
    trialUsed: boolean;
  } | null
): EvaluatedUserEntitlement {
  const now = new Date();

  // 1. If active paid subscription exists
  if (subscription && subscription.status === 'ACTIVE' && subscription.plan !== 'TRIAL') {
    const rawPlan = subscription.plan.toUpperCase() as PlanType;
    const plan = PLAN_CONFIGS[rawPlan] ? rawPlan : 'BASIC';
    
    // Check if subscription has expired
    if (subscription.expiryDate && new Date(subscription.expiryDate) < now) {
      return {
        plan,
        status: 'EXPIRED',
        is_active: false,
        trial_expired: true,
        entitlements: {
          ...PLAN_CONFIGS.TRIAL,
          monthly_usage_limit: 0
        },
        reason: 'Subscription expired. Please renew your plan.'
      };
    }

    return {
      plan,
      status: 'ACTIVE',
      is_active: true,
      trial_expired: false,
      entitlements: PLAN_CONFIGS[plan]
    };
  }

  // 2. Evaluate Free Trial (24 Hours)
  if (trialRecord) {
    const expiresAt = new Date(trialRecord.trialExpiresAt);
    if (now > expiresAt) {
      return {
        plan: 'TRIAL',
        status: 'EXPIRED',
        is_active: false,
        trial_expired: true,
        trial_expires_at: expiresAt,
        entitlements: {
          ...PLAN_CONFIGS.TRIAL,
          monthly_usage_limit: 0, // 0 requests allowed after trial expiry
          allowed_llm_providers: []
        },
        reason: 'Free Trial expired after 24 hours. Please upgrade to a paid plan.'
      };
    }

    return {
      plan: 'TRIAL',
      status: 'ACTIVE',
      is_active: true,
      trial_expired: false,
      trial_expires_at: expiresAt,
      entitlements: PLAN_CONFIGS.TRIAL
    };
  }

  // 3. Fallback: Expired / No trial
  return {
    plan: 'TRIAL',
    status: 'EXPIRED',
    is_active: false,
    trial_expired: true,
    entitlements: {
      ...PLAN_CONFIGS.TRIAL,
      monthly_usage_limit: 0,
      allowed_llm_providers: []
    },
    reason: 'No active plan or trial. Please subscribe.'
  };
}

export function isProviderAllowed(entitlement: EvaluatedUserEntitlement, provider: string): boolean {
  if (!entitlement.is_active) return false;
  const normalized = provider.toLowerCase();
  return entitlement.entitlements.allowed_llm_providers.includes(normalized);
}

export function isFeatureAllowed(entitlement: EvaluatedUserEntitlement, feature: keyof PlanEntitlements): boolean {
  if (!entitlement.is_active) return false;
  const val = entitlement.entitlements[feature];
  return Boolean(val);
}
