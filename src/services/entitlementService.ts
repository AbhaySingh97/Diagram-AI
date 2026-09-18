/**
 * entitlementService.ts (Frontend Entitlement Engine)
 * Defines the client-side permission matrix matching backend rules.
 */

export type PlanType = 'TRIAL' | 'BASIC' | 'ENGINEER' | 'PREMIUM';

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
    allowed_llm_providers: ['groq', 'google', 'openrouter', 'lmstudio', 'ollama', 'openai', 'anthropic'],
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

export function getActivePlan(): PlanType {
  try {
    const saved = localStorage.getItem('diagramai_active_plan');
    if (saved && (saved === 'TRIAL' || saved === 'BASIC' || saved === 'ENGINEER' || saved === 'PREMIUM')) {
      return saved as PlanType;
    }
  } catch {}
  return 'TRIAL';
}

export function setActivePlan(plan: PlanType): void {
  try {
    localStorage.setItem('diagramai_active_plan', plan);
  } catch {}
}

export function getEffectiveEntitlements(plan?: PlanType): PlanEntitlements {
  const targetPlan = plan || getActivePlan();
  return PLAN_CONFIGS[targetPlan] || PLAN_CONFIGS.TRIAL;
}
