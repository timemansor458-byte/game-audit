import { useEffect, useMemo, useState } from 'react';
import {
  Car,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getCarThumbnails, loadAndRenderCarThumbnails } from '../stadium/carThumbnails';
import {
  createEmptyPartThumbnails,
  getCachedPartThumbnails,
  loadAndRenderPartThumbnailsAsync,
} from '../stadium/partThumbnails';
import {
  getUsedRedeemCodes,
  STORE_PACKAGES,
  StorePackageCategory,
  verifyAndRedeemCode,
} from '../stadium/progression';
import { CarModelId, GoalExplosionId, LanguageId, QualityPresetId } from '../stadium/types';

export function RedeemModal({
  lang = 'ar',
  quality,
  playerId,
  unlockedExclusives,
  unlockedCars,
  unlockedExplosions = [],
  onCodeSuccess,
  onClose,
}: {
  lang?: LanguageId;
  quality?: QualityPresetId;
  playerId: string;
  unlockedExclusives: string[];
  unlockedCars: CarModelId[];
  unlockedExplosions?: GoalExplosionId[];
  onCodeSuccess: (rewardType: string, customName?: string) => void;
  onClose: () => void;
}) {
  const isEn = lang === 'en';
  const [codeInput, setCodeInput] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [usedCount, setUsedCount] = useState(() => getUsedRedeemCodes().length);
  const [activeCategory, setActiveCategory] = useState<'all' | StorePackageCategory>('all');
  const [thumbs, setThumbs] = useState(() => getCarThumbnails());
  const [partThumbs, setPartThumbs] = useState(() => getCachedPartThumbnails() ?? createEmptyPartThumbnails());
  const visiblePackages = useMemo(
    () =>
      activeCategory === 'all'
        ? STORE_PACKAGES
        : STORE_PACKAGES.filter((p) => p.category === activeCategory),
    [activeCategory]
  );

  useEffect(() => {
    let alive = true;
    // Defer thumbnail WebGL generation until after the modal paints and serialize car -> part renderers
    const timer = window.setTimeout(() => {
      if (!alive) return;
      void loadAndRenderCarThumbnails((partial) => {
        if (alive) setThumbs(partial);
      }, quality)
        .then((rendered) => {
          if (alive) setThumbs(rendered);
        })
        .finally(() => {
          if (!alive || getCachedPartThumbnails()) return;
          void loadAndRenderPartThumbnailsAsync((partial) => {
            if (alive) setPartThumbs(partial);
          }, quality).then((rendered) => {
            if (alive) setPartThumbs(rendered);
          });
        });
    }, 120);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [quality]);

  const handleCopyId = () => {
    try {
      void navigator.clipboard.writeText(playerId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    const res = verifyAndRedeemCode(codeInput, playerId);
    if (!res.ok) {
      setStatusError(res.message);
      return;
    }
    setCodeInput('');
    setUsedCount(getUsedRedeemCodes().length);
    if (res.rewardType) {
      onCodeSuccess(res.rewardType, res.customName);
    }
  };

  const handleClose = () => {
    setCodeInput('');
    setCopiedId(false);
    setStatusError(null);
    setActiveCategory('all');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center bg-[#050811]/82 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'VIP Redeem Code' : 'تفعيل كود المتجر VIP'}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-[#0b101c]/98 p-3 sm:p-5 shadow-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] store-scroll-slider">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500/18 border border-amber-400/50 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-[clamp(0.9rem,2.4vw,1.125rem)] font-black text-white">
                {isEn ? 'Redeem VIP Bundle Code' : 'تفعيل كود الشحن والباقات الحصرية'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isEn
                  ? 'Instant offline verification linked to your Player ID'
                  : 'نظام تحقق فوري أوفلاين مرتبط بمعرّف حسابك الخاص'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={isEn ? 'Close redeem modal' : 'إغلاق نافذة التفعيل'}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Player ID Box with Copy Button */}
        <div className="mb-4 rounded-xl bg-[#101827] border border-sky-400/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-sky-300 mb-0.5">
              {isEn ? 'Your Player ID' : 'معرّف اللاعب الخاص بك (Player ID)'}
            </div>
            <div className="text-[11px] text-slate-400">
              {isEn
                ? 'Share this ID when purchasing a bundle so the code is bound to your account'
                : 'أرسل هذا المعرف عند شراء الباقة للحصول على كود يعمل على حسابك فقط'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              className="font-mono-nums text-base sm:text-lg font-black tracking-widest px-3.5 py-1.5 rounded-lg bg-[#070b13] border border-white/15 text-amber-300 select-all"
            >
              {playerId}
            </span>
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              {copiedId ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Copied' : 'تم النسخ'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Copy' : 'نسخ'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Code Input Form */}
        <form onSubmit={handleSubmit} className="mb-5 rounded-xl bg-[#111827] border border-white/12 p-3.5">
          <label htmlFor="redeem-code-input" className="block text-xs font-bold text-slate-200 mb-2">
            {isEn ? (
              <>
                Enter activation code (e.g. <span dir="ltr" className="font-mono-nums text-amber-300">RL26-BLACK_HOLE-XXXXXX</span> or <span dir="ltr" className="font-mono-nums text-sky-300">RL26-PHANTOM_GT-XXXXXX</span>)
              </>
            ) : (
              <>
                أدخل كود التفعيل (مثال: <span dir="ltr" className="font-mono-nums text-amber-300">RL26-BLACK_HOLE-XXXXXX</span> أو <span dir="ltr" className="font-mono-nums text-pink-300">RL26-SKY_SQUADRON-N...-XXXXXX</span>)
              </>
            )}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="redeem-code-input"
              type="text"
              dir="ltr"
              value={codeInput}
              onChange={(e) => {
                setStatusError(null);
                setCodeInput(e.target.value.toUpperCase());
              }}
              placeholder="RL26-PACKAGE-SIG6 or RL26-SKY_SQUADRON-N...-SIG6"
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#070b13] border border-amber-400/40 focus:border-amber-400 outline-none text-sm font-mono-nums font-black text-white tracking-wider uppercase"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isEn ? 'Redeem Code' : 'تفعيل الكود'}</span>
            </button>
          </div>

          {statusError && (
            <div className="mt-2.5 rounded-lg bg-red-500/15 border border-red-400/50 px-3 py-2 text-xs font-bold text-red-200">
              {statusError}
            </div>
          )}

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>
              {isEn
                ? 'Protected against duplicate or other-player codes'
                : 'حماية ضد تكرار الكود أو استخدام كود لاعب آخر'}
            </span>
            <span className="font-mono-nums">
              {isEn ? `Redeemed: ${usedCount}` : `الأكواد المفعّلة: ${usedCount}`}
            </span>
          </div>
        </form>

        {/* VIP Real-Money Packages Showcase */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
              <Crown className="w-4 h-4" />
              <span>{isEn ? 'VIP Exclusive Store Bundles' : 'الباقات والسيارات الحصرية (VIP Store)'}</span>
            </div>
            <span className="text-[11px] text-slate-400">
              {isEn ? 'Unlocked instantly upon redemption' : 'تُفتح فوراً عند تفعيل الكود'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {(
              [
                {
                  id: 'all',
                  labelAr: `الكل (${STORE_PACKAGES.length})`,
                  labelEn: `All (${STORE_PACKAGES.length})`,
                },
                {
                  id: 'explosions',
                  labelAr: `انفجارات VIP (${STORE_PACKAGES.filter((p) => p.category === 'explosions').length} منفردة)`,
                  labelEn: `VIP Explosions (${STORE_PACKAGES.filter((p) => p.category === 'explosions').length})`,
                },
                {
                  id: 'cars',
                  labelAr: `سيارات VIP (${STORE_PACKAGES.filter((p) => p.category === 'cars').length})`,
                  labelEn: `VIP Cars (${STORE_PACKAGES.filter((p) => p.category === 'cars').length})`,
                },
                {
                  id: 'bundles',
                  labelAr: `الحزم الشاملة (${STORE_PACKAGES.filter((p) => p.category === 'bundles').length})`,
                  labelEn: `Bundles (${STORE_PACKAGES.filter((p) => p.category === 'bundles').length})`,
                },
              ] as const
            ).map((tab) => {
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-[#101827] border-white/12 text-slate-300 hover:border-amber-400/50 hover:text-white'
                  }`}
                >
                  {isEn ? tab.labelEn : tab.labelAr}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visiblePackages.map((pkg) => {
              const isSingleExplosion =
                pkg.category === 'explosions' && pkg.goalExplosions.length === 1 && pkg.carIds.length === 0;
              const allCarsOwned =
                pkg.carIds.length > 0 && pkg.carIds.every((cid) => unlockedCars.includes(cid));
              const allExplosionsOwned =
                pkg.goalExplosions.length > 0 &&
                pkg.goalExplosions.every((eid) => unlockedExplosions.includes(eid));
              const isRedeemed =
                unlockedExclusives.includes('VIP_ALL_LEGENDS') ||
                unlockedExclusives.includes(pkg.rewardType) ||
                (pkg.category === 'explosions' &&
                  (unlockedExclusives.includes('VIP_EXPLOSIONS_PACK') || allExplosionsOwned)) ||
                (pkg.rewardType === 'VIP_EXPLOSIONS_PACK' && allExplosionsOwned) ||
                (pkg.category === 'cars' && allCarsOwned);
              const firstExplosion = pkg.goalExplosions[0];
              const firstTrim = pkg.chassisTrims[0];
              const firstWheel = pkg.wheelStyles[0];

              return (
                <div
                  key={pkg.rewardType}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                    isRedeemed
                      ? 'bg-[#082217] border-emerald-400/60'
                      : 'bg-[#0e1523] border-white/12'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5 min-w-0">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: pkg.accentColor }} />
                        <span className="truncate">{pkg.title}</span>
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono-nums px-2 py-0.5 rounded bg-black/55 border border-white/15 text-[11px] font-black text-amber-300 shrink-0"
                      >
                        {pkg.priceLabel}
                      </span>
                    </div>

                    {/* Visual Showcase Strip */}
                    {isSingleExplosion && firstExplosion ? (
                      <div className="h-24 rounded-lg bg-[#070b14] border border-white/10 overflow-hidden relative mb-2.5">
                        {partThumbs.goalExplosions[firstExplosion] ? (
                          <img
                            src={partThumbs.goalExplosions[firstExplosion]}
                            alt={pkg.title}
                            decoding="async"
                            className="w-full h-full object-cover"
                            draggable={false}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#091224] to-[#060912]">
                            <Sparkles className="w-6 h-6 opacity-60" style={{ color: pkg.accentColor }} />
                          </div>
                        )}
                        <span
                          className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 border text-[9px] font-black"
                          style={{ borderColor: `${pkg.accentColor}88`, color: pkg.accentColor }}
                        >
                          {isEn ? 'Standalone Goal FX' : 'انفجار هدف مستقل'}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                        <div className="col-span-2 h-20 rounded-lg bg-[#070b14] border border-white/10 overflow-hidden flex items-center justify-center relative">
                          {pkg.carIds.length === 1 ? (
                            thumbs[pkg.carIds[0]] ? (
                              <img
                                src={thumbs[pkg.carIds[0]]}
                                alt={pkg.title}
                                decoding="async"
                                className="w-full h-full object-contain"
                                draggable={false}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#091224] to-[#060912]">
                                <Car className="w-8 h-8 opacity-75 animate-pulse" style={{ color: pkg.accentColor }} />
                              </div>
                            )
                          ) : pkg.carIds.length > 1 ? (
                            <div className="grid grid-cols-2 grid-rows-2 w-full h-full gap-0.5 p-0.5">
                              {pkg.carIds.slice(0, 4).map((cid) =>
                                thumbs[cid] ? (
                                  <img
                                    key={cid}
                                    src={thumbs[cid]}
                                    alt={cid}
                                    decoding="async"
                                    className="w-full h-full object-contain bg-[#09111f] rounded"
                                    draggable={false}
                                  />
                                ) : (
                                  <div key={cid} className="w-full h-full bg-[#09111f] rounded" />
                                )
                              )}
                            </div>
                          ) : pkg.goalExplosions.length > 1 ? (
                            <div className="grid grid-cols-3 grid-rows-2 w-full h-full gap-0.5 p-0.5">
                              {pkg.goalExplosions.slice(0, 6).map((eid) =>
                                partThumbs.goalExplosions[eid] ? (
                                  <img
                                    key={eid}
                                    src={partThumbs.goalExplosions[eid]}
                                    alt={eid}
                                    decoding="async"
                                    className="w-full h-full object-cover rounded"
                                    draggable={false}
                                  />
                                ) : (
                                  <div key={eid} className="w-full h-full bg-[#09111f] rounded" />
                                )
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-amber-300">
                              <Coins className="w-7 h-7" />
                              <span className="font-mono-nums text-sm font-black">
                                +{pkg.bonusCoins.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {pkg.bonusCoins > 0 && (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 border border-amber-400/40 text-[9px] font-black text-amber-300 font-mono-nums">
                              +{pkg.bonusCoins.toLocaleString()} {isEn ? 'Coins' : 'عملة'}
                            </span>
                          )}
                        </div>

                        <div className="h-20 rounded-lg bg-[#070b14] border border-white/10 overflow-hidden flex flex-col items-center justify-center relative">
                          {firstExplosion && partThumbs.goalExplosions[firstExplosion] ? (
                            <img
                              src={partThumbs.goalExplosions[firstExplosion]}
                              alt={firstExplosion}
                              decoding="async"
                              className="w-full h-full object-cover"
                              draggable={false}
                            />
                          ) : firstWheel && partThumbs.wheelStyles[firstWheel] ? (
                            <img
                              src={partThumbs.wheelStyles[firstWheel]}
                              alt={firstWheel}
                              decoding="async"
                              className="w-full h-full object-contain p-1"
                              draggable={false}
                            />
                          ) : firstTrim && partThumbs.chassisTrims[firstTrim] ? (
                            <img
                              src={partThumbs.chassisTrims[firstTrim]}
                              alt={firstTrim}
                              decoding="async"
                              className="w-full h-full object-cover"
                              draggable={false}
                            />
                          ) : (
                            <Sparkles className="w-5 h-5 opacity-55" style={{ color: pkg.accentColor }} />
                          )}
                          <span className="absolute bottom-0.5 inset-x-0.5 text-center rounded bg-black/75 text-[8px] font-bold text-slate-200 truncate px-1">
                            {firstExplosion
                              ? pkg.goalExplosions.length > 1
                                ? isEn ? `${pkg.goalExplosions.length} Goal FX` : `${pkg.goalExplosions.length} انفجارات`
                                : isEn ? 'Goal FX' : 'انفجار هدف'
                              : pkg.carIds.length > 0
                                ? isEn ? 'VIP Car' : 'سيارة VIP'
                                : isEn ? 'Coins Pack' : 'حزمة عملات'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Worth-buying Perks Badges */}
                    <div className="flex flex-wrap gap-1 mb-1">
                      {pkg.perks.map((perk) => (
                        <span
                          key={perk}
                          className="px-1.5 py-0.5 rounded bg-white/6 border border-white/10 text-[10px] font-bold text-slate-200"
                        >
                          {perk}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/8 text-[11px]">
                    <span dir="ltr" className="font-mono-nums font-bold text-slate-400">
                      {pkg.rewardType}
                    </span>
                    {isRedeemed ? (
                      <span className="inline-flex items-center gap-1 font-black text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Owned' : 'مفعّلة'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                        <Lock className="w-3 h-3" />
                        <span>{isEn ? 'Code Required' : 'يتطلب كود'}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RedeemAlertModal({
  lang = 'ar',
  alertInfo,
  onClose,
}: {
  lang?: LanguageId;
  alertInfo: { rewardType: string; summary: string } | null;
  onClose: () => void;
}) {
  if (!alertInfo) return null;
  const isEn = lang === 'en';
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="alertdialog"
      aria-modal="true"
      aria-label={isEn ? 'Redeemed Successfully' : 'تم التفعيل بنجاح'}
    >
      <div className="w-full max-w-sm max-h-[calc(var(--vp-h,100dvh)-0.75rem)] overflow-y-auto smooth-scroll-panel rounded-2xl border-2 border-emerald-400/75 bg-[#0b1519] p-4 sm:p-5 text-center shadow-2xl">
        <div className="mx-auto mb-3 w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7 text-emerald-300" />
        </div>
        <h3 className="text-lg font-black text-white mb-1">
          {isEn ? 'Redeemed! Bundle:' : 'تم التفعيل! الباقة:'}{' '}
          <span dir="ltr" className="font-mono-nums text-amber-300">{alertInfo.rewardType}</span>
        </h3>
        <p className="text-xs text-slate-300 mb-4 leading-relaxed">
          {alertInfo.summary}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black cursor-pointer"
        >
          {isEn ? 'Awesome, Continue' : 'ممتاز، استمرار'}
        </button>
      </div>
    </div>
  );
}
