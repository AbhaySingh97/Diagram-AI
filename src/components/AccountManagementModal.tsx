import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Shield,
  CreditCard,
  FileText,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  Download,
  RefreshCw,
  LogOut
} from 'lucide-react';
import {
  type AppUser,
  type AuditLogItem,
  type PaymentInvoiceItem,
  type SubscriptionDetails,
  updateUserProfile,
  changeUserPassword,
  fetchUserAuditLogs,
  fetchSubscriptionDetails,
  fetchPaymentHistory,
  cancelUserSubscription,
  logoutUser
} from '../services/authService';
import { apiRequest } from '../services/apiClient';

export type AccountTab = 'profile' | 'subscription' | 'invoices';

interface AccountManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser | null;
  initialTab?: AccountTab;
  onOpenPricing?: () => void;
  onSignOut?: () => void;
}

export const AccountManagementModal: React.FC<AccountManagementModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialTab = 'profile',
  onOpenPricing,
  onSignOut
}) => {
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);

  // Profile Form States
  const [name, setName] = useState(currentUser?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.photoURL || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password Form States
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Audit Logs States
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Subscription States
  const [subDetails, setSubDetails] = useState<SubscriptionDetails | null>(null);
  const [isLoadingSub, setIsLoadingSub] = useState(false);
  const [isCancellingSub, setIsCancellingSub] = useState(false);
  const [subActionMessage, setSubActionMessage] = useState<string | null>(null);

  // Invoices States
  const [invoices, setInvoices] = useState<PaymentInvoiceItem[]>([]);
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(currentUser?.displayName || '');
      setAvatarUrl(currentUser?.photoURL || '');
      loadTabData(activeTab);
    }
  }, [isOpen, activeTab, currentUser]);

  const loadTabData = async (tab: AccountTab) => {
    if (tab === 'profile') {
      setIsLoadingAudit(true);
      const logs = await fetchUserAuditLogs();
      setAuditLogs(logs);
      setIsLoadingAudit(false);
    } else if (tab === 'subscription') {
      setIsLoadingSub(true);
      const sub = await fetchSubscriptionDetails();
      setSubDetails(sub);
      setIsLoadingSub(false);
    } else if (tab === 'invoices') {
      setIsLoadingInvoices(true);
      const invs = await fetchPaymentHistory();
      setInvoices(invs);
      setIsLoadingInvoices(false);
    }
  };

  if (!isOpen || !currentUser) return null;

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileSuccess(null);
    setProfileError(null);

    const result = await updateUserProfile(name, avatarUrl);
    setIsUpdatingProfile(false);

    if (result.success) {
      setProfileSuccess('Profile updated successfully.');
      setTimeout(() => setProfileSuccess(null), 3000);
    } else {
      setProfileError(result.error || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }

    setIsChangingPassword(true);
    setPasswordSuccess(null);
    setPasswordError(null);

    const result = await changeUserPassword(oldPassword, newPassword);
    setIsChangingPassword(false);

    if (result.success) {
      setPasswordSuccess('Password successfully changed.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 3000);
      loadTabData('profile');
    } else {
      setPasswordError(result.error || 'Failed to change password.');
    }
  };

  const handleCancelSubscription = async () => {
    if (!window.confirm('Are you sure you want to cancel your recurring subscription? You will retain access until the end of your billing cycle.')) {
      return;
    }

    setIsCancellingSub(true);
    setSubActionMessage(null);

    const res = await cancelUserSubscription();
    setIsCancellingSub(false);

    if (res.success) {
      setSubActionMessage(res.message || 'Subscription cancelled.');
      loadTabData('subscription');
    } else {
      alert(res.error || 'Failed to cancel subscription.');
    }
  };

  const handleViewReceipt = async (paymentId: string) => {
    try {
      const inv = await apiRequest(`/billing/invoice/${paymentId}`);
      setSelectedInvoice(inv);
    } catch {
      alert('Failed to retrieve invoice details.');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Header Banner */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between bg-slate-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-indigo-600/20">
              {(currentUser.displayName || currentUser.email || 'U')[0].toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                {currentUser.displayName || 'Account Settings'}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                <span>{currentUser.email}</span>
                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-zinc-700" />
                <span className="font-mono text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400">
                  {currentUser.role || 'USER'}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 dark:border-zinc-800 px-6 gap-2 bg-slate-50/20 dark:bg-zinc-900/20 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === 'profile'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profile &amp; Security</span>
          </button>

          <button
            onClick={() => setActiveTab('subscription')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === 'subscription'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Subscription &amp; Quotas</span>
          </button>

          <button
            onClick={() => setActiveTab('invoices')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition ${
              activeTab === 'invoices'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Billing Invoices &amp; Receipts</span>
          </button>
        </div>

        {/* Body Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: PROFILE & SECURITY */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* Profile Details Edit */}
              <div className="bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-500" />
                  <span>Public Profile Information</span>
                </h3>

                {profileSuccess && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{profileSuccess}</span>
                  </div>
                )}
                {profileError && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs">
                    <AlertCircle className="w-4 h-4" />
                    <span>{profileError}</span>
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">Display Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">Avatar Image URL</label>
                    <input
                      type="url"
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="https://example.com/avatar.jpg"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdatingProfile}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-60"
                    >
                      {isUpdatingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Save Profile Changes</span>}
                    </button>
                  </div>
                </form>
              </div>

              {/* Change Password Form */}
              <div className="bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-500" />
                  <span>Update Account Password</span>
                </h3>

                {passwordSuccess && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}
                {passwordError && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs">
                    <AlertCircle className="w-4 h-4" />
                    <span>{passwordError}</span>
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Current Password</label>
                      <input
                        type="password"
                        required
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">New Password (8+ chars)</label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Confirm New Password</label>
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isChangingPassword}
                      className="px-4 py-2 bg-slate-900 dark:bg-white dark:text-zinc-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition disabled:opacity-60"
                    >
                      {isChangingPassword ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Update Password</span>}
                    </button>
                  </div>
                </form>
              </div>

              {/* Security & Audit Logs */}
              <div className="bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-500" />
                    <span>Real-Time Security &amp; Activity Logs</span>
                  </h3>
                  <button
                    onClick={() => loadTabData('profile')}
                    className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-white"
                    title="Refresh Logs"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAudit ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead className="text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2 px-2">Timestamp</th>
                        <th className="py-2 px-2">Action</th>
                        <th className="py-2 px-2">Resource</th>
                        <th className="py-2 px-2">IP / User Agent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 font-mono">
                      {auditLogs.length > 0 ? (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-100/50 dark:hover:bg-zinc-800/40">
                            <td className="py-2 px-2 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-2 px-2 font-semibold text-indigo-600 dark:text-indigo-400">
                              {log.action}
                            </td>
                            <td className="py-2 px-2 text-slate-700 dark:text-zinc-300">
                              {log.resource}
                            </td>
                            <td className="py-2 px-2 text-slate-400 truncate max-w-[180px]" title={log.userAgent || log.ipAddress || ''}>
                              {log.ipAddress || 'Internal'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-slate-400 italic">
                            No security audit logs recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SUBSCRIPTION & QUOTAS */}
          {activeTab === 'subscription' && (
            <div className="space-y-6">
              {subActionMessage && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-amber-700 dark:text-amber-400 text-xs">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{subActionMessage}</span>
                </div>
              )}

              {/* Plan Banner */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-slate-900 border border-indigo-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider bg-indigo-600 text-white">
                      {subDetails?.plan || 'TRIAL'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      subDetails?.status === 'ACTIVE'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {subDetails?.status || 'ACTIVE'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {subDetails?.plan === 'PREMIUM'
                      ? 'Enterprise Multi-Cloud License'
                      : subDetails?.plan === 'ENGINEER'
                      ? 'Software Architect Pro Plan'
                      : subDetails?.plan === 'BASIC'
                      ? 'Essential Cloud Diagrammer'
                      : '24-Hour All-Access Free Trial'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {subDetails?.plan === 'TRIAL'
                      ? 'All premium capabilities, AI models, and simulation suites unlocked.'
                      : `Recurring billing active. Renewal date: ${subDetails?.renewal_date ? new Date(subDetails.renewal_date).toLocaleDateString() : 'N/A'}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => loadTabData('subscription')}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                    title="Refresh Subscription Data"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSub ? 'animate-spin' : ''}`} />
                  </button>
                  {onOpenPricing && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenPricing();
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-500/20"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{subDetails?.plan === 'TRIAL' ? 'Upgrade to Paid Plan' : 'Change Plan'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Free Trial Countdown (if on Trial) */}
              {subDetails?.plan === 'TRIAL' && subDetails.trial_expires_at && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-amber-500" />
                    <div>
                      <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        Free Trial Remaining Time
                      </div>
                      <div className="text-xs text-amber-700 dark:text-amber-400">
                        Expires on: {new Date(subDetails.trial_expires_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-lg font-extrabold font-mono text-amber-600 dark:text-amber-400">
                    {subDetails.trial_remaining_hours || 0} Hours Left
                  </div>
                </div>
              )}

              {/* Feature Matrix & Quotas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Monthly Architecture Generation Quota
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 dark:text-white">
                      {subDetails?.features?.monthly_usage_limit?.toLocaleString() || '10,000'}
                    </span>
                    <span className="text-xs text-slate-400">requests / month</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
                    <div className="bg-indigo-600 h-full rounded-full" style={{ width: '8%' }} />
                  </div>
                  <div className="text-[10px] text-slate-400">Low utilization. High capacity available.</div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Cloud Storage &amp; Asset Vault
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 dark:text-white">
                      {subDetails?.features?.storage_limit_mb || '1024'} MB
                    </span>
                    <span className="text-xs text-slate-400">Cloud Diagrams &amp; ASTs</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full" style={{ width: '12%' }} />
                  </div>
                  <div className="text-[10px] text-slate-400">Unlimited diagram revisions enabled.</div>
                </div>
              </div>

              {/* Cancellation Option for Paid Plans */}
              {subDetails?.plan !== 'TRIAL' && subDetails?.status === 'ACTIVE' && (
                <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50/50 dark:bg-red-950/20 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-red-700 dark:text-red-400">Cancel Paid Subscription</div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Disables future automatic renewals while retaining access until current period ends.
                    </div>
                  </div>
                  <button
                    onClick={handleCancelSubscription}
                    disabled={isCancellingSub}
                    className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-900/40 transition disabled:opacity-60"
                  >
                    {isCancellingSub ? 'Cancelling...' : 'Cancel Subscription'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: INVOICES & RECEIPTS */}
          {activeTab === 'invoices' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Payment Invoices &amp; Receipts</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Official tax invoices and transaction records for your account.
                  </p>
                </div>
                <button
                  onClick={() => loadTabData('invoices')}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  title="Refresh Payments"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingInvoices ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-zinc-800 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-zinc-900 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-zinc-800">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Transaction ID</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                    {invoices.length > 0 ? (
                      invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30">
                          <td className="py-2.5 px-3 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                            {new Date(inv.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                            {inv.razorpayPaymentId}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            ₹{(inv.amount / 100).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleViewReceipt(inv.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <Download className="w-3 h-3" />
                              <span>View Receipt</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400 italic">
                          No transactions found on this account yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Invoice Modal Preview */}
              {selectedInvoice && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-2">
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      {selectedInvoice.invoiceNumber}
                    </div>
                    <button
                      onClick={() => setSelectedInvoice(null)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Item:</span>
                      <span className="font-medium text-slate-900 dark:text-white">{selectedInvoice.itemDescription}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Customer:</span>
                      <span className="font-medium text-slate-900 dark:text-white">{selectedInvoice.customer?.name} ({selectedInvoice.customer?.email})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Subtotal:</span>
                      <span className="font-mono text-slate-900 dark:text-white">₹{selectedInvoice.subtotalInr}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">GST (18%):</span>
                      <span className="font-mono text-slate-900 dark:text-white">₹{selectedInvoice.gstInr}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-zinc-800 pt-1">
                      <span>Total Paid:</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">₹{selectedInvoice.totalAmountInr}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Area */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50 flex items-center justify-between">
          <button
            onClick={async () => {
              onClose();
              await logoutUser();
              onSignOut?.();
            }}
            className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:underline font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out of Account</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
