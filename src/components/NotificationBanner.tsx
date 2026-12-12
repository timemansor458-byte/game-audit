import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Flame,
  Gift,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppNotificationPayload,
  NotificationCategory,
} from '../stadium/notificationTypes';

const AUTO_DISMISS_MS = 7500;

function getCategoryVisual(type: NotificationCategory, isEn: boolean) {
  switch (type) {
    case 'lobby_invite':
      return {
        Icon: Swords,
        badge: isEn ? 'SQUAD INVITE' : 'دعوة لعب',
        cta: isEn ? 'Open Lobby' : 'فتح الدعوة',
        border: 'border-sky-400/70',
        glow: 'shadow-[0_18px_48px_rgba(14,165,233,0.34)]',
        accentBg: 'from-sky-500/25 via-[#0b1629]/95 to-[#070d19]/98',
        iconBg: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
        pillClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
        barClass: 'bg-sky-400',
        btnClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
      };
    case 'reward_claimable':
      return {
        Icon: Gift,
        badge: isEn ? 'REWARD READY' : 'مكافأة مستحقة',
        cta: isEn ? 'Claim Now' : 'استلام الآن',
        border: 'border-amber-400/75',
        glow: 'shadow-[0_18px_48px_rgba(245,158,11,0.34)]',
        accentBg: 'from-amber-500/25 via-[#171207]/96 to-[#0a0c15]/98',
        iconBg: 'bg-amber-500/20 border-amber-400/55 text-amber-300',
        pillClass: 'bg-amber-500/20 text-amber-200 border-amber-400/45',
        barClass: 'bg-amber-400',
        btnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
      };
    case 'season_alert':
      return {
        Icon: Trophy,
        badge: isEn ? 'SEASON ALERT' : 'تنبيه الموسم',
        cta: isEn ? 'View Season' : 'عرض الموسم',
        border: 'border-emerald-400/70',
        glow: 'shadow-[0_18px_48px_rgba(16,185,129,0.3)]',
        accentBg: 'from-emerald-500/22 via-[#091815]/96 to-[#070d17]/98',
        iconBg: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
        pillClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
        barClass: 'bg-emerald-400',
        btnClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
      };
    case 'event_challenge':
      return {
        Icon: Flame,
        badge: isEn ? 'LIVE CHALLENGE' : 'تحدي جديد',
        cta: isEn ? 'View Quests' : 'عرض التحديات',
        border: 'border-orange-400/75',
        glow: 'shadow-[0_18px_48px_rgba(249,115,22,0.32)]',
        accentBg: 'from-orange-500/24 via-[#1a1008]/96 to-[#080d18]/98',
        iconBg: 'bg-orange-500/20 border-orange-400/50 text-orange-300',
        pillClass: 'bg-orange-500/20 text-orange-200 border-orange-400/45',
        barClass: 'bg-orange-400',
        btnClass: 'bg-orange-400 hover:bg-orange-300 text-slate-950',
      };
    case 'update_news':
      return {
        Icon: Sparkles,
        badge: isEn ? 'NEW UPDATE' : 'تحديث مهم',
        cta: isEn ? "What's New" : 'تفاصيل التحديث',
        border: 'border-violet-400/75',
        glow: 'shadow-[0_18px_48px_rgba(139,92,246,0.32)]',
        accentBg: 'from-violet-500/24 via-[#120e24]/96 to-[#070c18]/98',
        iconBg: 'bg-violet-500/20 border-violet-400/50 text-violet-300',
        pillClass: 'bg-violet-500/20 text-violet-200 border-violet-400/45',
        barClass: 'bg-violet-400',
        btnClass: 'bg-violet-400 hover:bg-violet-300 text-slate-950',
      };
    case 'account_activity':
    default:
      return {
        Icon: ShieldAlert,
        badge: isEn ? 'ACCOUNT ALERT' : 'نشاط الحساب',
        cta: isEn ? 'Open' : 'فتح',
        border: 'border-cyan-400/70',
        glow: 'shadow-[0_18px_48px_rgba(6,182,212,0.3)]',
        accentBg: 'from-cyan-500/22 via-[#091822]/96 to-[#070c18]/98',
        iconBg: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300',
        pillClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45',
        barClass: 'bg-cyan-400',
        btnClass: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
      };
  }
}

