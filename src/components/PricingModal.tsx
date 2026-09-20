import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  Check,
  ShieldCheck,
  Loader2,
  Clock,
  AlertCircle,
  FileText,
  Lock,
  Cpu,
  Mail,
  AlertTriangle
} from 'lucide-react';
import {
  type UserEntitlementResponse,
  createBillingOrder,
  verifyBillingPayment,
  cancelBillingSubscription,
  fetchPaymentHistory
} from '../services/apiClient';
import {
  getActivePlan,
  setActivePlan,
  saveUserPaidSubscription,
  resetTestPlanToTrial,
  type PlanType,
  type UserEntitlementRecord
} from '../services/entitlementService';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  entitlement: UserEntitlementRecord | UserEntitlementResponse | null;
  user?: User | null;
  onRefreshEntitlement: () => void;
}

export const PricingModal: React.FC<PricingModalProps> = ({
  isOpen,
  onClose,
  entitlement,
  user = null,
  onRefreshEntitlement
}) => {
  const [activeTab, setActiveTab] = useState<'plans' | 'history'>('plans');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [localPlan, setLocalPlan] = useState<PlanType>(() => (entitlement?.plan as PlanType) || getActivePlan());

  useEffect(() => {
    if (entitlement?.plan) {
      setLocalPlan(entitlement.plan as PlanType);
    }
  }, [entitlement]);

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      loadPayments();
    }
  }, [isOpen, activeTab]);

  const loadPayments = async () => {
    try {
      setLoadingPayments(true);
      const data = await fetchPaymentHistory();
      setPayments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingPayments(false);
    }
  };

  if (!isOpen) return null;

  // Load Razorpay standard checkout script dynamically if not present
  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSubscribe = async (planType: 'BASIC' | 'ENGINEER' | 'PREMIUM') => {
    try {
      setLoadingPlan(planType);
      setErrorMessage(null);
      setSuccessMessage(null);

      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        setErrorMessage('Failed to load Razorpay SDK. Please check your internet connection.');
        setLoadingPlan(null);
        return;
      }

      // STEP 1: Create Order on Backend
      const orderData = await createBillingOrder({
        plan: planType,
        email: user?.email || undefined
      });

      // STEP 2: Configure Razorpay Standard Checkout Options
      const options: any = {
        key: orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_TeIepAUMZ36akV',
        amount: orderData.amount, // amount in paise
        currency: orderData.currency || 'INR',
        name: 'Diagram AI',
        description: `${planType} Plan Subscription (₹${Math.round(orderData.amount / 100)}/month)`,
        image: 'https://cdn-icons-png.flaticon.com/512/2103/2103633.png',
        handler: async (response: any) => {
          try {
            setLoadingPlan(planType);
            // STEP 3: Verify Payment Signature on Backend
            await verifyBillingPayment({
              razorpay_order_id: response.razorpay_order_id || orderData.orderId,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              plan: planType,
              userId: user?.uid,
              email: user?.email || undefined
            });

            // Save persistent subscription to Firestore under authenticated user
            if (user) {
              await saveUserPaidSubscription(user, planType as any, {
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id || orderData.orderId,
                amount: Math.round(orderData.amount / 100)
              });
            }

            setActivePlan(planType, user?.uid);
            setLocalPlan(planType);
            setSuccessMessage(`🎉 Success! Your subscription has been upgraded to ${planType} (₹${Math.round(orderData.amount / 100)}/mo).`);
            onRefreshEntitlement();
          } catch (err: any) {
            console.error('Payment verification error:', err);
            setErrorMessage(err.message || 'Payment verification failed.');
          } finally {
            setLoadingPlan(null);
          }
        },
        prefill: {
          email: user?.email || entitlement?.email || 'user@diagramai.dev',
          contact: ''
        },
        theme: {
          color: '#4f46e5'
        },
        modal: {
          ondismiss: () => {
            setLoadingPlan(null);
          }
        }
      };

      if (orderData.orderId && orderData.orderId.startsWith('order_')) {
        options.order_id = orderData.orderId;
      }

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.on('payment.failed', function (resp: any) {
        setErrorMessage(resp.error?.description || 'Payment transaction failed.');
        setLoadingPlan(null);
      });
      razorpayWindow.open();
    } catch (err: any) {
      console.error('Order creation error:', err);
      setErrorMessage(err.message || 'Payment initialization failed.');
    } finally {
      setLoadingPlan(null);
    }
  };

  const handleSwitchPlanTest = async (planType: PlanType) => {
    if (user) {
      if (planType === 'TRIAL') {
        await resetTestPlanToTrial(user, false);
      } else if (planType === 'TRIAL_EXPIRED') {
        await resetTestPlanToTrial(user, true);
      } else {
        await saveUserPaidSubscription(user, planType as any, { testMode: true });
      }
    }
    setActivePlan(planType, user?.uid);
    setLocalPlan(planType);
    setSuccessMessage(`Switched active plan to ${planType} for ${user?.email || 'current session'}. Feature permissions updated!`);
    onRefreshEntitlement();
  };

  const getTrialTimeDisplay = () => {
    const expiresAt = (entitlement as any)?.trialExpiresAt;
    if (!expiresAt) return '24-Hour Single-Use Trial';
    const diffMs = expiresAt - Date.now();
    if (diffMs <= 0) return 'Trial Expired (0h 0m remaining)';
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m remaining`;
  };

  const handleCancelSubscription = async () => {
    if (!confirm('Are you sure you want to cancel your recurring subscription? Access will remain active until the end of the current billing period.')) return;
    try {
      setErrorMessage(null);
      await cancelBillingSubscription();
      setSuccessMessage('Subscription cancelled. Access remains active until the expiration date.');
      onRefreshEntitlement();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to cancel subscription.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-[#121214] border border-slate-200 dark:border-[#27272a] rounded-3xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="h-16 px-6 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50/50 dark:bg-[#18181b]/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Subscription Plans & Billing
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Backend-enforced security & entitlement engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-slate-100 dark:bg-[#27272a] p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('plans')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  activeTab === 'plans' ? 'bg-white dark:bg-[#121214] text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Plans
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  activeTab === 'history' ? 'bg-white dark:bg-[#121214] text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Payment History
              </button>
            </div>

            <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-400 hover:text-slate-600 dark:hover:text-white transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Messages */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900 text-green-700 dark:text-green-300 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-green-500" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'plans' ? (
            <div className="space-y-6">
              
              {/* Current Active Plan Banner & Quick Switcher */}
              <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                    {localPlan.slice(0, 1)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Account:</span>
                      <span className="font-mono text-xs text-slate-800 dark:text-zinc-200">{user?.email || 'Authenticated User'}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Active Plan:</span>
                      <span className={`font-bold text-sm uppercase tracking-wide ${
                        localPlan === 'TRIAL_EXPIRED' ? 'text-red-500 dark:text-red-400' : 'text-indigo-600 dark:text-indigo-400'
                      }`}>
                        {localPlan === 'TRIAL_EXPIRED' ? 'TRIAL EXPIRED' : localPlan}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        localPlan === 'TRIAL_EXPIRED'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                          : 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300'
                      }`}>
                        {localPlan === 'TRIAL_EXPIRED' ? 'EXPIRED' : 'ACTIVE'}
                      </span>
                    </div>
                    {localPlan === 'TRIAL_EXPIRED' && (
                      <p className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                        24-Hour Free Trial has expired for this Gmail ID. Upgrade to continue.
                      </p>
                    )}
                    {localPlan === 'TRIAL' && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 flex items-center gap-1 font-medium">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <span>24h Free Trial: <strong className="text-amber-600 dark:text-amber-400">{getTrialTimeDisplay()}</strong></span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Instant Plan Switcher for Testing */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#1f1f23] p-1 rounded-xl border border-slate-200/60 dark:border-white/5">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2">Quick Test:</span>
                    {(['TRIAL', 'TRIAL_EXPIRED', 'BASIC', 'ENGINEER', 'PREMIUM'] as PlanType[]).map((p) => (
                      <button
                        key={p}
                        onClick={() => handleSwitchPlanTest(p)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                          localPlan === p
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-[#2d2d31]'
                        }`}
                      >
                        {p === 'TRIAL' ? 'Trial' : p === 'TRIAL_EXPIRED' ? 'Expired' : p === 'BASIC' ? 'Basic (₹79)' : p === 'ENGINEER' ? 'Eng (₹99)' : 'Prem (₹149)'}
                      </button>
                    ))}
                  </div>

                  {localPlan !== 'TRIAL' && (
                    <button
                      onClick={handleCancelSubscription}
                      className="px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                    >
                      Cancel Sub
                    </button>
                  )}
                </div>
              </div>

              {/* 4 Plans Pricing Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                
                {/* 1. FREE TRIAL */}
                <div className={`rounded-2xl border p-5 flex flex-col justify-between transition ${
                  localPlan === 'TRIAL' ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/20 dark:bg-indigo-950/10' : 'border-slate-200 dark:border-[#27272a] bg-white dark:bg-[#18181b]'
                }`}>
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold uppercase text-slate-500">Free Trial</span>
                      <span className="text-[10px] bg-slate-100 dark:bg-[#27272a] text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md font-mono">1 Day</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 dark:text-white mb-1">
                      ₹0
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
                      24h server-enforced trial. Own Groq API key required.
                    </p>

                    <div className="space-y-2 border-t border-slate-100 dark:border-[#27272a] pt-4 text-xs">
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Groq API Key (User key)</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400 line-through">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>No Import / Export</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400 line-through">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>No Open in Draw.io</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400 line-through">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>No PDF / Word Upload</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-2">
                    {localPlan === 'TRIAL' ? (
                      <span className="w-full block text-center py-2 rounded-xl text-xs font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                        Current Plan
                      </span>
                    ) : (
                      <span className="w-full block text-center py-2 rounded-xl text-xs font-medium text-slate-400 bg-slate-100 dark:bg-[#27272a]">
                        Trial Completed
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. BASIC PLAN — ₹79 */}
                <div className={`rounded-2xl border p-5 flex flex-col justify-between transition ${
                  localPlan === 'BASIC' ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/20 dark:bg-indigo-950/10' : 'border-slate-200 dark:border-[#27272a] bg-white dark:bg-[#18181b]'
                }`}>
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">Basic</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 dark:text-white mb-1">
                      ₹79 <span className="text-xs font-normal text-slate-500">/mo</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
                      Core AI generation with Import, Export & Draw.io.
                    </p>

                    <div className="space-y-2 border-t border-slate-100 dark:border-[#27272a] pt-4 text-xs">
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Groq, Google, OpenRouter</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Import & Export Enabled</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Open in Draw.io</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400 line-through">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>No Local Models</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-2">
                    {localPlan === 'BASIC' ? (
                      <span className="w-full block text-center py-2 rounded-xl text-xs font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                        Current Plan
                      </span>
                    ) : (
                      <button
                        onClick={() => handleSubscribe('BASIC')}
                        disabled={loadingPlan === 'BASIC'}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-xs disabled:opacity-50"
                      >
                        {loadingPlan === 'BASIC' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Subscribe ₹79/mo'}
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. ENGINEER PLAN — ₹99 */}
                <div className={`rounded-2xl border p-5 flex flex-col justify-between relative transition ${
                  localPlan === 'ENGINEER' ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/20 dark:bg-indigo-950/10' : 'border-indigo-200 dark:border-indigo-900/50 bg-white dark:bg-[#18181b]'
                }`}>
                  <div className="absolute -top-3 right-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Local Models
                  </div>

                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">Engineer</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 dark:text-white mb-1">
                      ₹99 <span className="text-xs font-normal text-slate-500">/mo</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
                      Built for developers connecting LM Studio & Ollama.
                    </p>

                    <div className="space-y-2 border-t border-slate-100 dark:border-[#27272a] pt-4 text-xs">
                      <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold">
                        <Cpu className="w-3.5 h-3.5 shrink-0" />
                        <span>LM Studio & Ollama Local</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>All Basic Features Included</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Higher Usage Limits</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400 line-through">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>No PDF Upload</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-2">
                    {localPlan === 'ENGINEER' ? (
                      <span className="w-full block text-center py-2 rounded-xl text-xs font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                        Current Plan
                      </span>
                    ) : (
                      <button
                        onClick={() => handleSubscribe('ENGINEER')}
                        disabled={loadingPlan === 'ENGINEER'}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white transition shadow-sm disabled:opacity-50"
                      >
                        {loadingPlan === 'ENGINEER' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Subscribe ₹99/mo'}
                      </button>
                    )}
                  </div>
                </div>

                {/* 4. PREMIUM PLAN — ₹149 */}
                <div className={`rounded-2xl border p-5 flex flex-col justify-between relative transition ${
                  localPlan === 'PREMIUM' ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/20 dark:bg-amber-950/10' : 'border-amber-200 dark:border-amber-900/50 bg-white dark:bg-[#18181b]'
                }`}>
                  <div className="absolute -top-3 right-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                    All Access
                  </div>

                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold uppercase text-amber-600 dark:text-amber-400">Premium</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 dark:text-white mb-1">
                      ₹149 <span className="text-xs font-normal text-slate-500">/mo</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
                      Complete software experience with PDF/Word & Cloud Storage.
                    </p>

                    <div className="space-y-2 border-t border-slate-100 dark:border-[#27272a] pt-4 text-xs">
                      <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>PDF & Word Upload & AI</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Cloud Storage Service</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>All AI Providers & Local</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                        <span>Highest 10,000 Request Limit</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-2">
                    {localPlan === 'PREMIUM' ? (
                      <span className="w-full block text-center py-2 rounded-xl text-xs font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                        Current Plan
                      </span>
                    ) : (
                      <button
                        onClick={() => handleSubscribe('PREMIUM')}
                        disabled={loadingPlan === 'PREMIUM'}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white transition shadow-sm disabled:opacity-50"
                      >
                        {loadingPlan === 'PREMIUM' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Subscribe ₹149/mo'}
                      </button>
                    )}
                  </div>
                </div>

              </div>

              {/* Razorpay Test Mode Helper Tip */}
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-amber-200">
                    💡 Razorpay Test Mode Guide (Why Real Phone UPI QR Shows &quot;Technical Issue&quot;):
                  </p>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    You are currently using <strong>Razorpay Test Mode (Sandbox)</strong>. Real bank apps (GPay, PhonePe, Paytm) reject test QR codes because no real bank transaction exists on the live NPCI switch.
                  </p>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    👉 <strong>To test payment completion:</strong> In the Razorpay modal, select <strong>Netbanking</strong> (pick any bank like HDFC/SBI) or <strong>Card</strong> (Card: <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded font-mono">4111 1111 1111 1111</code>) and click the green <strong>&quot;Success&quot;</strong> button! Or use the <strong>Quick Test</strong> buttons at the top.
                  </p>
                </div>
              </div>

              {/* Customer Support Banner */}
              <div className="p-4 rounded-xl bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] text-xs text-slate-700 dark:text-slate-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Dedicated Customer Support Included
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#a1a1aa]">
                      All paid users receive direct priority email support: <code className="font-mono text-indigo-500 dark:text-indigo-400">abhaysinghchauhanasc01234@gmail.com</code>
                    </div>
                  </div>
                </div>

                <a
                  href="https://mail.google.com/mail/?view=cm&fs=1&to=abhaysinghchauhanasc01234@gmail.com&su=Diagram%20AI%20Customer%20Support%20Inquiry"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition shrink-0"
                >
                  Email Support
                </a>
              </div>

              {/* Security Banner */}
              <div className="p-4 rounded-xl bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0" />
                <span>
                  <strong>Server-Enforced Security:</strong> Payments are processed via Razorpay with HMAC SHA256 signature validation and idempotent webhook handlers. Plan entitlements are enforced strictly by the backend database.
                </span>
              </div>
            </div>
          ) : (
            /* Payment History Tab */
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Payment Ledger</h3>
              {loadingPayments ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-400 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading transactions...
                </div>
              ) : payments.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No payment history found.
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-[#27272a] rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[#18181b] text-slate-500 border-b border-slate-200 dark:border-[#27272a]">
                      <tr>
                        <th className="p-3">Payment ID</th>
                        <th className="p-3">Amount</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#27272a]">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-[#18181b]">
                          <td className="p-3 font-mono">{p.razorpayPaymentId}</td>
                          <td className="p-3 font-semibold">₹{(p.amount / 100).toFixed(2)}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
                              {p.status}
                            </span>
                          </td>
                          <td className="p-3 text-slate-400">{new Date(p.createdAt).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
