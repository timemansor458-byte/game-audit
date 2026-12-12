import {
  CarModelId,
  ChassisTrimStyleId,
  ExhaustStyleId,
  GoalExplosionId,
  PaintFinishId,
  WheelStyleId,
} from './types';

export const SECRET_REDEEM_KEY = 'SECRET_2026';
const PLAYER_ID_KEY = 'champions_player_id_v1';
const USED_CODES_KEY = 'champions_used_codes_v1';
const PROFILE_STORAGE_KEY = 'champions_account_profile_v1';

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const MAX_ACCOUNT_LEVEL = 100;

export interface AccountProfile {
  level: number; // 1..100
  xp: number;
  totalGoals: number;
  totalWins: number;
  totalMatches: number;
  onboardingDone: boolean;
  unlockedExclusives: string[]; // rewardTypes / package codes redeemed offline
  customSkyName?: string;
}

export type StorePackageCategory = 'cars' | 'explosions' | 'bundles';

export interface StorePackageSpec {
  rewardType: string;
  category: StorePackageCategory;
  title: string;
  subtitle: string;
  priceLabel: string;
  accentColor: string;
  carIds: CarModelId[];
  goalExplosions: GoalExplosionId[];
  paintFinishes: PaintFinishId[];
  wheelStyles: WheelStyleId[];
  exhaustStyles: ExhaustStyleId[];
  chassisTrims: ChassisTrimStyleId[];
  perks: string[];
  bonusCoins: number;
}

export const ALL_VIP_GOAL_EXPLOSIONS: ReadonlyArray<GoalExplosionId> = [
  'lightning',
  'singularity',
  'golden_wave',
  'sky_squadron',
  'dragon_nova',
  'phoenix_nova',
  'galaxy_vortex',
  'cyber_pulse',
  'frost_shatter',
];

export const GOAL_EXPLOSION_REWARD_CODE: Partial<Record<GoalExplosionId, string>> = {
  lightning: 'LIGHTNING_STORM',
  singularity: 'BLACK_HOLE',
  golden_wave: 'GOLDEN_WAVE',
  sky_squadron: 'SKY_SQUADRON',
  dragon_nova: 'DRAGON_NOVA',
  phoenix_nova: 'PHOENIX_INFERNO',
  galaxy_vortex: 'GALAXY_VORTEX',
  cyber_pulse: 'CYBER_PULSE',
  frost_shatter: 'ICE_CRYSTAL',
};

const REWARD_TYPE_ALIASES: Record<string, string> = {
  LIGHTNING: 'LIGHTNING_STORM',
  SINGULARITY: 'BLACK_HOLE',
  PHOENIX_NOVA: 'PHOENIX_INFERNO',
  FROST_SHATTER: 'ICE_CRYSTAL',
};

