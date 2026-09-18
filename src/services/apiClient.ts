/**
 * apiClient.ts
 * Frontend API client communicating with backend Auth, Entitlement & Razorpay engine.
 */

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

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

// Auth API Calls
export async function registerBackendUser(email: string, password: string) {
  const res = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  if (res.accessToken) setStoredTokens(res.accessToken, res.refreshToken);
  return res;
}

export async function loginBackendUser(email: string, password: string) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  if (res.accessToken) setStoredTokens(res.accessToken, res.refreshToken);
  return res;
}

export async function fetchUserEntitlement(): Promise<UserEntitlementResponse> {
  return apiRequest<UserEntitlementResponse>('/subscription/me');
}

export async function fetchUsageStats() {
  return apiRequest('/subscription/usage');
}

// Billing & Subscription API Calls
export async function createBillingSubscription(plan: 'BASIC' | 'ENGINEER' | 'PREMIUM') {
  return apiRequest('/billing/create-subscription', {
    method: 'POST',
    body: JSON.stringify({ plan })
  });
}

export async function verifyBillingSubscription(payload: {
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
  plan: string;
}) {
  return apiRequest('/billing/verify-subscription', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function cancelBillingSubscription() {
  return apiRequest('/billing/cancel-subscription', {
    method: 'POST'
  });
}

export async function fetchPaymentHistory() {
  return apiRequest('/billing/payments');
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
