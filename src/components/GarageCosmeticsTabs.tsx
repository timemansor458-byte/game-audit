import { useEffect, useMemo, useState } from 'react';
import { Check, Coins, Flag, Search, Sparkles, X } from 'lucide-react';
import {
  DECAL_CATALOG,
  DECAL_COLOR_PRESETS,
  DECAL_COLOR_WHEEL_PRICE,
  FLAG_PRICE,
  FlagRegion,
  FUN_ANTENNAS,
  getDecalPreviewDataUrl,
  getFlagPreviewDataUrl,
  TOPPER_CATALOG,
  WORLD_FLAGS,
} from '../stadium/cosmeticsData';
import { DEFAULT_UNLOCKED_COLORS, sortByPriceAsc } from '../stadium/settings';
import {
  CarCustomization,
  DecalStyleId,
  GarageFocusArea,
  TopperStyleId,
  UnlockedPartsState,
} from '../stadium/types';
import { ColorWheelPicker } from './ColorWheelPicker';

interface SharedCosmeticProps {
  isEn: boolean;
  isP2: boolean;
  coins: number;
  current: CarCustomization;
  previewCustom: CarCustomization;
  unlockedParts?: UnlockedPartsState;
  onEquip: (patch: Partial<CarCustomization>) => void;
  onPreview: (patch: Partial<CarCustomization>, reason: string) => void;
  onBuyAndEquip: (
    category: keyof UnlockedPartsState,
    partId: string,
    price: number,
    patch: Partial<CarCustomization>,
    focus: GarageFocusArea
  ) => void;
  onFocus: (area: GarageFocusArea) => void;
}