export function NotificationBanner({
  notification,
  queuedCount,
  isEn,
  onOpenAction,
  onDismiss,
}: {
  notification: AppNotificationPayload | null;
  queuedCount: number;
  isEn: boolean;
  onOpenAction: (notif: AppNotificationPayload) => void;
  onDismiss: () => void;
}) {
  const [progressPct, setProgressPct] = useState(100);

  useEffect(() => {
    if (!notification) return;
    setProgressPct(100);
    const start = Date.now();
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / AUTO_DISMISS_MS) * 100);
      setProgressPct(pct);
      if (elapsed >= AUTO_DISMISS_MS) {
        window.clearInterval(tick);
        onDismiss();
      }
    }, 80);
    return () => window.clearInterval(tick);
  }, [notification, onDismiss]);

  if (!notification) return null;

  const visual = getCategoryVisual(notification.type, isEn);
  const { Icon } = visual;
  const title = isEn ? notification.titleEn : notification.titleAr;
  const body = isEn ? notification.bodyEn : notification.bodyAr;
  const actionLabel = isEn
    ? notification.actionLabelEn || visual.cta
    : notification.actionLabelAr || visual.cta;

  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[9995] w-[min(calc(var(--vp-w,100vw)-1rem),30rem)] pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto relative overflow-hidden rounded-2xl border-2 ${visual.border} bg-gradient-to-br ${visual.accentBg} ${visual.glow} text-slate-100`}
      >
        <div className="p-3 sm:p-3.5 flex items-start gap-3">
          {/* Animated Category Crest */}
          <div className={`relative shrink-0 w-11 h-11 rounded-xl border ${visual.iconBg} flex items-center justify-center`}>
            <Icon className="w-5 h-5" />
            <span className="absolute -top-1 -end-1 w-3 h-3 rounded-full bg-white/90 flex items-center justify-center shadow">
              <BellRing className="w-2 h-2 text-slate-900" />
            </span>
          </div>

          {/* Copy */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black tracking-wide ${visual.pillClass}`}>
                {visual.badge}
              </span>
              {notification.offline && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-white/15 text-[10px] font-bold text-slate-300">
                  <WifiOff className="w-2.5 h-2.5 text-amber-300" />
                  <span>{isEn ? 'Offline Alert' : 'تنبيه بدون نت'}</span>
                </span>
              )}
              {queuedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-mono-nums font-black text-slate-200">
                  +{queuedCount}
                </span>
              )}
            </div>

            <div className="text-xs sm:text-sm font-black text-white leading-snug">
              {title}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed line-clamp-2">
              {body}
            </p>

            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAction(notification)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-transform active:scale-95 ${visual.btnClass}`}
              >
                {actionLabel}
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-slate-300 cursor-pointer"
              >
                {isEn ? 'Dismiss' : 'تجاهل'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={isEn ? 'Close notification' : 'إغلاق الإشعار'}
            className="shrink-0 w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Countdown Progress Bar */}
        <div className="h-1 w-full bg-black/40">
          <div
            className={`h-full ${visual.barClass} transition-[width] duration-75 ease-linear`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function UpdateNewsModal({
  isEn,
  onOpenSettingsNotifications,
  onClose,
}: {
  isEn: boolean;
  onOpenSettingsNotifications: () => void;
  onClose: () => void;
}) {
  const highlights = isEn
    ? [
        'Full lightweight / WebGL1 performance optimization on the Ultra Performance preset (up to 60 FPS, faster Lambert arena, lightweight textures, adaptive scaling).',
        'Real celebratory phone vibration (Haptics) on goals, heavy tackles, and demolitions.',
        'Real Firebase Cloud Messaging (FCM) push notifications + offline smart alerts with category controls.',
      ]
    : [
        'تحسين شامل للأداء على الأجهزة الاقتصادية والضعيفة في وضع الأداء الفائق (حتى 60 إطار بالثانية مع خامات وإضاءة خفيفة).',
        'اهتزاز احتفالي حقيقي للهاتف عند تسجيل الأهداف والتصادمات والتفجيرات.',
        'نظام إشعارات حقيقي عبر Firebase Cloud Messaging مع تنبيهات أوفلاين وتحكم كامل بكل نوع من الإعدادات.',
      ];

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/85 p-3"
      dir={isEn ? 'ltr' : 'rtl'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-violet-400/50 bg-[#0b1222] p-4 sm:p-5 shadow-2xl space-y-4 text-slate-100">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/50 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-violet-300" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">
                {isEn ? 'Champions Arena v2.6.0 News' : 'تحديث ملعب الأبطال 2.6.0'}
              </h3>
              <p className="text-[11px] text-violet-300 font-bold">
                {isEn ? 'Latest Release Highlights' : 'أبرز المزايا والتحسينات الجديدة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="space-y-2.5">
          {highlights.map((text, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] border border-white/10 p-3 text-xs text-slate-200 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettingsNotifications();
            }}
            className="flex-1 py-2.5 px-3 rounded-xl bg-violet-500 hover:bg-violet-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            {isEn ? 'Notification Settings' : 'إعدادات الإشعارات'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
          >
            {isEn ? 'Close' : 'إغلاق'}
          </button>
        </div>
      </div>
    </div>
  );
}
