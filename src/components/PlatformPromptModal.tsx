import { Monitor, Smartphone } from 'lucide-react';
import { DevicePlatform, LanguageId } from '../stadium/types';

export function PlatformPromptModal({
  lang = 'ar',
  onSelectPlatform,
}: {
  lang?: LanguageId;
  onSelectPlatform: (platform: DevicePlatform) => void;
}) {
  const isEn = lang === 'en';
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/88 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Select device platform' : 'اختيار نوع الجهاز'}
    >
      <div className="w-full max-w-xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] smooth-scroll-panel rounded-2xl border border-white/15 bg-[#0b101c] p-3.5 sm:p-6 shadow-2xl text-center">
        <h1 className="text-[clamp(1.05rem,3vw,1.5rem)] font-black text-white mb-1">
          {isEn ? 'Welcome to Champions Stadium 3D' : 'مرحباً بك في ملعب الأبطال 3D'}
        </h1>
        <p className="text-[clamp(0.7rem,1.7vw,0.875rem)] text-slate-300 mb-3 sm:mb-5">
          {isEn
            ? 'Choose your device now to configure controls and performance presets automatically (saved permanently)'
            : 'اختر جهازك الآن لضبط أزرار التحكم وجودة الأداء تلقائياً (يُحفظ هذا الاختيار ولن يظهر مجدداً)'}
        </p>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          <button
            type="button"
            onClick={() => onSelectPlatform('pc')}
            className="group flex flex-col items-center gap-2 sm:gap-3 rounded-xl border-2 border-sky-400/40 bg-[#101829] hover:bg-[#16223a] hover:border-sky-400 p-3 sm:p-5 text-center transition-colors cursor-pointer"
          >
            <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300">
              <Monitor className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <div>
              <div className="text-xs sm:text-base font-black text-white mb-0.5 sm:mb-1">
                {isEn ? 'PC (Windows / Desktop)' : 'كمبيوتر (Windows / PC)'}
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400 leading-relaxed">
                {isEn
                  ? 'Keyboard or controller support, hide touch controls, medium & high graphics presets'
                  : 'تحكم بالكيبورد أو يد التحكم، إخفاء أزرار اللمس، وجودة رسوميات متوسطة وعالية'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectPlatform('mobile')}
            className="group flex flex-col items-center gap-2 sm:gap-3 rounded-xl border-2 border-emerald-400/45 bg-[#0f1d1b] hover:bg-[#152925] hover:border-emerald-400 p-3 sm:p-5 text-center transition-colors cursor-pointer"
          >
            <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
              <Smartphone className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <div>
              <div className="text-xs sm:text-base font-black text-white mb-0.5 sm:mb-1">
                {isEn ? 'Phone / Tablet (Mobile)' : 'هاتف / تابلت (Mobile)'}
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400 leading-relaxed">
                {isEn
                  ? 'Analog stick or arrow controls, HUD layout editor, and smooth performance on budget phones'
                  : 'عصا تحكم أنالوج أو أسهم، محرر أماكن الأزرار، وأداء خفيف وسلس حتى على الهواتف الاقتصادية'}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
