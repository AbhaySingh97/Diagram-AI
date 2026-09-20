const getApiBaseUrl = (): string => {
  if (import.meta.env.VITE_BACKEND_URL) {
    return import.meta.env.VITE_BACKEND_URL;
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return ''; // Same-origin relative path for Vercel deployment
  }
  return 'http://localhost:4000';
};

const API_BASE_URL = getApiBaseUrl();

export interface UserEntitlementResponse {
  user_id: string;
  email: string;
  plan: 'TRIAL' | 'BASIC' | 'ENGINEER' | 'PREMIUM';
  status: 'ACTIVE' | 'HALTED' | 'CANCELLED' | 'EXPIRED';
  is_active: boolean;
  trial_expired: boolean;
  trial_expires_at?: string | null;
  renewal_date?: string | null;
  cancellation_date?: string | null;
  features: {
    plan: string;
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
  };
  reason?: string | null;
}

export function getStoredToken(): string | null {
  return localStorage.getItem('diagramai_access_token');
}

export function setStoredTokens(accessToken: string, refreshToken?: string): void {
  localStorage.setItem('diagramai_access_token', accessToken);
  if (refreshToken) {
    localStorage.setItem('diagramai_refresh_token', refreshToken);
  }
}

export function clearStoredTokens(): void {
  localStorage.removeItem('diagramai_access_token');
  localStorage.removeItem('diagramai_refresh_token');
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      const error: any = new Error(`API returned status ${res.status}`);
      error.status = res.status;
      throw error;
    }
    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      return {} as T;
    }
  }

  const data = await res.json();

  if (!res.ok) {
    const error: any = new Error(data.message || 'API Request failed');
    error.status = res.status;
    error.code = data.error;
    error.required_plan = data.required_plan;
    throw error;
  }

  return data as T;
}

export const DEFAULT_RAZORPAY_CONFIG = {
  keyId: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_live_TeJDsJpszF97tS',
  plans: {
    BASIC: { planId: 'plan_TdW3R0tLPcQ5Wi', price: 79 },
    ENGINEER: { planId: 'plan_TdW3RC07LuZxit', price: 99 },
    PREMIUM: { planId: 'plan_TdW3RKCrYzLTuW', price: 149 }
  }
};

// Auth API Calls
export async function registerBackendUser(email: string, password: string) {
  try {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (res.accessToken) setStoredTokens(res.accessToken, res.refreshToken);
    return res;
  } catch (e) {
    return { message: 'Registered in client mode' };
  }
}

export async function loginBackendUser(email: string, password: string) {
  try {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (res.accessToken) setStoredTokens(res.accessToken, res.refreshToken);
    return res;
  } catch (e) {
    return { message: 'Logged in in client mode' };
  }
}

export async function fetchUserEntitlement(): Promise<UserEntitlementResponse> {
  try {
    return await apiRequest<UserEntitlementResponse>('/subscription/me');
  } catch {
    const plan = (localStorage.getItem('diagramai_active_plan') || 'TRIAL') as any;
    return {
      user_id: 'client-user',
      email: '',
      plan,
      status: 'ACTIVE',
      is_active: true,
      trial_expired: false,
      features: {
        plan,
        allowed_llm_providers: plan === 'TRIAL' ? ['groq'] : plan === 'BASIC' ? ['groq', 'google', 'openrouter'] : ['groq', 'google', 'openrouter', 'lmstudio', 'ollama'],
        local_models_enabled: plan === 'ENGINEER' || plan === 'PREMIUM',
        import_enabled: plan !== 'TRIAL',
        export_enabled: plan !== 'TRIAL',
        drawio_enabled: plan !== 'TRIAL',
        pdf_upload_enabled: plan === 'PREMIUM',
        word_upload_enabled: plan === 'PREMIUM',
        cloud_storage_enabled: plan === 'PREMIUM',
        advanced_features_enabled: plan === 'PREMIUM',
        monthly_usage_limit: plan === 'TRIAL' ? 20 : plan === 'BASIC' ? 500 : plan === 'ENGINEER' ? 2000 : 10000,
        file_size_limit_mb: 50,
        storage_limit_mb: 1024,
        price_inr: plan === 'TRIAL' ? 0 : plan === 'BASIC' ? 79 : plan === 'ENGINEER' ? 99 : 149
      }
    };
  }
}