export const STORE_PACKAGES: ReadonlyArray<StorePackageSpec> = [
  // --- VIP Cars (decoupled from VIP Goal Explosions) ---
  {
    rewardType: 'PHANTOM_GT',
    category: 'cars',
    title: 'باقة فانتوم GT الشبحية',
    subtitle: 'سيارة Phantom GT الفائقة الحصرية + 1,500 عملة ذهبية',
    priceLabel: '$4.99',
    accentColor: '#38bdf8',
    carIds: ['phantom_gt'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سيارة Phantom GT', 'تصميم شبح نفاث VIP', '+1,500 عملة ذهبية'],
    bonusCoins: 1500,
  },
  {
    rewardType: 'HYPERION_X',
    category: 'cars',
    title: 'باقة هايبيريون X السيبرانية',
    subtitle: 'سيارة Hyperion X النفاثة الحصرية + 2,200 عملة ذهبية',
    priceLabel: '$6.99',
    accentColor: '#c084fc',
    carIds: ['hyperion_x'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سيارة Hyperion X', 'مفاعل بلازما سيبراني VIP', '+2,200 عملة ذهبية'],
    bonusCoins: 2200,
  },
  {
    rewardType: 'SOLARIS_F1',
    category: 'cars',
    title: 'باقة سولاريس F1 الذهبية',
    subtitle: 'سيارة Solaris F1 الهجينة الحصرية + 3,000 عملة ذهبية',
    priceLabel: '$7.99',
    accentColor: '#fbbf24',
    carIds: ['solaris_f1'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سيارة Solaris F1', 'فورمولا هجينة VIP', '+3,000 عملة ذهبية'],
    bonusCoins: 3000,
  },
  {
    rewardType: 'OBSIDIAN_APEX',
    category: 'cars',
    title: 'باقة أوبسيديان أبيكس الملكية',
    subtitle: 'سيارة Obsidian Apex الأسطورية الحصرية + 5,000 عملة ذهبية',
    priceLabel: '$9.99',
    accentColor: '#f87171',
    carIds: ['obsidian_apex'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سيارة Obsidian Apex', 'أسطورة ملكية VIP', '+5,000 عملة ذهبية'],
    bonusCoins: 5000,
  },
  {
    rewardType: 'SCARAB_VIP',
    category: 'cars',
    title: 'باقة سكاراب باجي الصحراء (VIP)',
    subtitle: 'عربة سكاراب الكروية الفريدة بعجلات عملاقة ونفاثات مزدوجة + 1,800 عملة',
    priceLabel: '$5.99',
    accentColor: '#f97316',
    carIds: ['scarab'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سكاراب الكروية VIP', 'قبة زجاجية + نفاثات مزدوجة', '+1,800 عملة ذهبية'],
    bonusCoins: 1800,
  },
  {
    rewardType: 'FERRARI_458_VIP',
    category: 'cars',
    title: 'باقة فيراري 458 إيطاليا (VIP)',
    subtitle: 'مجسم Ferrari 458 Italia 3D واقعي حصري + 3,500 عملة ذهبية',
    priceLabel: '$8.99',
    accentColor: '#ef4444',
    carIds: ['ferrari_458_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['فيراري 458 3D واقعية', 'طلاء معدني وداخلي 3D', '+3,500 عملة ذهبية'],
    bonusCoins: 3500,
  },
  {
    rewardType: 'MILK_TRUCK_VIP',
    category: 'cars',
    title: 'باقة شاحنة الحليب الكلاسيكية (VIP)',
    subtitle: 'مجسم CesiumMilkTruck 3D الأصلي الحصري + 2,000 عملة ذهبية',
    priceLabel: '$5.99',
    accentColor: '#38bdf8',
    carIds: ['milk_truck_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['شاحنة الحليب 3D الأصلية', 'تصميم كلاسيكي فريد VIP', '+2,000 عملة ذهبية'],
    bonusCoins: 2000,
  },
  {
    rewardType: 'TECHNO_BUGGY_VIP',
    category: 'cars',
    title: 'باقة تكنو باجي سداسي الدفع (VIP)',
    subtitle: 'مجسم Buggy 3D السداسي الواقعي الحصري + 2,500 عملة ذهبية',
    priceLabel: '$6.99',
    accentColor: '#22c55e',
    carIds: ['techno_buggy_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['تكنو باجي 6 عجلات 3D', 'دفع سداسي واقعي VIP', '+2,500 عملة ذهبية'],
    bonusCoins: 2500,
  },
  {
    rewardType: 'TOY_CAR_VIP',
    category: 'cars',
    title: 'باقة سيارة الألعاب السباقية (VIP)',
    subtitle: 'مجسم ToyCar 3D الواقعي الحصري بطلاء معدني قابل للتلوين + 2,800 عملة ذهبية',
    priceLabel: '$7.99',
    accentColor: '#3b82f6',
    carIds: ['toy_car_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سيارة الألعاب السباقية 3D', 'تلوين فوري للطلاء VIP', '+2,800 عملة ذهبية'],
    bonusCoins: 2800,
  },
  {
    rewardType: 'CLASSIC_ROADSTER_VIP',
    category: 'cars',
    title: 'باقة رودستر بابلون الكلاسيكية (VIP)',
    subtitle: 'مجسم رودستر كلاسيكي 3D نادر الحصري + 2,400 عملة ذهبية',
    priceLabel: '$6.49',
    accentColor: '#f59e0b',
    carIds: ['classic_roadster_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['رودستر كلاسيكية 3D', 'تصميم عتيق نادر VIP', '+2,400 عملة ذهبية'],
    bonusCoins: 2400,
  },
  {
    rewardType: 'AERO_STUNT_VIP',
    category: 'cars',
    title: 'باقة طائرة الأكروبات النفاثة (VIP)',
    subtitle: 'مجسم طائرة استعراضية 3D بمروحة دوّارة وهيكل متلون + 4,200 عملة ذهبية',
    priceLabel: '$10.99',
    accentColor: '#ef4444',
    carIds: ['aero_stunt_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['طائرة استعراضية 3D بمروحة', 'تصميم جوي فريد VIP', '+4,200 عملة ذهبية'],
    bonusCoins: 4200,
  },
  {
    rewardType: 'PIRATE_GALLEON_VIP',
    category: 'cars',
    title: 'باقة سفينة القراصنة الأسطورية (VIP)',
    subtitle: 'مجسم سفينة قراصنة 3D ضخمة بأشرعة وتفاصيل نادرة + 5,000 عملة ذهبية',
    priceLabel: '$11.99',
    accentColor: '#d97706',
    carIds: ['pirate_galleon_vip'],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['سفينة قراصنة 3D ضخمة', 'أشرعة وتلوين VIP', '+5,000 عملة ذهبية'],
    bonusCoins: 5000,
  },

  // --- 9 Standalone VIP Goal Explosions (each with its own independent code) ---
  {
    rewardType: 'LIGHTNING_STORM',
    category: 'explosions',
    title: 'عاصفة البرق الخارقة (VIP)',
    subtitle: 'انفجار هدف مستقل: صواعق رعدية ثلاثية الأبعاد تغطي الملعب والشاشة',
    priceLabel: '$1.49',
    accentColor: '#38bdf8',
    carIds: [],
    goalExplosions: ['lightning'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار البرق VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'BLACK_HOLE',
    category: 'explosions',
    title: 'ثقب الجاذبية الأسود (VIP)',
    subtitle: 'انفجار هدف مستقل: امتصاص أفق الحدث ثم انفجار كوني هائل عبر الساحة',
    priceLabel: '$1.99',
    accentColor: '#a855f7',
    carIds: [],
    goalExplosions: ['singularity'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار الثقب الأسود VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'GOLDEN_WAVE',
    category: 'explosions',
    title: 'موجة التتويج الذهبية (VIP)',
    subtitle: 'انفجار هدف مستقل: تاج بطولات ذهبي عملاق وهالات شمسية تملأ السماء',
    priceLabel: '$2.49',
    accentColor: '#fbbf24',
    carIds: [],
    goalExplosions: ['golden_wave'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار الموجة الذهبية VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'SKY_SQUADRON',
    category: 'explosions',
    title: 'أسطول السماء + اسمك بالدخان (VIP)',
    subtitle: 'انفجار هدف مستقل: سيارات نفاثة تطير وترسم اسمك المخصص بالدخان في السماء',
    priceLabel: '$3.49',
    accentColor: '#ec4899',
    carIds: [],
    goalExplosions: ['sky_squadron'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار أسطول السماء VIP', 'رسم اسمك المخصص بالدخان', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'DRAGON_NOVA',
    category: 'explosions',
    title: 'نوفا التنين المشتعل (VIP)',
    subtitle: 'انفجار هدف مستقل: تنينان عملاقان من اللهب يلتفان نحو السماء مع عمود بلازما',
    priceLabel: '$3.99',
    accentColor: '#ef4444',
    carIds: [],
    goalExplosions: ['dragon_nova'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار تنين النوفا VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'PHOENIX_INFERNO',
    category: 'explosions',
    title: 'عنقاء الجحيم المجنّحة (VIP)',
    subtitle: 'انفجار هدف مستقل: طائر عنقاء ناري عملاق يفرد جناحيه ويطلق عاصفة ريش وجمر',
    priceLabel: '$3.49',
    accentColor: '#f97316',
    carIds: [],
    goalExplosions: ['phoenix_nova'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار عنقاء الجحيم VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'GALAXY_VORTEX',
    category: 'explosions',
    title: 'دوامة المجرة الكونية (VIP)',
    subtitle: 'انفجار هدف مستقل: أذرع مجرّية لولبية وسديم نجوم متلألئ يدور حول المرمى',
    priceLabel: '$3.49',
    accentColor: '#818cf8',
    carIds: [],
    goalExplosions: ['galaxy_vortex'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار دوامة المجرة VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'CYBER_PULSE',
    category: 'explosions',
    title: 'نبضة السايبر الرقمية (VIP)',
    subtitle: 'انفجار هدف مستقل: شبكة هولوغرام ليزرية ومكعبات ديجيتال وموجة نبض كهربائية',
    priceLabel: '$2.99',
    accentColor: '#22d3ee',
    carIds: [],
    goalExplosions: ['cyber_pulse'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار نبضة السايبر VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },
  {
    rewardType: 'ICE_CRYSTAL',
    category: 'explosions',
    title: 'انفجار الجليد البلوري (VIP)',
    subtitle: 'انفجار هدف مستقل: بلورات ثلج عملاقة تنبثق من الأرض ثم تتهشم في عاصفة صقيع',
    priceLabel: '$2.49',
    accentColor: '#67e8f9',
    carIds: [],
    goalExplosions: ['frost_shatter'],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['انفجار الجليد البلوري VIP', 'تفعيل مستقل بالكود', 'يعمل مع كل السيارات'],
    bonusCoins: 0,
  },

  // --- All-in-One Bundles & Coins ---
  {
    rewardType: 'VIP_EXPLOSIONS_PACK',
    category: 'bundles',
    title: 'حزمة كل انفجارات الأهداف (9 VIP)',
    subtitle: 'فتح جميع انفجارات الأهداف الـ 9 معاً بكود واحد + 3,000 عملة ذهبية',
    priceLabel: '$8.99',
    accentColor: '#f43f5e',
    carIds: [],
    goalExplosions: [...ALL_VIP_GOAL_EXPLOSIONS],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['كل الانفجارات الـ 9 معاً', 'أسطول السماء + التنين + الثقب الأسود', '+3,000 عملة ذهبية'],
    bonusCoins: 3000,
  },
  {
    rewardType: 'VIP_ALL_LEGENDS',
    category: 'bundles',
    title: 'حزمة الأساطير الكاملة (VIP)',
    subtitle: 'فتح جميع السيارات الحصرية الـ 12 + كل انفجارات الأهداف الـ 9 + 12,000 عملة ذهبية',
    priceLabel: '$19.99',
    accentColor: '#4ade80',
    carIds: [
      'scarab',
      'phantom_gt',
      'hyperion_x',
      'solaris_f1',
      'obsidian_apex',
      'ferrari_458_vip',
      'milk_truck_vip',
      'techno_buggy_vip',
      'toy_car_vip',
      'classic_roadster_vip',
      'aero_stunt_vip',
      'pirate_galleon_vip',
    ],
    goalExplosions: [...ALL_VIP_GOAL_EXPLOSIONS],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['كل سيارات VIP الـ 12', 'كل الانفجارات الـ 9 معاً', '+12,000 عملة ذهبية'],
    bonusCoins: 12000,
  },
  {
    rewardType: 'COINS_5000',
    category: 'bundles',
    title: 'صندوق الثروة الذهبي',
    subtitle: 'شحن فوري بـ 7,500 عملة ذهبية لشراء الطلاء والجنوط والعوادم والزوائد بالمرآب',
    priceLabel: '$2.99',
    accentColor: '#f59e0b',
    carIds: [],
    goalExplosions: [],
    paintFinishes: [],
    wheelStyles: [],
    exhaustStyles: [],
    chassisTrims: [],
    perks: ['شحن فوري للعملات', 'لشراء الزوائد والجنوط والعوادم', '+7,500 عملة ذهبية'],
    bonusCoins: 7500,
  },
];

export function getStorePackageByReward(rewardType: string): StorePackageSpec | undefined {
  const norm = rewardType.trim().toUpperCase();
  const canonical = REWARD_TYPE_ALIASES[norm] ?? norm;
  return STORE_PACKAGES.find((p) => p.rewardType === canonical);
}

/**
 * Generates or reads persistent 6-char Player ID formatted as XXX-XXX (e.g. X9A-4B2).
 */
export function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return 'X9A-4B2';
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(existing)) {
      return existing;
    }
    let raw = '';
    const rand = new Uint32Array(6);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(rand);
    } else {
      for (let i = 0; i < 6; i++) rand[i] = Math.floor(Math.random() * 0xffffffff);
    }
    for (let i = 0; i < 6; i++) {
      raw += ID_ALPHABET[rand[i] % ID_ALPHABET.length];
    }
    const formatted = `${raw.slice(0, 3)}-${raw.slice(3, 6)}`;
    window.localStorage.setItem(PLAYER_ID_KEY, formatted);
    return formatted;
  } catch {
    return 'X9A-4B2';
  }
}

export function normalizePlayerId(id: string): string {
  const clean = id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (clean.length === 6) return `${clean.slice(0, 3)}-${clean.slice(3, 6)}`;
  return id.trim().toUpperCase();
}

export function setPersistedPlayerId(rawId: string): string | null {
  const clean = normalizePlayerId(rawId);
  if (!/^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(clean)) return null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLAYER_ID_KEY, clean);
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

const NUMERIC_ID_KEY = 'taime_numeric_player_id_v1';

/**
 * Generates or reads persistent 6-digit numeric Player ID (PUBG Mobile style, e.g. 482915).
 */
export function getOrCreateNumericPlayerId(): string {
  if (typeof window === 'undefined') return '100001';
  try {
    const existing = window.localStorage.getItem(NUMERIC_ID_KEY);
    if (existing && /^[1-9]\d{5}$/.test(existing)) {
      return existing;
    }
    const buf = new Uint32Array(1);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(buf);
    } else {
      buf[0] = Math.floor(Math.random() * 0xffffffff);
    }
    const id = String(100000 + (buf[0] % 900000));
    window.localStorage.setItem(NUMERIC_ID_KEY, id);
    return id;
  } catch {
    return String(100000 + Math.floor(Math.random() * 900000));
  }
}

export function setPersistedNumericPlayerId(rawId: string): string | null {
  const clean = normalizeNumericPlayerId(rawId);
  if (!/^[1-9]\d{5}$/.test(clean)) return null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(NUMERIC_ID_KEY, clean);
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

export function normalizeNumericPlayerId(raw: string): string {
  return String(raw || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '')
    .slice(0, 6);
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function encodeSkyNameBase32(rawName: string): string {
  const clean = rawName.trim();
  if (!clean) return '';
  const bytes = new TextEncoder().encode(clean);
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function decodeSkyNameBase32(token: string): string {
  const clean = token.trim().toUpperCase().replace(/[^A-Z2-7]/g, '');
  if (!clean) return '';
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes)).trim();
  } catch {
    return '';
  }
}

/**
 * Offline signature generator binding (Player ID + rewardType + optional encoded name + SECRET_2026).
 * Deterministic across browser sessions & standalone HTML Code Generator.
 */
export function computeRedeemSignature(
  playerId: string,
  rewardType: string,
  secret: string = SECRET_REDEEM_KEY,
  encodedNameSegment?: string
): string {
  const pid = normalizePlayerId(playerId);
  const pkg = rewardType.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
  const seg = encodedNameSegment ? encodedNameSegment.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  const payload = seg ? `${pid}|${pkg}|${seg}|${secret}` : `${pid}|${pkg}|${secret}`;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ (ch + i * 17), 0x85ebca6b) >>> 0);
    h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
  }
  h1 = (h1 ^ (h2 >>> 11)) >>> 0;
  h2 = (h2 ^ (h1 >>> 7)) >>> 0;

  let sig = '';
  let mix = h1;
  for (let i = 0; i < 6; i++) {
    if (i === 3) mix = h2;
    sig += ID_ALPHABET[mix % ID_ALPHABET.length];
    mix = Math.imul(mix ^ (i * 131 + 19), 0x45d9f3b) >>> 0;
  }
  return sig;
}

export function buildRedeemCode(playerId: string, rewardType: string, customName?: string): string {
  const pkg = rewardType.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
  const b32 = customName ? encodeSkyNameBase32(customName) : '';
  if (b32) {
    const seg = `N${b32}`;
    const sig = computeRedeemSignature(playerId, pkg, SECRET_REDEEM_KEY, seg);
    return `RL26-${pkg}-${seg}-${sig}`;
  }
  const sig = computeRedeemSignature(playerId, pkg, SECRET_REDEEM_KEY);
  return `RL26-${pkg}-${sig}`;
}

export function getUsedRedeemCodes(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(USED_CODES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string') : [];
  } catch {
    return [];
  }
}

function markRedeemCodeUsed(code: string) {
  if (typeof window === 'undefined') return;
  try {
    const used = getUsedRedeemCodes();
    if (!used.includes(code)) {
      used.push(code);
      window.localStorage.setItem(USED_CODES_KEY, JSON.stringify(used));
    }
  } catch {
    // ignore quota error
  }
}

export function addUsedRedeemCodes(codes: ReadonlyArray<string>): void {
  if (typeof window === 'undefined' || !Array.isArray(codes) || codes.length === 0) return;
  try {
    const merged = Array.from(
      new Set([
        ...getUsedRedeemCodes(),
        ...codes.filter((c): c is string => typeof c === 'string' && c.trim().length > 0),
      ])
    );
    window.localStorage.setItem(USED_CODES_KEY, JSON.stringify(merged));
  } catch {
    // ignore quota error
  }
}

export function clearProgressionStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PLAYER_ID_KEY);
    window.localStorage.removeItem(NUMERIC_ID_KEY);
    window.localStorage.removeItem(USED_CODES_KEY);
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface RedeemResult {
  ok: boolean;
  rewardType?: string;
  customName?: string;
  message: string;
}

/**
 * Empty-by-design hook ready to bind to currency/skins/packages later + active UI callback.
 */
let externalRedeemListener: ((rewardType: string, customName?: string) => void) | null = null;
export function registerOnCodeRedeemedHandler(
  fn: ((rewardType: string, customName?: string) => void) | null
) {
  externalRedeemListener = fn;
}

export function onCodeRedeemed(rewardType: string, customName?: string): void {
  if (externalRedeemListener) {
    externalRedeemListener(rewardType, customName);
  }
}

/**
 * Verifies offline code format RL26-<REWARD_TYPE>-<SIG6> OR RL26-<REWARD_TYPE>-N<BASE32>-<SIG6>
 * against current Player ID + SECRET_2026 and prevents reuse via localStorage.
 */
export function verifyAndRedeemCode(rawInput: string, playerId: string): RedeemResult {
  const code = rawInput.trim().toUpperCase().replace(/\s+/g, '');
  if (!code) {
    return { ok: false, message: 'الرجاء إدخال كود التفعيل أولاً.' };
  }

  const parts = code.split('-');
  const isLegacy3 = parts.length === 3 && parts[0] === 'RL26' && Boolean(parts[1]) && Boolean(parts[2]);
  const isNamed4 =
    parts.length === 4 &&
    parts[0] === 'RL26' &&
    Boolean(parts[1]) &&
    parts[2].startsWith('N') &&
    parts[2].length > 1 &&
    Boolean(parts[3]);

  if (!isLegacy3 && !isNamed4) {
    return { ok: false, message: 'صيغة الكود غير صحيحة. يجب أن يكون بصيغة RL26-XXXX-XXXXXX' };
  }

  const rewardType = parts[1].replace(/[^A-Z0-9_]/g, '');
  const encodedSeg = isNamed4 ? parts[2] : undefined;
  const providedSig = isNamed4 ? parts[3] : parts[2];
  const expectedSig = computeRedeemSignature(playerId, rewardType, SECRET_REDEEM_KEY, encodedSeg);

  if (providedSig !== expectedSig) {
    return {
      ok: false,
      message: 'كود غير صالح أو مخصص لمعرف لاعب آخر!',
    };
  }

  const used = getUsedRedeemCodes();
  if (used.includes(code)) {
    return {
      ok: false,
      message: 'تم استخدام هذا الكود مسبقاً ولا يمكن تكراره مرتين!',
    };
  }

  const customName = encodedSeg ? decodeSkyNameBase32(encodedSeg.slice(1)) : undefined;

  markRedeemCodeUsed(code);
  onCodeRedeemed(rewardType, customName || undefined);
  return {
    ok: true,
    rewardType,
    customName: customName || undefined,
    message: customName
      ? `تم التفعيل! الباقة: ${rewardType} · اسم السماء: ${customName}`
      : `تم التفعيل! الباقة: ${rewardType}`,
  };
}

// ============================================================================
// Account Level System (1 .. 100 Max) & Progressive Cosmetics Unlocks
// ============================================================================

export function getXpRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(level)));
  if (lv >= MAX_ACCOUNT_LEVEL) return 0;
  return Math.round(180 + (lv - 1) * 65 + Math.pow(lv - 1, 1.32) * 8);
}

export function getDefaultProfile(): AccountProfile {
  return {
    level: 1,
    xp: 0,
    totalGoals: 0,
    totalWins: 0,
    totalMatches: 0,
    onboardingDone: false,
    unlockedExclusives: [],
    customSkyName: '',
  };
}

export function loadAccountProfile(): AccountProfile {
  const def = getDefaultProfile();
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<AccountProfile>;
    return {
      level:
        typeof p.level === 'number' && Number.isFinite(p.level)
          ? Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(p.level)))
          : 1,
      xp: typeof p.xp === 'number' && Number.isFinite(p.xp) && p.xp >= 0 ? Math.floor(p.xp) : 0,
      totalGoals: typeof p.totalGoals === 'number' ? Math.max(0, Math.floor(p.totalGoals)) : 0,
      totalWins: typeof p.totalWins === 'number' ? Math.max(0, Math.floor(p.totalWins)) : 0,
      totalMatches: typeof p.totalMatches === 'number' ? Math.max(0, Math.floor(p.totalMatches)) : 0,
      onboardingDone: Boolean(p.onboardingDone),
      unlockedExclusives: Array.isArray(p.unlockedExclusives)
        ? p.unlockedExclusives.filter((x): x is string => typeof x === 'string')
        : [],
      customSkyName: typeof p.customSkyName === 'string' ? p.customSkyName : '',
    };
  } catch {
    return def;
  }
}

export function saveAccountProfile(profile: AccountProfile) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota error
  }
}

export function awardMatchXp(
  profile: AccountProfile,
  params: { won: boolean; goals: number; shots: number; saves: number; demos: number }
): {
  nextProfile: AccountProfile;
  xpGained: number;
  leveledUp: boolean;
  previousLevel: number;
} {
  const prevLevel = profile.level;
  const baseXp = 120;
  const winBonus = params.won ? 140 : 45;
  const statsBonus = params.goals * 45 + params.saves * 35 + params.shots * 15 + params.demos * 30;
  const xpGained = baseXp + winBonus + statsBonus;

  let level = profile.level;
  let xp = profile.xp + xpGained;
  while (level < MAX_ACCOUNT_LEVEL) {
    const req = getXpRequiredForLevel(level);
    if (xp < req) break;
    xp -= req;
    level += 1;
  }
  if (level >= MAX_ACCOUNT_LEVEL) {
    level = MAX_ACCOUNT_LEVEL;
    xp = 0;
  }

  const nextProfile: AccountProfile = {
    ...profile,
    level,
    xp,
    totalGoals: profile.totalGoals + Math.max(0, params.goals),
    totalWins: profile.totalWins + (params.won ? 1 : 0),
    totalMatches: profile.totalMatches + 1,
  };
  saveAccountProfile(nextProfile);
  return {
    nextProfile,
    xpGained,
    leveledUp: level > prevLevel,
    previousLevel: prevLevel,
  };
}

export const PAINT_FINISH_LEVELS: Record<PaintFinishId, number> = {
  gloss: 1,
  matte: 2,
  metallic: 8,
  pearl: 16,
  chrome: 32,
};

export const WHEEL_STYLE_LEVELS: Record<WheelStyleId, number> = {
  sport: 1,
  turbine: 5,
  aero_blade: 14,
  forged_star: 26,
  crown_gold: 48,
};

export const EXHAUST_STYLE_LEVELS: Record<ExhaustStyleId, number> = {
  dual: 1,
  quad: 6,
  center_hex: 15,
  side_burner: 28,
  twin_titan: 45,
};

export const CHASSIS_TRIM_LEVELS: Record<ChassisTrimStyleId, number> = {
  stock: 1,
  carbon_aero: 10,
  gt_wide: 22,
  cyber_neon: 40,
};

export const GOAL_EXPLOSION_LEVELS: Record<GoalExplosionId, number> = {
  classic: 1,
  lightning: 999,
  singularity: 999,
  golden_wave: 999,
  sky_squadron: 999,
  dragon_nova: 999,
  phoenix_nova: 999,
  galaxy_vortex: 999,
  cyber_pulse: 999,
  frost_shatter: 999,
};

export function isGoalExplosionUnlocked(
  explosionId: GoalExplosionId,
  _level: number,
  unlockedExclusives: string[],
  ownedIds?: ReadonlyArray<string>
): boolean {
  if (explosionId === 'classic') return true;
  if (ownedIds?.includes(explosionId)) return true;
  if (unlockedExclusives.includes('VIP_ALL_LEGENDS')) return true;
  if (unlockedExclusives.includes('VIP_EXPLOSIONS_PACK')) return true;
  for (const code of unlockedExclusives) {
    const pkg = getStorePackageByReward(code);
    if (pkg && pkg.goalExplosions.includes(explosionId)) {
      return true;
    }
  }
  return false;
}

export function isPaintFinishUnlocked(
  finishId: PaintFinishId,
  _level: number,
  _unlockedExclusives: string[],
  ownedIds?: ReadonlyArray<string>
): boolean {
  return finishId === 'gloss' || Boolean(ownedIds?.includes(finishId));
}

export function isWheelStyleUnlocked(
  styleId: WheelStyleId,
  _level: number,
  _unlockedExclusives: string[],
  ownedIds?: ReadonlyArray<string>
): boolean {
  return styleId === 'sport' || Boolean(ownedIds?.includes(styleId));
}

export function isExhaustStyleUnlocked(
  styleId: ExhaustStyleId,
  _level: number,
  _unlockedExclusives: string[],
  ownedIds?: ReadonlyArray<string>
): boolean {
  return styleId === 'dual' || Boolean(ownedIds?.includes(styleId));
}

export function isChassisTrimUnlocked(
  trimId: ChassisTrimStyleId,
  _level: number,
  _unlockedExclusives: string[],
  ownedIds?: ReadonlyArray<string>
): boolean {
  return trimId === 'stock' || Boolean(ownedIds?.includes(trimId));
}
