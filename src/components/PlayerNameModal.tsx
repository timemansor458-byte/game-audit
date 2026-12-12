import React, { useMemo, useState } from 'react';
import { Check, Coins, Sparkles, UserCheck } from 'lucide-react';
import { DEFAULT_PLAYER_NAME, NAME_CHANGE_COIN_COST } from '../stadium/settings';

interface PlayerNameModalProps {
  isEn: boolean;
  numericId: string;
  initialName?: string;
  onConfirmName: (cleanName: string) => void;
}

const SUGGESTIONS_AR = ['صقر الملاعب', 'نجم التيربو', 'برق الساحة', 'ذئب الهجوم', 'فارس النيون', 'أسد المرمى'];
const SUGGESTIONS_EN = ['TurboHawk', 'NitroWolf', 'ApexStriker', 'NeonBlade', 'SkyDrift', 'ArenaAce'];

export const PlayerNameModal: React.FC<PlayerNameModalProps> = ({
  isEn,
  numericId,
  initialName,
  onConfirmName,
}) => {
  const startVal =
    initialName && initialName.trim() !== DEFAULT_PLAYER_NAME && initialName.trim() !== 'Arena Hero'
      ? initialName.trim().slice(0, 18)
      : '';
  const [draft, setDraft] = useState(startVal);
  const [error, setError] = useState<string | null>(null);

  const suggestions = useMemo(() => {
    const pool = isEn ? SUGGESTIONS_EN : SUGGESTIONS_AR;
    const suffix = numericId.slice(-2) || '77';
    return pool.slice(0, 3).map((base) => `${base} ${suffix}`.slice(0, 18));
  }, [isEn, numericId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim().replace(/\s+/g, ' ').slice(0, 18);
    if (clean.length < 2) {
      setError(
        isEn
          ? 'Please enter at least 2 characters for your nickname.'
          : 'يرجى كتابة اسم لا يقل عن حرفين.'
      );
      return;
    }
    if (clean === DEFAULT_PLAYER_NAME || clean.toLowerCase() === 'arena hero') {
      setError(
        isEn
          ? 'Please choose a unique nickname instead of the default name.'
          : 'اختر اسماً خاصاً بك بدلاً من الاسم الافتراضي «بطل الساحة».'
      );
      return;
    }
    setError(null);
    onConfirmName(clean);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/92 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      dir={isEn ? 'ltr' : 'rtl'}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Choose Your Player Name' : 'اختر اسمك في الملعب'}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[calc(var(--vp-h,100dvh)-0.75rem)] overflow-y-auto smooth-scroll-panel rounded-2xl bg-[#080f1c] border border-amber-400/40 shadow-2xl shadow-black/80 text-slate-100"
      >
        <div className="px-4 py-3 sm:px-5 sm:py-4 bg-gradient-to-l from-amber-950/60 via-[#0f1d35] to-[#080f1c] border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-400/15 border border-amber-400/50 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-black text-white leading-snug">
              {isEn ? 'Welcome! Choose Your Name' : 'أحسنت! اختر اسمك في اللعبة'}
            </h2>
            <p className="text-[11px] text-slate-300/85">
              {isEn
                ? `This name appears above your car & in online matches (ID: ${numericId})`
                : `سيظهر هذا الاسم فوق سيارتك وفي المباريات الأونلاين (ID: ${numericId})`}
            </p>
          </div>
        </div>

        <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-black text-slate-200">
              {isEn ? 'Player Nickname (2–18 chars)' : 'اسم اللاعب (من 2 إلى 18 حرفاً)'}
            </label>
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value.slice(0, 18));
                if (error) setError(null);
              }}
              maxLength={18}
              autoFocus
              placeholder={isEn ? 'e.g. TurboKing' : 'مثال: صقر التيربو'}
              className="w-full px-3.5 py-3 rounded-xl bg-[#0d172a] border border-white/20 focus:border-amber-400 focus:outline-none text-sm font-black text-white placeholder:text-slate-500"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>{isEn ? 'First setup is FREE' : 'التعيين لأول مرة مجاني'}</span>
              <span className="font-mono">{draft.trim().length}/18</span>
            </div>
          </div>

          {/* Quick suggestions */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-sky-400" />
              <span>{isEn ? 'Quick suggestions:' : 'اقتراحات سريعة:'}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    setDraft(sug);
                    setError(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/45 text-[11px] font-bold text-slate-200 cursor-pointer transition-colors"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl px-3 py-2 bg-rose-500/15 border border-rose-400/45 text-rose-200 text-xs font-bold">
              {error}
            </div>
          )}

          <div className="rounded-xl px-3 py-2.5 bg-amber-500/10 border border-amber-400/25 flex items-center gap-2 text-[11px] text-amber-200/90">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {isEn
                ? `You can change your name later in Settings for ${NAME_CHANGE_COIN_COST} in-game coins (earned by playing).`
                : `يمكنك تغيير اسمك لاحقاً من الإعدادات مقابل ${NAME_CHANGE_COIN_COST} عملة من تجميعك داخل اللعبة (بدون أموال حقيقية).`}
            </span>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-l from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-900/30 transition-all"
          >
            <Check className="w-4 h-4" />
            <span>{isEn ? 'Save Name & Enter Arena' : 'تأكيد الاسم ودخول الساحة'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
