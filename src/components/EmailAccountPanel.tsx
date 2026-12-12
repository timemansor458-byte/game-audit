import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  OFFICIAL_HOSTED_WEB_URL,
  getAuthOriginDiagnostics,
} from '../stadium/firebaseClient';

interface EmailAccountPanelProps {
  isEn: boolean;
  isOnline: boolean;
  numericId: string;
  compact?: boolean;
  cloudUser?: { uid: string; email?: string | null; displayName?: string | null } | null;
  cloudSynced?: boolean;
  cloudBusy?: boolean;
  cloudError?: string | null;
  cloudSaveBusy?: boolean;
  cloudSaveStatus?: string | null;
  lastCloudSaveAt?: number | null;
  onSignInCloud?: () => void | Promise<void>;
  onSignOutCloud?: () => void | Promise<void>;
  onClearCloudError?: () => void;
  onManualCloudSave?: () => void;
  onManualCloudRestore?: () => void;
}

export const EmailAccountPanel: React.FC<EmailAccountPanelProps> = ({
  isEn,
  isOnline,
  numericId,
  compact = false,
  cloudUser = null,
  cloudSynced = false,
  cloudBusy = false,
  cloudError = null,
  cloudSaveBusy = false,
  cloudSaveStatus = null,
  lastCloudSaveAt = null,
  onSignInCloud,
  onSignOutCloud,
  onClearCloudError,
  onManualCloudSave,
  onManualCloudRestore,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const originDiag = getAuthOriginDiagnostics();
  const isGoogleReady = Boolean(cloudUser && cloudSynced);
  const isLocalhostOrigin = /^(localhost|127\.0\.0\.1)$/i.test(originDiag.hostname);

  const showDomainCopyActions =
    !isLocalhostOrigin &&
    Boolean(cloudError) &&
    (cloudError?.includes('النطاقات المصرح بها') ||
      cloudError?.includes('Authorized domains') ||
      Boolean(originDiag.hostname && cloudError?.includes(originDiag.hostname)));

  const handleCopyText = (val: string, key: string) => {
    if (!val) return;
    try {
      void navigator.clipboard.writeText(val);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const pad = compact ? 'p-3' : 'p-4';

  return (
    <div
      data-tour-id="tour-account-link"
      className={`rounded-2xl border ${pad} space-y-2.5 ${
        isGoogleReady
          ? 'bg-emerald-950/25 border-emerald-400/40'
          : 'bg-gradient-to-br from-sky-950/45 to-[#0b1426] border-sky-400/30'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {isGoogleReady ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <div className="min-w-0">
            <h3 className={`${compact ? 'text-xs' : 'text-sm'} font-black text-white leading-tight`}>
              {isGoogleReady
                ? isEn
                  ? 'Google Cloud Save Active'
                  : 'الحساب والحفظ السحابي عبر Google مفعّل'
                : isEn
                  ? 'Google Account & Cloud Save'
                  : 'حساب Google والحفظ السحابي'}
            </h3>
            {isGoogleReady && (
              <div className="text-[10px] text-emerald-200/90 truncate" dir="ltr">
                {cloudUser?.email || cloudUser?.displayName}
              </div>
            )}
          </div>
        </div>

        {lastCloudSaveAt && isGoogleReady && (
          <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 rounded shrink-0">
            {new Date(lastCloudSaveAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      {/* Connected State */}
      {isGoogleReady ? (
        <div className="space-y-2">
          <div className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-black/30 border border-emerald-400/25 text-emerald-300 leading-relaxed">
            {isEn
              ? `ID (${numericId}), friends, coins, cars & XP are backed up in your Google account. Sign in on any phone or APK to restore.`
              : `معرفك (${numericId}) وأصدقاؤك وعملاتك وسياراتك ومستواك محفوظة في حساب Google — سجّل بنفس الحساب على أي هاتف أو APK للاسترجاع.`}
          </div>

          {cloudSaveStatus && (
            <div className="text-[11px] font-bold text-sky-200 bg-black/30 border border-sky-400/25 rounded-lg px-2.5 py-1.5">
              {cloudSaveStatus}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {onManualCloudSave && (
              <button
                type="button"
                disabled={cloudSaveBusy || !isOnline}
                onClick={onManualCloudSave}
                className="flex-1 min-w-[110px] py-1.5 px-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/50 text-sky-100 text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {cloudSaveBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span>{isEn ? 'Save Now' : 'حفظ سحابي'}</span>
              </button>
            )}
            {onManualCloudRestore && (
              <button
                type="button"
                disabled={cloudSaveBusy || !isOnline}
                onClick={onManualCloudRestore}
                className="flex-1 min-w-[110px] py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                <span>{isEn ? 'Restore' : 'استرجاع ودمج'}</span>
              </button>
            )}
            {onSignOutCloud && (
              <button
                type="button"
                disabled={cloudBusy || cloudSaveBusy}
                onClick={() => void onSignOutCloud()}
                className="py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-slate-300 hover:text-rose-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isEn ? 'Sign Out' : 'خروج'}</span>
              </button>
            )}
          </div>
        </div>
      ) : cloudUser ? (
        <div className="py-2 px-3 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-200 text-xs font-bold flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{isEn ? 'Syncing Google cloud account...' : 'جاري مزامنة حساب Google السحابي...'}</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {isEn
              ? 'Sign in with your Google account to back up your cars, coins, rank, friends, and 6-digit ID automatically.'
              : 'سجّل الدخول بحسابك في Google لحفظ سياراتك وعملاتك ومستواك وأصدقائك ومعرّفك تلقائياً واسترجاعها على أي جهاز.'}
          </p>

          {onSignInCloud && (
            <button
              type="button"
              disabled={cloudBusy || !isOnline}
              onClick={() => void onSignInCloud()}
              className="w-full py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {cloudBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>
                {!isOnline
                  ? isEn
                    ? 'Internet required for Google Sign-In'
                    : 'يلزم اتصال بالإنترنت لتسجيل الدخول'
                  : cloudBusy
                    ? isEn
                      ? 'Signing in with Google...'
                      : 'جاري تسجيل الدخول عبر Google...'
                    : isEn
                      ? 'Sign in with Google'
                      : 'تسجيل الدخول عبر Google'}
              </span>
            </button>
          )}
        </div>
      )}

      {cloudError && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 p-2.5 space-y-2 text-[10px] text-rose-200">
          <div className="flex items-start justify-between gap-2 font-bold leading-relaxed">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
              <span>{cloudError}</span>
            </div>
            {onClearCloudError && (
              <button
                type="button"
                onClick={onClearCloudError}
                className="text-rose-300 hover:text-white cursor-pointer shrink-0"
                aria-label={isEn ? 'Dismiss' : 'إغلاق'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {showDomainCopyActions && (
            <div className="flex flex-wrap gap-1.5">
              {originDiag.hostname && !originDiag.isPackagedWrapper && (
                <button
                  type="button"
                  onClick={() => handleCopyText(originDiag.hostname, 'acct-host')}
                  className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'acct-host' ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  <span>
                    {copiedKey === 'acct-host'
                      ? isEn ? 'Domain Copied' : 'تم نسخ النطاق'
                      : isEn ? `Copy ${originDiag.hostname}` : `نسخ النطاق (${originDiag.hostname})`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopyText(OFFICIAL_HOSTED_WEB_URL, 'acct-url')}
                className="px-2 py-1 rounded bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/40 text-sky-100 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'acct-url' ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                <span>
                  {copiedKey === 'acct-url'
                    ? isEn ? 'Link Copied!' : 'تم نسخ الرابط الرسمي!'
                    : isEn ? 'Copy Official Web URL' : 'نسخ رابط الويب الرسمي'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
