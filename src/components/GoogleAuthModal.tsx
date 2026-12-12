import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CloudUpload,
  Copy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CloudAuthUser,
  OFFICIAL_HOSTED_WEB_URL,
  getAuthOriginDiagnostics,
} from '../stadium/firebaseClient';

export type AuthNetworkState = 'online' | 'checking' | 'offline';

interface GoogleAuthModalProps {
  isEn: boolean;
  networkState: AuthNetworkState;
  cloudUser: CloudAuthUser | null;
  cloudSynced: boolean;
  cloudBusy: boolean;
  cloudError: string | null;
  onSignInCloud: () => void | Promise<void>;
  onClearCloudError: () => void;
  onSkipOffline: () => void;
  onRetryConnection?: () => void;
}

const GoogleMarkSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.83Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.1A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.37-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.99-3.1Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.1c.95-2.85 3.6-4.96 6.73-4.96Z"
    />
  </svg>
);

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  isEn,
  networkState,
  cloudUser,
  cloudSynced,
  cloudBusy,
  cloudError,
  onSignInCloud,
  onClearCloudError,
  onSkipOffline,
  onRetryConnection,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const isOffline = networkState === 'offline';
  const isSyncingExistingUser = Boolean(cloudUser && !cloudSynced && !isOffline && !cloudError);
  const originDiag = getAuthOriginDiagnostics();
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
      // ignore clipboard errors
    }
  };

  const benefits = isEn
    ? [
        {
          icon: CloudUpload,
          accent: 'text-sky-400',
          boxBg: 'bg-sky-500/10 border-sky-400/25',
          title: 'Permanent Cloud Save',
          desc: 'Keep your cars, coins, XP level, and 6-digit ID safe. Restore automatically on any phone or reinstall.',
        },
        {
          icon: Users,
          accent: 'text-emerald-400',
          boxBg: 'bg-emerald-500/10 border-emerald-400/25',
          title: 'Online Matches & Friends',
          desc: 'Activate your permanent 6-digit Player ID, add friends, and send or join live online squad lobbies.',
        },
        {
          icon: Trophy,
          accent: 'text-amber-400',
          boxBg: 'bg-amber-500/10 border-amber-400/25',
          title: 'Global Ranks & Protection',
          desc: 'Save your ranked MMR on the official global leaderboard and prevent accidental account loss.',
        },
      ]
    : [
        {
          icon: CloudUpload,
          accent: 'text-sky-400',
          boxBg: 'bg-sky-500/10 border-sky-400/25',
          title: 'حفظ تقدمك سحابياً للأبد',
          desc: 'احفظ سياراتك وعملاتك ومستواك ومعرّفك الخاص، واسترجع حسابك تلقائياً عند تغيير الهاتف أو إعادة تثبيت اللعبة.',
        },
        {
          icon: Users,
          accent: 'text-emerald-400',
          boxBg: 'bg-emerald-500/10 border-emerald-400/25',
          title: 'اللعب أونلاين والأصدقاء',
          desc: 'فعّل رقم حسابك الدائم (6 أرقام)، أضف أصدقاءك، وأرسل واستقبل دعوات اللوبي والمباريات المباشرة.',
        },
        {
          icon: Trophy,
          accent: 'text-amber-400',
          boxBg: 'bg-amber-500/10 border-amber-400/25',
          title: 'التصنيف العالمي وحماية الحساب',
          desc: 'سجّل نقاطك وتصنيفك (MMR) في لوحة المتصدرين الرسمية واحمِ جميع مقتنياتك من الضياع.',
        },
      ];

  return (
    <div
      className="fixed inset-0 z-[96] flex items-center justify-center bg-[#040812]/94 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      dir={isEn ? 'ltr' : 'rtl'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-auth-gate-title"
    >
      <div
        className={`w-full max-w-2xl max-h-[calc(var(--vp-h,100dvh)-1rem)] overflow-y-auto smooth-scroll-panel rounded-2xl bg-[#080f1d] border shadow-2xl shadow-black/85 text-slate-100 ${
          isOffline ? 'border-amber-400/45' : 'border-sky-400/40'
        }`}
      >
        {/* Top Header */}
        <div
          className={`px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 ${
            isOffline
              ? 'bg-gradient-to-l from-amber-950/55 via-[#0f1c33] to-[#080f1d]'
              : 'bg-gradient-to-l from-sky-950/65 via-[#0f1d36] to-[#080f1d]'
          }`}
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              {isOffline ? (
                <>
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-amber-300">
                    {isEn ? 'Offline Mode · Important Notice' : 'وضع الأوفلاين · تنبيه لحفظ الحساب'}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-sky-300">
                    {isEn ? 'Required for Online Play & Cloud Save' : 'تسجيل إلزامي · حماية الحساب والأونلاين'}
                  </span>
                </>
              )}
            </div>

            {networkState === 'checking' && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isEn ? 'Checking network...' : 'جاري فحص الاتصال...'}</span>
              </span>
            )}
          </div>

          <h2
            id="google-auth-gate-title"
            className="text-lg sm:text-2xl font-black text-white leading-snug text-balance"
          >
            {isOffline
              ? isEn
                ? 'Google Sign-In Is Required When Online'
                : 'تنبيه: يلزم تسجيل الدخول بحساب Google عند الاتصال'
              : isEn
                ? 'Sign In With Google to Enter the Arena'
                : 'سجّل الدخول بحساب Google للمتابعة'}
          </h2>

          <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isOffline
              ? isEn
                ? 'You are currently offline. You can skip for now to play offline modes, and sign in with Google once internet is available.'
                : 'لا يتوفر اتصال بالإنترنت حالياً. نوضح لك هنا سبب ضرورة حساب Google، ويمكنك التخطي الآن للعب أوفلاين.'
              : isEn
                ? 'Before you start playing online, connect your Google account so your progress, cars, and friends stay linked to you permanently.'
                : 'قبل دخول الساحة أونلاين، يتوجب ربط اللعبة بحسابك في Google للأسباب التالية:'}
          </p>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4">
          {/* Offline Signal Banner */}
          {isOffline && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-amber-200">
                  {isEn
                    ? 'Offline Notice: Google Account Not Linked Yet'
                    : 'إشارة تنبيه: لم يتم ربط حساب Google بعد'}
                </div>
                <p className="text-[11px] sm:text-xs text-amber-100/85 mt-0.5">
                  {isEn
                    ? 'Offline play (Training, AI matches, Local 2P & Hotspot P2P) works without internet, but your progress is only backed up online after signing in with Google.'
                    : 'يمكنك اللعب الآن أوفلاين (التدريب، الذكاء الاصطناعي، 2P، ونقطة الاتصال)، لكن عند توفر الإنترنت سيُطلب منك تسجيل الدخول بحساب Google لحفظ تقدمك وتفعيل الأونلاين.'}
                </p>
              </div>
            </div>
          )}

          {/* Why Sign In Grid */}
          <div className="space-y-2">
            <h3 className="text-xs sm:text-sm font-black text-slate-200">
              {isEn ? 'Why do you need to sign in with Google?' : 'لماذا يجب التسجيل بإيميل Google؟'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {benefits.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className={`rounded-xl border p-3 space-y-1.5 ${item.boxBg}`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 shrink-0 ${item.accent}`} />
                      <span className="text-xs font-black text-white leading-tight">{item.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Syncing Progress State for Newly Signed-In or Returning User */}
          {isSyncingExistingUser && (
            <div className="rounded-xl bg-sky-500/15 border border-sky-400/40 px-4 py-3 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-black text-sky-100">
              <Loader2 className="w-4 h-4 animate-spin text-sky-300 shrink-0" />
              <span>
                {isEn
                  ? 'Syncing your Google account & restoring cloud save...'
                  : 'جاري مزامنة حساب Google واسترجاع سياراتك وعملاتك...'}
              </span>
            </div>
          )}

          {/* Error Box */}
          {cloudError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/45 p-3 space-y-2 text-xs text-rose-100">
              <div className="flex items-start justify-between gap-2 font-bold leading-relaxed">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>{cloudError}</span>
                </div>
                <button
                  type="button"
                  onClick={onClearCloudError}
                  className="text-rose-300 hover:text-white cursor-pointer shrink-0"
                  aria-label={isEn ? 'Dismiss error' : 'إغلاق التنبيه'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {showDomainCopyActions && (
                <div className="flex flex-wrap gap-1.5">
                  {originDiag.hostname && !originDiag.isPackagedWrapper && (
                    <button
                      type="button"
                      onClick={() => handleCopyText(originDiag.hostname, 'gate-host')}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'gate-host' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedKey === 'gate-host'
                          ? isEn
                            ? 'Domain Copied'
                            : 'تم نسخ النطاق'
                          : isEn
                            ? `Copy ${originDiag.hostname}`
                            : `نسخ النطاق (${originDiag.hostname})`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopyText(OFFICIAL_HOSTED_WEB_URL, 'gate-url')}
                    className="px-2.5 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/40 text-sky-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'gate-url' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === 'gate-url'
                        ? isEn
                          ? 'Link Copied!'
                          : 'تم نسخ الرابط الرسمي!'
                        : isEn
                          ? 'Copy Official Web URL'
                          : 'نسخ رابط الويب الرسمي'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          {!isOffline ? (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={cloudBusy || isSyncingExistingUser}
                onClick={() => void onSignInCloud()}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-65 disabled:cursor-not-allowed text-slate-900 font-black text-sm flex items-center justify-center gap-2.5 cursor-pointer shadow-lg shadow-sky-950/40 transition-colors"
              >
                {cloudBusy || isSyncingExistingUser ? (
                  <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
                ) : (
                  <GoogleMarkSvg className="w-5 h-5 shrink-0" />
                )}
                <span>
                  {isSyncingExistingUser
                    ? isEn
                      ? 'Completing Sign-In...'
                      : 'جاري إكمال الدخول...'
                    : cloudBusy
                      ? isEn
                        ? 'Signing in with Google...'
                        : 'جاري تسجيل الدخول عبر Google...'
                      : isEn
                        ? 'Sign in with Google'
                        : 'تسجيل الدخول عبر Google'}
                </span>
              </button>

              <p className="text-center text-[11px] text-slate-400 leading-relaxed">
                {isEn
                  ? 'Already played before? Signing in with the same Google email automatically restores your coins, cars, and 6-digit ID.'
                  : 'لديك حساب سابق؟ تسجيل الدخول بنفس إيميل Google سيسترجع سياراتك وعملاتك ومعرّفك تلقائياً.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onSkipOffline}
                  className="flex-1 min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-l from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-950/35 transition-colors"
                >
                  <span>{isEn ? 'Skip for Now (Play Offline)' : 'تخطي الآن (اللعب أوفلاين)'}</span>
                  {isEn ? (
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  ) : (
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                  )}
                </button>

                {onRetryConnection && (
                  <button
                    type="button"
                    onClick={onRetryConnection}
                    className="min-h-[46px] py-2.5 px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>{isEn ? 'Recheck Internet' : 'إعادة فحص الإنترنت'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 rounded-xl bg-white/5 border border-white/10 py-2 px-3 text-[11px] text-slate-400">
                <GoogleMarkSvg className="w-4 h-4 opacity-70 shrink-0" />
                <span>
                  {isEn
                    ? 'Google Sign-In activates automatically as soon as your device connects to the internet.'
                    : 'سيتفعل زر تسجيل الدخول بحساب Google تلقائياً فور اتصالك بالإنترنت.'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