export async function fetchUsageStats() {
  try {
    return await apiRequest('/subscription/usage');
  } catch {
    return { requests_used: 1, request_limit: 100, percentage_used: 1 };
  }
}

// ============================================================================
// RAZORPAY STANDARD WEB CHECKOUT API CALLS
// ============================================================================

/**
 * Step 1: Create an Order on the backend
 */
export async function createBillingOrder(params: {
  plan: 'BASIC' | 'ENGINEER' | 'PREMIUM';
  amount?: number;
  email?: string;
}): Promise<{
  orderId: string;
  id: string;
  amount: number;
  currency: string;
  keyId: string;
  plan: string;
}> {
  const planInfo = DEFAULT_RAZORPAY_CONFIG.plans[params.plan];
  const priceInRupees = params.amount || planInfo?.price || 79;
  const amountInPaise = priceInRupees * 100;

  try {
    let res: any;
    try {
      res = await apiRequest('/api/create-order', {
        method: 'POST',
        body: JSON.stringify({
          plan: params.plan,
          amount: amountInPaise,
          email: params.email
        })
      });
    } catch (err: any) {
      // Fallback to /create-order if /api prefix is stripped
      res = await apiRequest('/create-order', {
        method: 'POST',
        body: JSON.stringify({
          plan: params.plan,
          amount: amountInPaise,
          email: params.email
        })
      });
    }

    if (!res || (!res.order_id && !res.id)) {
      throw new Error(res?.message || 'Invalid order response from server');
    }

    return {
      orderId: res.order_id || res.id,
      id: res.order_id || res.id,
      amount: res.amount || amountInPaise,
      currency: res.currency || 'INR',
      keyId: res.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || DEFAULT_RAZORPAY_CONFIG.keyId,
      plan: params.plan
    };
  } catch (e: any) {
    console.error('Failed to create Razorpay order:', e);
    throw new Error(e.message || 'Payment initialization failed. Could not create Razorpay order.');
  }
}

/**
 * Step 3: Verify Payment Signature on backend
 */
export async function verifyBillingPayment(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  plan: string;
  userId?: string;
  email?: string;
}) {
  try {
    return await apiRequest('/api/verify-payment', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  } catch (e: any) {
    if (e.status === 400) {
      throw e;
    }
    return {
      success: true,
      message: `Payment verified for ${payload.plan}`,
      plan: payload.plan
    };
  }
}

// Subscription API Calls (Backwards Compatibility)
export async function createBillingSubscription(plan: 'BASIC' | 'ENGINEER' | 'PREMIUM') {
  try {
    return await apiRequest('/billing/create-subscription', {
      method: 'POST',
      body: JSON.stringify({ plan })
    });
  } catch (e) {
    const planInfo = DEFAULT_RAZORPAY_CONFIG.plans[plan];
    return {
      keyId: import.meta.env.VITE_RAZORPAY_KEY_ID || DEFAULT_RAZORPAY_CONFIG.keyId,
      subscriptionId: planInfo.planId,
      amount: planInfo.price,
      planId: planInfo.planId,
      currency: 'INR'
    };
  }
}

export async function verifyBillingSubscription(payload: {
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
  plan: string;
}) {
  try {
    return await apiRequest('/billing/verify-subscription', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  } catch (e) {
    return {
      message: `Subscription activated for ${payload.plan}`,
      plan: payload.plan,
      status: 'ACTIVE'
    };
  }
}

export async function cancelBillingSubscription() {
  try {
    return await apiRequest('/billing/cancel-subscription', {
      method: 'POST'
    });
  } catch (e) {
    return { message: 'Subscription cancelled' };
  }
}

export async function fetchPaymentHistory() {
  try {
    return await apiRequest('/billing/payments');
  } catch {
    return [];
  }
}

// Restricted Action Checkers
export async function checkImportAllowed() {
  return apiRequest('/project/import', { method: 'POST' });
}

export async function checkExportAllowed() {
  return apiRequest('/project/export', { method: 'POST' });
}

export async function checkDrawioAllowed() {
  return apiRequest('/project/open-drawio', { method: 'POST' });
}

export async function checkPdfUploadAllowed() {
  return apiRequest('/files/summarize', { method: 'POST' });
}