export function DecalsShopSection({
  isEn,
  isP2,
  coins,
  current,
  previewCustom,
  unlockedParts,
  onEquip,
  onPreview,
  onBuyAndEquip,
  onFocus,
}: SharedCosmeticProps) {
  const ownedSet = useMemo(
    () => new Set<string>(['none', 'racing_stripes', ...(unlockedParts?.decalStyles ?? [])]),
    [unlockedParts?.decalStyles]
  );
  const ownedColorsSet = useMemo(
    () =>
      new Set<string>([
        ...DEFAULT_UNLOCKED_COLORS.map((c) => c.toLowerCase()),
        ...(unlockedParts?.colors ?? []).map((c) => c.toLowerCase()),
      ]),
    [unlockedParts?.colors]
  );
  const wheelUnlocked = isP2 || Boolean(unlockedParts?.colorWheels?.includes('decal'));

  const sortedSwatches = useMemo(() => sortByPriceAsc(DECAL_COLOR_PRESETS), []);
  const sortedDecals = useMemo(
    () => sortByPriceAsc(DECAL_CATALOG.filter((d) => d.id !== 'none')),
    []
  );

  const activeDecal: DecalStyleId = current.decalStyle ?? 'none';
  const activeColor = previewCustom.decalColor ?? current.decalColor ?? '#ffffff';
  const [debouncedColor, setDebouncedColor] = useState(activeColor);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedColor(activeColor);
    }, 110);
    return () => window.clearTimeout(t);
  }, [activeColor]);

  return (
    <div className="space-y-3 mb-4">
      {/* Header + Remove Decal Action */}
      <div className="rounded-xl bg-[#0d1b2a] border border-cyan-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-cyan-200 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>
            {isEn
              ? 'All decals & custom colors unlock with coins (no VIP) & stay visible on both teams!'
              : 'جميع الوشوم والألوان تُفتح بالتجميع العادي بدون VIP وتبقى ظاهرة في الفريقين!'}
          </span>
        </span>
        {activeDecal !== 'none' && (
          <button
            type="button"
            onClick={() => {
              onEquip({ decalStyle: 'none' });
              onFocus('paint');
            }}
            className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-400/45 text-red-200 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>{isEn ? 'Remove Decal' : 'إزالة الوشم'}</span>
          </button>
        )}
      </div>

      {/* Decal Color Wheel (Highest Tier) + Paid Swatches Descending */}
      <div className="space-y-2.5 rounded-xl bg-[#111827] border border-white/10 p-3">
        <ColorWheelPicker
          slotLabel={isEn ? 'Decal Ink' : 'حبر الوشم'}
          price={DECAL_COLOR_WHEEL_PRICE}
          unlocked={wheelUnlocked}
          value={activeColor}
          coins={coins}
          isEn={isEn}
          onPreviewColor={(hex) => {
            onPreview(
              { decalColor: hex },
              isEn
                ? `Previewing custom decal color — Unlock Color Wheel (${DECAL_COLOR_WHEEL_PRICE} Coins)`
                : `معاينة لون الوشم المخصص — افتح دائرة الألوان (${DECAL_COLOR_WHEEL_PRICE} عملة)`
            );
            onFocus('paint');
          }}
          onSelectColor={(hex) => {
            onEquip({ decalColor: hex });
            onFocus('paint');
          }}
          onBuyWheel={(pickedHex) => {
            onBuyAndEquip(
              'colorWheels',
              'decal',
              DECAL_COLOR_WHEEL_PRICE,
              { decalColor: pickedHex },
              'paint'
            );
          }}
        />

        <div>
          <div className="text-xs font-black text-white mb-2">
            {isEn ? 'Decal Colors (Sorted Highest Price First)' : 'ألوان الوشم الجاهزة (الأغلى أولاً)'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {sortedSwatches.map((sw) => {
              const hexLower = sw.hex.toLowerCase();
              const isColorOwned = isP2 || ownedColorsSet.has(hexLower);
              const selected = activeColor.toLowerCase() === hexLower;
              const canAfford = coins >= sw.price;
              return (
                <div
                  key={sw.hex}
                  onClick={() => {
                    if (isColorOwned) {
                      onEquip({ decalColor: sw.hex });
                      onFocus('paint');
                    } else {
                      onPreview(
                        { decalColor: sw.hex },
                        isEn
                          ? `Previewing ${sw.labelEn} (${sw.price} Coins)`
                          : `معاينة لون ${sw.labelAr} (${sw.price} عملة)`
                      );
                      onFocus('paint');
                    }
                  }}
                  className={`rounded-lg border p-1.5 flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#092119] border-emerald-400'
                      : isColorOwned
                        ? 'bg-[#0b1220] border-white/12 hover:border-sky-400/50'
                        : 'bg-[#0b101b] border-white/10 hover:border-amber-400/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-5 h-5 rounded-md border border-white/40 shrink-0"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <span className="text-[10px] font-bold text-slate-200 truncate">
                      {isEn ? sw.labelEn : sw.labelAr}
                    </span>
                  </div>
                  {isColorOwned ? (
                    selected ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[9px] font-black text-sky-300 shrink-0">
                        {isEn ? 'Use' : 'اختر'}
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={(e) => {
                        e.stopPropagation();
                        onBuyAndEquip('colors', hexLower, sw.price, { decalColor: sw.hex }, 'paint');
                      }}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-black inline-flex items-center gap-0.5 shrink-0 ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Coins className="w-2.5 h-2.5" />
                      <span className="font-mono-nums">{sw.price}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Decals Grid (No 'none' card, sorted strictly descending by price) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        {sortedDecals.map((d) => {
          const isOwned = isP2 || ownedSet.has(d.id);
          const isEquipped = activeDecal === d.id && previewCustom.decalStyle === d.id;
          const isPreviewing = previewCustom.decalStyle === d.id && activeDecal !== d.id;
          const canAfford = coins >= d.price;
          const previewUrl = getDecalPreviewDataUrl(d.id, debouncedColor);

          return (
            <div
              key={d.id}
              onClick={() => {
                if (isOwned) {
                  onEquip({ decalStyle: d.id });
                  onFocus('paint');
                } else {
                  onPreview(
                    { decalStyle: d.id, decalColor: activeColor || d.defaultColor },
                    isEn
                      ? `Previewing decal: ${d.nameEn} (${d.price} Coins)`
                      : `معاينة الوشم: ${d.nameAr} (${d.price} عملة)`
                  );
                  onFocus('paint');
                }
              }}
              className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 cursor-pointer transition-colors ${
                isEquipped
                  ? 'bg-[#092119] border-emerald-400'
                  : isPreviewing
                    ? 'bg-[#1f1909] border-amber-400'
                    : isOwned
                      ? 'bg-[#111827] border-white/12 hover:border-sky-400/50'
                      : 'bg-[#0e131e] border-white/10 hover:border-amber-400/60'
              }`}
            >
              <div>
                <div className="w-full h-16 rounded-lg bg-[#08101c] border border-white/8 overflow-hidden flex items-center justify-center mb-1.5">
                  <img src={previewUrl} alt={d.nameEn} className="w-14 h-14 object-contain" draggable={false} />
                </div>
                <div className="text-xs font-black text-white truncate">{isEn ? d.nameEn : d.nameAr}</div>
                <div className="text-[10px] text-sky-300 font-semibold">{isEn ? d.tagEn : d.tagAr}</div>
              </div>

              {isEquipped ? (
                <div className="w-full py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1">
                  <Check className="w-3 h-3" />
                  <span>{isEn ? 'Equipped' : 'مجهّز'}</span>
                </div>
              ) : isOwned ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEquip({ decalStyle: d.id });
                    onFocus('paint');
                  }}
                  className="w-full py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-[11px] font-black cursor-pointer"
                >
                  {isEn ? 'Equip' : 'تجهيز'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={(e) => {
                    e.stopPropagation();
                    onBuyAndEquip('decalStyles', d.id, d.price, { decalStyle: d.id }, 'paint');
                  }}
                  className={`w-full py-1 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span className="font-mono-nums">{d.price}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ToppersShopSection({
  isEn,
  isP2,
  coins,
  current,
  previewCustom,
  unlockedParts,
  topperThumbs,
  onEquip,
  onPreview,
  onBuyAndEquip,
  onFocus,
}: SharedCosmeticProps & { topperThumbs: Partial<Record<TopperStyleId, string>> }) {
  const ownedSet = useMemo(
    () => new Set<string>(['none', ...(unlockedParts?.topperStyles ?? [])]),
    [unlockedParts?.topperStyles]
  );
  const sortedToppers = useMemo(
    () => sortByPriceAsc(TOPPER_CATALOG.filter((t) => t.id !== 'none')),
    []
  );
  const activeTopper: TopperStyleId = current.topperStyle ?? 'none';

  return (
    <div className="space-y-3 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 text-[11px] font-bold text-slate-300">
        <span className="text-emerald-300">
          {isEn
            ? `${sortedToppers.length} Sculpted 3D Hats · Normal Coins Only (Highest Price First)`
            : `${sortedToppers.length} طاقية 3D محسّنة · بالعملات العادية (الأغلى أولاً)`}
        </span>
        {activeTopper !== 'none' && (
          <button
            type="button"
            onClick={() => {
              onEquip({ topperStyle: 'none' });
              onFocus('roof');
            }}
            className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-400/45 text-red-200 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>{isEn ? 'Remove Hat' : 'إزالة الطاقية'}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        {sortedToppers.map((t) => {
          const isOwned = isP2 || ownedSet.has(t.id);
          const isEquipped = activeTopper === t.id && (previewCustom.topperStyle ?? 'none') === t.id;
          const isPreviewing = (previewCustom.topperStyle ?? 'none') === t.id && activeTopper !== t.id;
          const canAfford = coins >= t.price;
          const thumb = topperThumbs[t.id];

          return (
            <div
              key={t.id}
              onClick={() => {
                if (isOwned) {
                  onEquip({ topperStyle: t.id });
                  onFocus('roof');
                } else {
                  onPreview(
                    { topperStyle: t.id },
                    isEn
                      ? `Previewing topper: ${t.nameEn} (${t.price} Coins)`
                      : `معاينة الطاقية: ${t.nameAr} (${t.price} عملة)`
                  );
                  onFocus('roof');
                }
              }}
              className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 cursor-pointer transition-colors ${
                isEquipped
                  ? 'bg-[#092119] border-emerald-400'
                  : isPreviewing
                    ? 'bg-[#1f1909] border-amber-400'
                    : isOwned
                      ? 'bg-[#111827] border-white/12 hover:border-sky-400/50'
                      : 'bg-[#0e131e] border-white/10 hover:border-amber-400/60'
              }`}
            >
              <div>
                <div className="w-full h-16 rounded-lg bg-[#070c16] border border-white/8 overflow-hidden flex items-center justify-center mb-1.5">
                  {thumb ? (
                    <img src={thumb} alt={t.nameEn} className="w-full h-full object-cover" draggable={false} />
                  ) : (
                    <span className="text-2xl">{t.emoji}</span>
                  )}
                </div>
                <div className="text-xs font-black text-white truncate">{isEn ? t.nameEn : t.nameAr}</div>
              </div>

              {isEquipped ? (
                <div className="w-full py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1">
                  <Check className="w-3 h-3" />
                  <span>{isEn ? 'Equipped' : 'مجهّز'}</span>
                </div>
              ) : isOwned ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEquip({ topperStyle: t.id });
                    onFocus('roof');
                  }}
                  className="w-full py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-[11px] font-black cursor-pointer"
                >
                  {isEn ? 'Equip' : 'تجهيز'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={(e) => {
                    e.stopPropagation();
                    onBuyAndEquip('topperStyles', t.id, t.price, { topperStyle: t.id }, 'roof');
                  }}
                  className={`w-full py-1 rounded-lg text-[11px] font-black flex items-center justify-center gap-1 ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span className="font-mono-nums">{t.price}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type AntennaFilterTab = 'arab' | 'europe' | 'asia' | 'americas' | 'africa' | 'oceania' | 'antennas' | 'all';

export function FlagsAndAntennasShopSection({
  isEn,
  isP2,
  coins,
  current,
  previewCustom,
  unlockedParts,
  onEquip,
  onPreview,
  onBuyAndEquip,
  onFocus,
}: SharedCosmeticProps) {
  const [regionTab, setRegionTab] = useState<AntennaFilterTab>('arab');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(36);

  useEffect(() => {
    setVisibleLimit(36);
  }, [regionTab]);

  const ownedSet = useMemo(
    () => new Set<string>(['none', ...(unlockedParts?.antennas ?? [])]),
    [unlockedParts?.antennas]
  );
  const activeAnt = current.antennaId ?? 'none';
  const prevAnt = previewCustom.antennaId ?? 'none';

  const normalizedQ = query.trim().toLowerCase();
  const arabCount = useMemo(
    () => WORLD_FLAGS.filter((f) => f.region === 'arab').length,
    []
  );

  const filteredFlags = useMemo(() => {
    if (regionTab === 'antennas' && !normalizedQ) return [];
    return WORLD_FLAGS.filter((f) => {
      if (normalizedQ) {
        return (
          f.nameAr.toLowerCase().includes(normalizedQ) ||
          f.nameEn.toLowerCase().includes(normalizedQ) ||
          f.code.toLowerCase().includes(normalizedQ)
        );
      }
      return regionTab === 'all' || f.region === (regionTab as FlagRegion);
    });
  }, [regionTab, normalizedQ]);

  const filteredAntennas = useMemo(() => {
    if (regionTab !== 'antennas' && regionTab !== 'all' && !normalizedQ) return [];
    const list = !normalizedQ
      ? FUN_ANTENNAS
      : FUN_ANTENNAS.filter(
          (a) => a.nameAr.toLowerCase().includes(normalizedQ) || a.nameEn.toLowerCase().includes(normalizedQ)
        );
    return sortByPriceAsc(list);
  }, [regionTab, normalizedQ]);

  const filterPills: ReadonlyArray<{ id: AntennaFilterTab; label: string }> = [
    { id: 'arab', label: isEn ? `Arab (${arabCount})` : `عربية (${arabCount})` },
    { id: 'antennas', label: isEn ? `3D Antennas (${FUN_ANTENNAS.length})` : `أنتينات 3D (${FUN_ANTENNAS.length})` },
    { id: 'europe', label: isEn ? 'Europe' : 'أوروبا' },
    { id: 'asia', label: isEn ? 'Asia' : 'آسيا' },
    { id: 'americas', label: isEn ? 'Americas' : 'الأمريكيتان' },
    { id: 'africa', label: isEn ? 'Africa' : 'أفريقيا' },
    { id: 'oceania', label: isEn ? 'Oceania' : 'أوقيانوسيا' },
    { id: 'all', label: isEn ? `All (${WORLD_FLAGS.length + FUN_ANTENNAS.length})` : `الكل (${WORLD_FLAGS.length + FUN_ANTENNAS.length})` },
  ];

  return (
    <div className="space-y-3 mb-4">
      <div className="rounded-xl bg-[#0d1b2a] border border-sky-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-sky-200 flex items-center gap-1.5">
          <Flag className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>
            {isEn
              ? `${WORLD_FLAGS.length} Crisp World Flags + ${FUN_ANTENNAS.length} Antennas — kept on any team!`
              : `${WORLD_FLAGS.length} علم عالي الدقة لدول العالم + ${FUN_ANTENNAS.length} أنتينا 3D — تبقى كما هي بأي فريق!`}
          </span>
        </span>
        {activeAnt !== 'none' && (
          <button
            type="button"
            onClick={() => {
              onEquip({ antennaId: 'none' });
              onFocus('antenna');
            }}
            className="px-2.5 py-0.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-200 font-black cursor-pointer"
          >
            {isEn ? 'Remove Flag / Antenna' : 'إزالة العلم'}
          </button>
        )}
      </div>

      {/* Instant Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isEn ? 'Search country flag (e.g. Palestine, Saudi Arabia, USA, Brazil)...' : 'ابحث عن أي دولة أو أنتينا (مثلاً: فلسطين، السعودية، مصر، البرازيل)...'}
          className="w-full rounded-xl bg-[#0b1220] border border-white/15 focus:border-sky-400 outline-none ps-9 pe-3 py-2 text-xs font-bold text-white placeholder:text-slate-500"
        />
      </div>

      {/* Region Pills */}
      <div className="flex flex-wrap gap-1.5">
        {filterPills.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setRegionTab(p.id);
              setQuery('');
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer whitespace-nowrap ${
              regionTab === p.id && !normalizedQ
                ? p.id === 'antennas'
                  ? 'bg-purple-500 text-white border-purple-400'
                  : 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-[#121926] text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Fun 3D Antennas */}
      {filteredAntennas.length > 0 && (
        <div>
          <div className="text-xs font-black text-purple-300 mb-1.5">
            {isEn ? '3D Fun Antennas (Highest Price First)' : 'أنتينات 3D متنوعة (الأغلى أولاً)'}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredAntennas.map((a) => {
              const isOwned = isP2 || ownedSet.has(a.id);
              const isEquipped = activeAnt === a.id && prevAnt === a.id;
              const isPreviewing = prevAnt === a.id && activeAnt !== a.id;
              const canAfford = coins >= a.price;

              return (
                <div
                  key={a.id}
                  onClick={() => {
                    if (isOwned) {
                      onEquip({ antennaId: a.id });
                      onFocus('antenna');
                    } else {
                      onPreview(
                        { antennaId: a.id },
                        isEn ? `Previewing: ${a.nameEn} (${a.price} Coins)` : `معاينة: ${a.nameAr} (${a.price} عملة)`
                      );
                      onFocus('antenna');
                    }
                  }}
                  className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 cursor-pointer transition-colors ${
                    isEquipped
                      ? 'bg-[#092119] border-emerald-400'
                      : isPreviewing
                        ? 'bg-[#1f1909] border-amber-400'
                        : isOwned
                          ? 'bg-[#111827] border-white/12 hover:border-purple-400/50'
                          : 'bg-[#0e131e] border-white/10 hover:border-amber-400/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl shrink-0">{a.emoji}</span>
                    <span className="text-[11px] font-black text-white truncate">{isEn ? a.nameEn : a.nameAr}</span>
                  </div>
                  {isEquipped ? (
                    <div className="w-full py-1 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black text-center">
                      {isEn ? 'Equipped' : 'مجهّز'}
                    </div>
                  ) : isOwned ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEquip({ antennaId: a.id });
                        onFocus('antenna');
                      }}
                      className="w-full py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-[10px] font-black cursor-pointer"
                    >
                      {isEn ? 'Equip' : 'تجهيز'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={(e) => {
                        e.stopPropagation();
                        onBuyAndEquip('antennas', a.id, a.price, { antennaId: a.id }, 'antenna');
                      }}
                      className={`w-full py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Coins className="w-3 h-3 shrink-0" />
                      <span className="font-mono-nums">{a.price}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* World Country Flags */}
      {filteredFlags.length > 0 && (() => {
        const displayedFlags = normalizedQ
          ? filteredFlags
          : filteredFlags.slice(0, visibleLimit);
        const remainingCount = Math.max(0, filteredFlags.length - displayedFlags.length);
        return (
          <div>
            <div className="text-xs font-black text-sky-300 mb-1.5">
              {isEn ? `Country Flags (${filteredFlags.length})` : `أعلام الدول (${filteredFlags.length})`}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {displayedFlags.map((f) => {
                const isOwned = isP2 || ownedSet.has(f.id);
                const isEquipped = activeAnt === f.id && prevAnt === f.id;
                const isPreviewing = prevAnt === f.id && activeAnt !== f.id;
                const canAfford = coins >= FLAG_PRICE;
                const url = getFlagPreviewDataUrl(f.id);

                return (
                  <div
                    key={f.id}
                    onClick={() => {
                      if (isOwned) {
                        onEquip({ antennaId: f.id });
                        onFocus('antenna');
                      } else {
                        onPreview(
                          { antennaId: f.id },
                          isEn
                            ? `Previewing flag: ${f.nameEn} (${FLAG_PRICE} Coins)`
                            : `معاينة علم: ${f.nameAr} (${FLAG_PRICE} عملة)`
                        );
                        onFocus('antenna');
                      }
                    }}
                    className={`rounded-xl border p-1.5 flex flex-col justify-between gap-1.5 cursor-pointer transition-colors ${
                      isEquipped
                        ? 'bg-[#092119] border-emerald-400'
                        : isPreviewing
                          ? 'bg-[#1f1909] border-amber-400'
                          : isOwned
                            ? 'bg-[#111827] border-white/12 hover:border-sky-400/50'
                            : 'bg-[#0e131e] border-white/10 hover:border-amber-400/60'
                    }`}
                  >
                    <div>
                      <div className="w-full h-11 rounded-md overflow-hidden bg-[#070b14] border border-white/12 mb-1 flex items-center justify-center">
                        <img src={url} alt={f.nameEn} className="w-full h-full object-cover" loading="lazy" draggable={false} />
                      </div>
                      <div className="text-[11px] font-black text-white truncate text-center">
                        {isEn ? f.nameEn : f.nameAr}
                      </div>
                    </div>
                    {isEquipped ? (
                      <div className="w-full py-0.5 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-black text-center">
                        {isEn ? 'Equipped' : 'مجهّز'}
                      </div>
                    ) : isOwned ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEquip({ antennaId: f.id });
                          onFocus('antenna');
                        }}
                        className="w-full py-0.5 rounded-md bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-[10px] font-black cursor-pointer"
                      >
                        {isEn ? 'Equip' : 'تجهيز'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={(e) => {
                          e.stopPropagation();
                          onBuyAndEquip('antennas', f.id, FLAG_PRICE, { antennaId: f.id }, 'antenna');
                        }}
                        className={`w-full py-0.5 rounded-md text-[10px] font-black flex items-center justify-center gap-0.5 ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5 shrink-0" />
                        <span className="font-mono-nums">{FLAG_PRICE}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 36)}
                className="mt-2.5 w-full py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-black cursor-pointer transition-colors"
              >
                {isEn
                  ? `Load More Flags (${remainingCount} remaining)`
                  : `عرض المزيد من الأعلام (متبقٍ ${remainingCount})`}
              </button>
            )}
          </div>
        );
      })()}

      {filteredFlags.length === 0 && filteredAntennas.length === 0 && (
        <div className="text-center py-6 text-xs text-slate-400 font-bold">
          {isEn ? 'No matching flag or antenna found' : 'لا توجد دولة أو أنتينا مطابقة للبحث'}
        </div>
      )}
    </div>
  );
}
