import * as THREE from 'three';
import { AntennaId, DecalStyleId, TopperStyleId } from './types';

export interface DecalCatalogItem {
  id: DecalStyleId;
  nameAr: string;
  nameEn: string;
  tagAr: string;
  tagEn: string;
  price: number;
  defaultColor: string;
}

export const DECAL_COLOR_WHEEL_PRICE = 2600;

export const DECAL_COLOR_PRESETS: ReadonlyArray<{ hex: string; labelAr: string; labelEn: string; price: number }> = [
  { hex: '#fbbf24', labelAr: 'ذهبي ملكي', labelEn: 'Royal Gold', price: 1350 },
  { hex: '#22d3ee', labelAr: 'سماوي نيون', labelEn: 'Cyber Cyan', price: 1100 },
  { hex: '#f43f5e', labelAr: 'وردي فاقع', labelEn: 'Hot Pink', price: 950 },
  { hex: '#c084fc', labelAr: 'بنفسجي', labelEn: 'Violet', price: 850 },
  { hex: '#4ade80', labelAr: 'أخضر سام', labelEn: 'Venom Green', price: 750 },
  { hex: '#e2e8f0', labelAr: 'فضي كروم', labelEn: 'Silver', price: 650 },
  { hex: '#fb923c', labelAr: 'برتقالي', labelEn: 'Blaze Orange', price: 520 },
  { hex: '#ef4444', labelAr: 'أحمر ناري', labelEn: 'Crimson', price: 420 },
  { hex: '#111827', labelAr: 'أسود قاتم', labelEn: 'Jet Black', price: 320 },
  { hex: '#ffffff', labelAr: 'أبيض ناصع', labelEn: 'Pure White', price: 240 },
];

export const DECAL_CATALOG: ReadonlyArray<DecalCatalogItem> = [
  { id: 'none', nameAr: 'بدون وشم', nameEn: 'No Decal', tagAr: 'نظيف', tagEn: 'Clean', price: 200, defaultColor: '#ffffff' },
  { id: 'golden_crown', nameAr: 'تاج الملوك', nameEn: 'King Crown', tagAr: 'بطولات', tagEn: 'Champion', price: 2400, defaultColor: '#fbbf24' },
  { id: 'tribal_dragon', nameAr: 'التنين القبلي', nameEn: 'Tribal Dragon', tagAr: 'خارق', tagEn: 'Legend', price: 2100, defaultColor: '#ef4444' },
  { id: 'phoenix_wings', nameAr: 'أجنحة العنقاء', nameEn: 'Phoenix Wings', tagAr: 'أسطوري', tagEn: 'Mythic', price: 1850, defaultColor: '#fb923c' },
  { id: 'galaxy_stars', nameAr: 'نجوم المجرة', nameEn: 'Galaxy Stars', tagAr: 'كوني', tagEn: 'Cosmic', price: 1650, defaultColor: '#c084fc' },
  { id: 'falcon_crest', nameAr: 'شعار الصقر', nameEn: 'Falcon Crest', tagAr: 'ملكي', tagEn: 'Apex', price: 1450, defaultColor: '#fbbf24' },
  { id: 'skull_king', nameAr: 'ملك الجماجم', nameEn: 'Skull King', tagAr: 'مرعب', tagEn: 'Outlaw', price: 1300, defaultColor: '#ffffff' },
  { id: 'wolf_pack', nameAr: 'ذئب الليل', nameEn: 'Night Wolf', tagAr: 'قوي', tagEn: 'Alpha', price: 1180, defaultColor: '#e2e8f0' },
  { id: 'samurai_slash', nameAr: 'ضربة الساموراي', nameEn: 'Samurai Slash', tagAr: 'حاد', tagEn: 'Blade', price: 1050, defaultColor: '#ef4444' },
  { id: 'arabic_kufic', nameAr: 'زخرفة عربية', nameEn: 'Arabesque Crest', tagAr: 'تراثي', tagEn: 'Heritage', price: 960, defaultColor: '#fbbf24' },
  { id: 'sakura_drift', nameAr: 'أزهار الساكورا', nameEn: 'Sakura Drift', tagAr: 'ياباني', tagEn: 'JDM', price: 880, defaultColor: '#f43f5e' },
  { id: 'venom_web', nameAr: 'شبكة العنكبوت', nameEn: 'Venom Web', tagAr: 'غامض', tagEn: 'Dark', price: 800, defaultColor: '#ffffff' },
  { id: 'viper_scales', nameAr: 'حراشف الأفعى', nameEn: 'Viper Scales', tagAr: 'سام', tagEn: 'Reptile', price: 740, defaultColor: '#4ade80' },
  { id: 'neon_pulse', nameAr: 'نبضة النيون', nameEn: 'Neon Pulse', tagAr: 'مضيء', tagEn: 'Synth', price: 680, defaultColor: '#f43f5e' },
  { id: 'cyber_circuit', nameAr: 'دوائر السايبر', nameEn: 'Cyber Circuit', tagAr: 'رقمي', tagEn: 'Digital', price: 620, defaultColor: '#22d3ee' },
  { id: 'camo_stealth', nameAr: 'تمويه الشبح', nameEn: 'Stealth Camo', tagAr: 'عسكري', tagEn: 'Military', price: 560, defaultColor: '#111827' },
  { id: 'shark_teeth', nameAr: 'أنياب القرش', nameEn: 'Shark Teeth', tagAr: 'مفترس', tagEn: 'Predator', price: 500, defaultColor: '#ffffff' },
  { id: 'carbon_hex', nameAr: 'شبكة الهيكس', nameEn: 'Carbon Hex', tagAr: 'تكتيكي', tagEn: 'Tactical', price: 460, defaultColor: '#22d3ee' },
  { id: 'tiger_claws', nameAr: 'مخالب النمر', nameEn: 'Tiger Claws', tagAr: 'شرس', tagEn: 'Savage', price: 420, defaultColor: '#4ade80' },
  { id: 'lightning', nameAr: 'صواعق البرق', nameEn: 'Thunder Bolts', tagAr: 'كهربائي', tagEn: 'Electric', price: 360, defaultColor: '#22d3ee' },
  { id: 'hazard_stripes', nameAr: 'خطوط الخطر', nameEn: 'Hazard Zone', tagAr: 'تحذير', tagEn: 'Industrial', price: 320, defaultColor: '#fbbf24' },
  { id: 'flames', nameAr: 'لهب الجحيم', nameEn: 'Hellfire Flames', tagAr: 'ناري', tagEn: 'Fierce', price: 280, defaultColor: '#fbbf24' },
  { id: 'checker_flag', nameAr: 'مربعات الفوز', nameEn: 'Checkered Pro', tagAr: 'سباق', tagEn: 'Track', price: 240, defaultColor: '#ffffff' },
  { id: 'racing_stripes', nameAr: 'خطوط السباق', nameEn: 'Racing Stripes', tagAr: 'كلاسيكي', tagEn: 'Classic', price: 200, defaultColor: '#ffffff' },
];

export interface TopperCatalogItem {
  id: TopperStyleId;
  nameAr: string;
  nameEn: string;
  emoji: string;
  price: number;
}

export const TOPPER_CATALOG: ReadonlyArray<TopperCatalogItem> = [
  { id: 'none', nameAr: 'بدون طاقية', nameEn: 'None', emoji: '🚫', price: 200 },
  { id: 'flame_crown', nameAr: 'تاج اللهب الأسطوري', nameEn: 'Flame Crown', emoji: '🔥', price: 2600 },
  { id: 'crown', nameAr: 'تاج الأبطال الذهبي', nameEn: 'Champion Crown', emoji: '👑', price: 2200 },
  { id: 'samurai_helmet', nameAr: 'خوذة الساموراي', nameEn: 'Samurai Kabuto', emoji: '⛩️', price: 1850 },
  { id: 'halo', nameAr: 'هالة نيون طائرة', nameEn: 'Neon Halo', emoji: '😇', price: 1650 },
  { id: 'astronaut_helmet', nameAr: 'خوذة رائد الفضاء', nameEn: 'Astronaut Helmet', emoji: '👩‍🚀', price: 1450 },
  { id: 'wizard_hat', nameAr: 'قبعة الساحر', nameEn: 'Wizard Hat', emoji: '🧙', price: 1300 },
  { id: 'viking_horns', nameAr: 'خوذة الفايكنغ', nameEn: 'Viking Helmet', emoji: '⚔️', price: 1180 },
  { id: 'royal_turban', nameAr: 'عمامة ملكية', nameEn: 'Royal Turban', emoji: '👳', price: 1080 },
  { id: 'devil_horns', nameAr: 'قرون نارية', nameEn: 'Devil Horns', emoji: '😈', price: 980 },
  { id: 'pirate_hat', nameAr: 'قبعة القبطان', nameEn: 'Pirate Captain Hat', emoji: '🏴‍☠️', price: 900 },
  { id: 'police_siren', nameAr: 'سفتي شرطة مضيء', nameEn: 'Police Siren', emoji: '🚨', price: 820 },
  { id: 'mohawk', nameAr: 'موهوك شرس', nameEn: 'Punk Mohawk', emoji: '⚡', price: 740 },
  { id: 'top_hat', nameAr: 'قبعة سهرة فخمة', nameEn: 'Gentleman Top Hat', emoji: '🎩', price: 680 },
  { id: 'chef_hat', nameAr: 'قبعة الشيف', nameEn: 'Master Chef Hat', emoji: '👨‍🍳', price: 620 },
  { id: 'sombrero', nameAr: 'سومبريرو مكسيكي', nameEn: 'Sombrero', emoji: '🌮', price: 580 },
  { id: 'shark_fin', nameAr: 'زعنفة القرش', nameEn: 'Shark Fin', emoji: '🦈', price: 540 },
  { id: 'shemagh_agal', nameAr: 'شماغ وعقال', nameEn: 'Shemagh & Agal', emoji: '👑', price: 500 },
  { id: 'cowboy_hat', nameAr: 'قبعة كاوبوي', nameEn: 'Cowboy Hat', emoji: '🤠', price: 460 },
  { id: 'cat_ears', nameAr: 'أذني قطط نيون', nameEn: 'Neon Cat Ears', emoji: '🐱', price: 420 },
  { id: 'fez_hat', nameAr: 'طربوش شرقي', nameEn: 'Classic Fez', emoji: '🎩', price: 380 },
  { id: 'propeller', nameAr: 'طاقية المروحة', nameEn: 'Propeller Cap', emoji: '🌀', price: 340 },
  { id: 'party_hat', nameAr: 'قبعة الحفلة', nameEn: 'Party Hat', emoji: '🥳', price: 300 },
  { id: 'baseball_cap', nameAr: 'كاب رياضي', nameEn: 'Baseball Cap', emoji: '🧢', price: 280 },
  { id: 'turbo_fin', nameAr: 'زعنفة تيربو F1', nameEn: 'Turbo F1 Fin', emoji: '🏎️', price: 250 },
];

export type FlagRegion = 'arab' | 'europe' | 'asia' | 'africa' | 'americas' | 'oceania';

export type FlagPattern =
  | 'h3' // 3 horizontal stripes
  | 'h2' // 2 horizontal stripes
  | 'v3' // 3 vertical stripes
  | 'v2' // 2 vertical stripes
  | 'h_chev' // 3 horizontal + left triangle chevron
  | 'h_trap' // 3 horizontal + left trapezoid (Kuwait)
  | 'uae' // vertical left band + 3 horizontal (UAE/Oman)
  | 'serrated' // Qatar / Bahrain
  | 'nordic' // Nordic cross
  | 'cross' // Centered cross (Switzerland, England, Georgia)
  | 'saltire' // Diagonal X cross (Scotland, Jamaica)
  | 'uk' // Union Jack style
  | 'canton_h' // Stripes + top-left canton (USA, Liberia, Malaysia, Greece, Uruguay, Togo)
  | 'canton_s' // Solid + top-left canton (China, Taiwan, Samoa, Tonga, Chile, Australia, NZ, Fiji, Tuvalu)
  | 'circle' // Solid + center circle (Japan, Bangladesh, Palau)
  | 'diag' // Diagonal split/band (Tanzania, DRC, Namibia, Trinidad, Congo)
  | 'brazil' // Green + yellow diamond + blue circle
  | 'solid_emblem' // Solid + emblem (Saudi, Morocco, Turkey, Tunisia, Vietnam, etc.)
  | 'h3_star' // h3 with center star/stars/emblem
  | 'v3_emblem' // v3 with center emblem (Canada, Mexico, Peru, Mongolia, etc.)
  | 'sa' // South Africa Y-shape
  | 'cz' // Czech / Philippines / Djibouti (h2 + left triangle)
  | 'panama' // 4 quarters
  | 'seychelles' // 5 radiating rays
  | 'h4' // 4/5 horizontal stripes (Mauritius, Gambia, Thailand, Costa Rica, Uganda, etc.)
  | 'custom_kr'; // South Korea

export interface CountryFlagSpec {
  code: string; // ISO-2 uppercase
  id: string; // 'flag_XX'
  nameAr: string;
  nameEn: string;
  region: FlagRegion;
  pattern: FlagPattern;
  colors: string[]; // palette colors
  emblem?: string; // optional tiny symbol drawn cleanly on canvas
  emblemColor?: string;
}

// Compact tuple builder to include world countries cleanly
type RawFlag = [
  code: string,
  nameAr: string,
  nameEn: string,
  region: FlagRegion,
  pattern: FlagPattern,
  colors: string[],
  emblem?: string,
  emblemColor?: string,
];

const RAW_WORLD_FLAGS: ReadonlyArray<RawFlag> = [
  // ===== ARAB WORLD (21) =====
  ['PS', 'فلسطين', 'Palestine', 'arab', 'h_chev', ['#111111', '#ffffff', '#007a3d', '#ce1126']],
  ['SA', 'السعودية', 'Saudi Arabia', 'arab', 'solid_emblem', ['#006c35'], 'sword', '#ffffff'],
  ['EG', 'مصر', 'Egypt', 'arab', 'h3_star', ['#ce1126', '#ffffff', '#111111'], 'eagle', '#c09300'],
  ['IQ', 'العراق', 'Iraq', 'arab', 'h3_star', ['#ce1126', '#ffffff', '#111111'], 'bar', '#007a3d'],
  ['JO', 'الأردن', 'Jordan', 'arab', 'h_chev', ['#111111', '#ffffff', '#007a3d', '#ce1126'], 'lstar', '#ffffff'],
  ['LB', 'لبنان', 'Lebanon', 'arab', 'h3_star', ['#ee161f', '#ffffff', '#ee161f'], 'tree', '#00a651'],
  ['AE', 'الإمارات', 'UAE', 'arab', 'uae', ['#ff0000', '#00732f', '#ffffff', '#111111']],
  ['KW', 'الكويت', 'Kuwait', 'arab', 'h_trap', ['#007a3d', '#ffffff', '#ce1126', '#111111']],
  ['QA', 'قطر', 'Qatar', 'arab', 'serrated', ['#ffffff', '#8d1b3d']],
  ['BH', 'البحرين', 'Bahrain', 'arab', 'serrated', ['#ffffff', '#ce1126']],
  ['OM', 'عُمان', 'Oman', 'arab', 'uae', ['#db161b', '#ffffff', '#db161b', '#008000']],
  ['YE', 'اليمن', 'Yemen', 'arab', 'h3', ['#ce1126', '#ffffff', '#111111']],
  ['MA', 'المغرب', 'Morocco', 'arab', 'solid_emblem', ['#c1272d'], 'star', '#006233'],
  ['DZ', 'الجزائر', 'Algeria', 'arab', 'v2', ['#006233', '#ffffff'], 'crescent', '#d21034'],
  ['TN', 'تونس', 'Tunisia', 'arab', 'circle', ['#e70013', '#ffffff'], 'crescent', '#e70013'],
  ['LY', 'ليبيا', 'Libya', 'arab', 'h3_star', ['#e70013', '#111111', '#239e46'], 'crescent', '#ffffff'],
  ['SD', 'السودان', 'Sudan', 'arab', 'h_chev', ['#d21034', '#ffffff', '#111111', '#007229']],
  ['MR', 'موريتانيا', 'Mauritania', 'arab', 'h3_star', ['#d01c1f', '#00a95c', '#d01c1f'], 'crescent', '#ffd700'],
  ['SO', 'الصومال', 'Somalia', 'arab', 'solid_emblem', ['#4189dd'], 'star', '#ffffff'],
  ['DJ', 'جيبوتي', 'Djibouti', 'arab', 'cz', ['#6ab2e7', '#12ad2b', '#ffffff'], 'lstar', '#d7141a'],
  ['KM', 'جزر القمر', 'Comoros', 'arab', 'h_chev', ['#ffc61e', '#ffffff', '#ce1126', '#3a75c4'], 'lcrescent', '#ffffff'],

  // ===== EUROPE (45) =====
  ['GB', 'بريطانيا', 'United Kingdom', 'europe', 'uk', ['#012169', '#ffffff', '#c8102e']],
  ['FR', 'فرنسا', 'France', 'europe', 'v3', ['#0055a4', '#ffffff', '#ef4135']],
  ['DE', 'ألمانيا', 'Germany', 'europe', 'h3', ['#111111', '#dd0000', '#ffce00']],
  ['ES', 'إسبانيا', 'Spain', 'europe', 'h3_star', ['#aa151b', '#f1bf00', '#aa151b'], 'dotl', '#aa151b'],
  ['IT', 'إيطاليا', 'Italy', 'europe', 'v3', ['#009246', '#ffffff', '#ce2b37']],
  ['PT', 'البرتغال', 'Portugal', 'europe', 'v2', ['#006600', '#ff0000'], 'dotl', '#ffcc00'],
  ['NL', 'هولندا', 'Netherlands', 'europe', 'h3', ['#ae1c28', '#ffffff', '#21468b']],
  ['BE', 'بلجيكا', 'Belgium', 'europe', 'v3', ['#111111', '#fae042', '#ed2939']],
  ['CH', 'سويسرا', 'Switzerland', 'europe', 'cross', ['#ff0000', '#ffffff']],
  ['SE', 'السويد', 'Sweden', 'europe', 'nordic', ['#006aa7', '#fecc00']],
  ['NO', 'النرويج', 'Norway', 'europe', 'nordic', ['#ba0c2f', '#00205b', '#ffffff']],
  ['DK', 'الدنمارك', 'Denmark', 'europe', 'nordic', ['#c60c30', '#ffffff']],
  ['FI', 'فنلندا', 'Finland', 'europe', 'nordic', ['#ffffff', '#003580']],
  ['IS', 'آيسلندا', 'Iceland', 'europe', 'nordic', ['#003897', '#d72828', '#ffffff']],
  ['IE', 'أيرلندا', 'Ireland', 'europe', 'v3', ['#169b62', '#ffffff', '#ff883e']],
  ['PL', 'بولندا', 'Poland', 'europe', 'h2', ['#ffffff', '#dc143c']],
  ['UA', 'أوكرانيا', 'Ukraine', 'europe', 'h2', ['#005bbb', '#ffd500']],
  ['RU', 'روسيا', 'Russia', 'europe', 'h3', ['#ffffff', '#0039a6', '#d52b1e']],
  ['GR', 'اليونان', 'Greece', 'europe', 'canton_h', ['#0d5eaf', '#ffffff', '#0d5eaf'], 'cross', '#ffffff'],
  ['AT', 'النمسا', 'Austria', 'europe', 'h3', ['#ed2939', '#ffffff', '#ed2939']],
  ['CZ', 'التشيك', 'Czechia', 'europe', 'cz', ['#ffffff', '#d7141a', '#11457e']],
  ['HR', 'كرواتيا', 'Croatia', 'europe', 'h3_star', ['#ff0000', '#ffffff', '#171796'], 'shield', '#ff0000'],
  ['RS', 'صربيا', 'Serbia', 'europe', 'h3_star', ['#c6363c', '#0c4076', '#ffffff'], 'eagle', '#f1c40f'],
  ['RO', 'رومانيا', 'Romania', 'europe', 'v3', ['#002b7f', '#fcd116', '#ce1126']],
  ['BG', 'بلغاريا', 'Bulgaria', 'europe', 'h3', ['#ffffff', '#00966e', '#d62612']],
  ['HU', 'المجر', 'Hungary', 'europe', 'h3', ['#cd2a3e', '#ffffff', '#436f4d']],
  ['SK', 'سلوفاكيا', 'Slovakia', 'europe', 'h3_star', ['#ffffff', '#0b4ea2', '#ee1c25'], 'shield', '#ee1c25'],
  ['SI', 'سلوفينيا', 'Slovenia', 'europe', 'h3_star', ['#ffffff', '#005da4', '#ed1c24'], 'dotl', '#005da4'],
  ['BA', 'البوسنة والهرسك', 'Bosnia', 'europe', 'diag', ['#002395', '#fecb00', '#002395']],
  ['AL', 'ألبانيا', 'Albania', 'europe', 'solid_emblem', ['#e41e20'], 'eagle', '#111111'],
  ['MK', 'مقدونيا الشمالية', 'North Macedonia', 'europe', 'circle', ['#d20000', '#ffe600']],
  ['ME', 'الجبل الأسود', 'Montenegro', 'europe', 'solid_emblem', ['#c40308'], 'eagle', '#d4af37'],
  ['XK', 'كوسوفو', 'Kosovo', 'europe', 'solid_emblem', ['#244aa5'], 'diamond', '#d0a650'],
  ['BY', 'بيلاروسيا', 'Belarus', 'europe', 'h2', ['#c8313e', '#4aa657']],
  ['LT', 'ليتوانيا', 'Lithuania', 'europe', 'h3', ['#fdb913', '#006a44', '#c1272d']],
  ['LV', 'لاتفيا', 'Latvia', 'europe', 'h3', ['#9e3039', '#ffffff', '#9e3039']],
  ['EE', 'إستونيا', 'Estonia', 'europe', 'h3', ['#0072ce', '#111111', '#ffffff']],
  ['MD', 'مولدوفا', 'Moldova', 'europe', 'v3_emblem', ['#0046ae', '#ffd200', '#cc092f'], 'eagle', '#8b5a2b'],
  ['LU', 'لوكسمبورغ', 'Luxembourg', 'europe', 'h3', ['#ed2939', '#ffffff', '#00a1de']],
  ['MT', 'مالطا', 'Malta', 'europe', 'v2', ['#ffffff', '#cf142b']],
  ['CY', 'قبرص', 'Cyprus', 'europe', 'solid_emblem', ['#ffffff'], 'diamond', '#d57800'],
  ['MC', 'موناكو', 'Monaco', 'europe', 'h2', ['#ce1126', '#ffffff']],
  ['AD', 'أندورا', 'Andorra', 'europe', 'v3_emblem', ['#10069f', '#fedd00', '#d50032'], 'shield', '#d50032'],
  ['LI', 'ليختنشتاين', 'Liechtenstein', 'europe', 'h2', ['#002b7f', '#ce1126'], 'lstar', '#ffd700'],
  ['SM', 'سان مارينو', 'San Marino', 'europe', 'h2', ['#ffffff', '#5eb6e4'], 'shield', '#d4af37'],
  ['VA', 'الفاتيكان', 'Vatican City', 'europe', 'v2', ['#ffe000', '#ffffff']],

  // ===== ASIA (37) =====
  ['TR', 'تركيا', 'Turkey', 'asia', 'solid_emblem', ['#e30a17'], 'crescent', '#ffffff'],
  ['JP', 'اليابان', 'Japan', 'asia', 'circle', ['#ffffff', '#bc002d']],
  ['KR', 'كوريا الجنوبية', 'South Korea', 'asia', 'custom_kr', ['#ffffff', '#cd2e3a', '#0047a0']],
  ['KP', 'كوريا الشمالية', 'North Korea', 'asia', 'h3_star', ['#024fa2', '#ed1c27', '#024fa2'], 'star', '#ffffff'],
  ['CN', 'الصين', 'China', 'asia', 'canton_s', ['#de2910', '#de2910'], 'star', '#ffde00'],
  ['IN', 'الهند', 'India', 'asia', 'h3_star', ['#ff9933', '#ffffff', '#138808'], 'dot', '#000080'],
  ['PK', 'باكستان', 'Pakistan', 'asia', 'v2', ['#ffffff', '#01411c'], 'crescent', '#ffffff'],
  ['ID', 'إندونيسيا', 'Indonesia', 'asia', 'h2', ['#ff0000', '#ffffff']],
  ['MY', 'ماليزيا', 'Malaysia', 'asia', 'canton_h', ['#cc0001', '#ffffff', '#010066'], 'crescent', '#ffcc00'],
  ['SG', 'سنغافورة', 'Singapore', 'asia', 'h2', ['#ef3340', '#ffffff'], 'lcrescent', '#ffffff'],
  ['TH', 'تايلاند', 'Thailand', 'asia', 'h4', ['#a51931', '#f4f5f8', '#2d2a4a', '#f4f5f8', '#a51931']],
  ['VN', 'فيتنام', 'Vietnam', 'asia', 'solid_emblem', ['#da251d'], 'star', '#ffff00'],
  ['PH', 'الفلبين', 'Philippines', 'asia', 'cz', ['#0038a8', '#ce1126', '#ffffff'], 'lstar', '#fcd116'],
  ['BD', 'بنغلاديش', 'Bangladesh', 'asia', 'circle', ['#006a4e', '#f42a41']],
  ['IR', 'إيران', 'Iran', 'asia', 'h3_star', ['#239f40', '#ffffff', '#da0000'], 'dot', '#da0000'],
  ['AF', 'أفغانستان', 'Afghanistan', 'asia', 'v3_emblem', ['#111111', '#bf0000', '#009900'], 'dot', '#ffffff'],
  ['KZ', 'كازاخستان', 'Kazakhstan', 'asia', 'circle', ['#00afca', '#fec50c']],
  ['UZ', 'أوزبكستان', 'Uzbekistan', 'asia', 'h3', ['#1eb53a', '#ffffff', '#0099b5']],
  ['AZ', 'أذربيجان', 'Azerbaijan', 'asia', 'h3_star', ['#00b5e2', '#ef3340', '#509e2f'], 'crescent', '#ffffff'],
  ['GE', 'جورجيا', 'Georgia', 'asia', 'cross', ['#ffffff', '#ff0000']],
  ['AM', 'أرمينيا', 'Armenia', 'asia', 'h3', ['#d90012', '#0033a0', '#f2a800']],
  ['TM', 'تركمانستان', 'Turkmenistan', 'asia', 'solid_emblem', ['#00843d'], 'crescent', '#ffffff'],
  ['KG', 'قيرغيزستان', 'Kyrgyzstan', 'asia', 'circle', ['#e8112d', '#ffef00']],
  ['TJ', 'طاجيكستان', 'Tajikistan', 'asia', 'h3_star', ['#cc0000', '#ffffff', '#006600'], 'star', '#f8c300'],
  ['MN', 'منغوليا', 'Mongolia', 'asia', 'v3_emblem', ['#da2032', '#0066b3', '#da2032'], 'lstar', '#ffd900'],
  ['NP', 'نيبال', 'Nepal', 'asia', 'solid_emblem', ['#dc143c'], 'star', '#ffffff'],
  ['LK', 'سريلانكا', 'Sri Lanka', 'asia', 'v3_emblem', ['#00534e', '#eb7400', '#8d153a'], 'diamond', '#ffbe29'],
  ['MM', 'ميانمار', 'Myanmar', 'asia', 'h3_star', ['#fecb00', '#34b233', '#ea2839'], 'star', '#ffffff'],
  ['KH', 'كمبوديا', 'Cambodia', 'asia', 'h3_star', ['#032ea1', '#e00025', '#032ea1'], 'bar', '#ffffff'],
  ['LA', 'لاوس', 'Laos', 'asia', 'h3_star', ['#ce1126', '#002868', '#ce1126'], 'dot', '#ffffff'],
  ['BN', 'بروناي', 'Brunei', 'asia', 'diag', ['#f7e017', '#ffffff', '#111111']],
  ['MV', 'المالديف', 'Maldives', 'asia', 'solid_emblem', ['#d21034'], 'crescent', '#ffffff'],
  ['BT', 'بوتان', 'Bhutan', 'asia', 'diag', ['#ffd520', '#ff4e12', '#ff4e12']],
  ['TL', 'تيمور الشرقية', 'Timor-Leste', 'asia', 'cz', ['#dc241f', '#dc241f', '#111111'], 'lstar', '#ffffff'],
  ['TW', 'تايوان', 'Taiwan', 'asia', 'canton_s', ['#fe0000', '#000095'], 'star', '#ffffff'],
  ['HK', 'هونغ كونغ', 'Hong Kong', 'asia', 'solid_emblem', ['#de2910'], 'star', '#ffffff'],
  ['IL', 'إسرائيل', 'Israel', 'asia', 'h3_star', ['#0038b8', '#ffffff', '#0038b8'], 'star', '#0038b8'],

  // ===== AMERICAS (35) =====
  ['US', 'أمريكا', 'United States', 'americas', 'canton_h', ['#b22234', '#ffffff', '#3c3b6e'], 'star', '#ffffff'],
  ['CA', 'كندا', 'Canada', 'americas', 'v3_emblem', ['#ff0000', '#ffffff', '#ff0000'], 'tree', '#ff0000'],
  ['MX', 'المكسيك', 'Mexico', 'americas', 'v3_emblem', ['#006847', '#ffffff', '#ce1126'], 'eagle', '#6b4226'],
  ['BR', 'البرازيل', 'Brazil', 'americas', 'brazil', ['#009c3b', '#ffdf00', '#002776']],
  ['AR', 'الأرجنتين', 'Argentina', 'americas', 'h3_star', ['#74acdf', '#ffffff', '#74acdf'], 'dot', '#f6b40e'],
  ['CO', 'كولومبيا', 'Colombia', 'americas', 'h3', ['#fcd116', '#003893', '#ce1126']],
  ['CL', 'تشيلي', 'Chile', 'americas', 'canton_s', ['#d52b1e', '#0039a6', '#ffffff'], 'star', '#ffffff'],
  ['PE', 'بيرو', 'Peru', 'americas', 'v3', ['#d91023', '#ffffff', '#d91023']],
  ['UY', 'أوروغواي', 'Uruguay', 'americas', 'canton_h', ['#ffffff', '#0038a8', '#ffffff'], 'dot', '#fcd116'],
  ['VE', 'فنزويلا', 'Venezuela', 'americas', 'h3_star', ['#ffcc00', '#00247d', '#cf142b'], '3star', '#ffffff'],
  ['EC', 'الإكوادور', 'Ecuador', 'americas', 'h3_star', ['#ffd100', '#0033a0', '#ef3340'], 'shield', '#6b4226'],
  ['BO', 'بوليفيا', 'Bolivia', 'americas', 'h3', ['#d52b1e', '#f9e300', '#007934']],
  ['PY', 'باراغواي', 'Paraguay', 'americas', 'h3_star', ['#d52b1e', '#ffffff', '#0038a8'], 'dot', '#f1c40f'],
  ['CU', 'كوبا', 'Cuba', 'americas', 'h_chev', ['#002a8f', '#ffffff', '#002a8f', '#cf142b'], 'lstar', '#ffffff'],
  ['DO', 'الدومينيكان', 'Dominican Rep.', 'americas', 'cross', ['#002d62', '#ffffff', '#ce1126']],
  ['JM', 'جامايكا', 'Jamaica', 'americas', 'saltire', ['#009b3a', '#fed100', '#111111']],
  ['CR', 'كوستاريكا', 'Costa Rica', 'americas', 'h4', ['#002b7f', '#ffffff', '#ce1126', '#ffffff', '#002b7f']],
  ['PA', 'بنما', 'Panama', 'americas', 'panama', ['#ffffff', '#d21034', '#005293']],
  ['GT', 'غواتيمالا', 'Guatemala', 'americas', 'v3', ['#4997d0', '#ffffff', '#4997d0']],
  ['HN', 'هندوراس', 'Honduras', 'americas', 'h3_star', ['#00bce4', '#ffffff', '#00bce4'], '3star', '#00bce4'],
  ['SV', 'السلفادور', 'El Salvador', 'americas', 'h3_star', ['#0f47af', '#ffffff', '#0f47af'], 'dot', '#d4af37'],
  ['NI', 'نيكاراغوا', 'Nicaragua', 'americas', 'h3_star', ['#0067c6', '#ffffff', '#0067c6'], 'dot', '#d4af37'],
  ['HT', 'هايتي', 'Haiti', 'americas', 'h2', ['#00209f', '#d21034']],
  ['TT', 'ترينيداد وتوباغو', 'Trinidad & Tobago', 'americas', 'diag', ['#ce1126', '#111111', '#ce1126']],
  ['BS', 'الباهاماس', 'Bahamas', 'americas', 'h_chev', ['#00778b', '#ffc72c', '#00778b', '#111111']],
  ['BB', 'باربادوس', 'Barbados', 'americas', 'v3_emblem', ['#00267f', '#ffc726', '#00267f'], 'shield', '#111111'],
  ['BZ', 'بليز', 'Belize', 'americas', 'h3_star', ['#d90f19', '#171696', '#d90f19'], 'dot', '#ffffff'],
  ['GY', 'غيانا', 'Guyana', 'americas', 'h_chev', ['#009e49', '#009e49', '#009e49', '#fcd116']],
  ['SR', 'سورينام', 'Suriname', 'americas', 'h3_star', ['#377e3f', '#b40a2d', '#377e3f'], 'star', '#ecc81d'],
  ['PR', 'بورتوريكو', 'Puerto Rico', 'americas', 'h_chev', ['#ed0000', '#ffffff', '#ed0000', '#0050f0'], 'lstar', '#ffffff'],
  ['AG', 'أنتيغوا وباربودا', 'Antigua & Barbuda', 'americas', 'h3', ['#111111', '#0072c6', '#ffffff']],
  ['DM', 'دومينيكا', 'Dominica', 'americas', 'cross', ['#006b3f', '#fcd116']],
  ['GD', 'غرينادا', 'Grenada', 'americas', 'saltire', ['#ce1126', '#fcd116', '#007a5e']],
  ['KN', 'سانت كيتس', 'St. Kitts & Nevis', 'americas', 'diag', ['#009e49', '#111111', '#ce1126']],
  ['LC', 'سانت لوسيا', 'St. Lucia', 'americas', 'solid_emblem', ['#66ccff'], 'diamond', '#fcd116'],
  ['VC', 'سانت فنسنت', 'St. Vincent', 'americas', 'v3_emblem', ['#0072c6', '#fcd116', '#009e60'], 'diamond', '#009e60'],

  // ===== AFRICA (44 non-Arab) =====
  ['ZA', 'جنوب أفريقيا', 'South Africa', 'africa', 'sa', ['#e03c31', '#007749', '#001489', '#111111', '#ffb81c']],
  ['NG', 'نيجيريا', 'Nigeria', 'africa', 'v3', ['#008751', '#ffffff', '#008751']],
  ['GH', 'غانا', 'Ghana', 'africa', 'h3_star', ['#ce1126', '#fcd116', '#006b3f'], 'star', '#111111'],
  ['SN', 'السنغال', 'Senegal', 'africa', 'v3_emblem', ['#00853f', '#fdef42', '#e31b23'], 'star', '#00853f'],
  ['CM', 'الكاميرون', 'Cameroon', 'africa', 'v3_emblem', ['#007a5e', '#ce1126', '#fcd116'], 'star', '#fcd116'],
  ['CI', 'ساحل العاج', 'Ivory Coast', 'africa', 'v3', ['#f77f00', '#ffffff', '#009e60']],
  ['KE', 'كينيا', 'Kenya', 'africa', 'h3_star', ['#111111', '#bb0000', '#006600'], 'shield', '#ffffff'],
  ['ET', 'إثيوبيا', 'Ethiopia', 'africa', 'h3_star', ['#078930', '#fcdd09', '#da121a'], 'dot', '#0f47af'],
  ['TZ', 'تنزانيا', 'Tanzania', 'africa', 'diag', ['#1eb53a', '#111111', '#00a3dd']],
  ['UG', 'أوغندا', 'Uganda', 'africa', 'h4', ['#111111', '#fcdc04', '#d90000', '#111111', '#fcdc04', '#d90000']],
  ['ML', 'مالي', 'Mali', 'africa', 'v3', ['#14b53a', '#fcd116', '#ce1126']],
  ['GN', 'غينيا', 'Guinea', 'africa', 'v3', ['#ce1126', '#fcd116', '#009460']],
  ['BF', 'بوركينا فاسو', 'Burkina Faso', 'africa', 'h2', ['#ef2b2d', '#009e49'], 'star', '#fcd116'],
  ['NE', 'النيجر', 'Niger', 'africa', 'h3_star', ['#e05206', '#ffffff', '#0db02b'], 'dot', '#e05206'],
  ['TD', 'تشاد', 'Chad', 'africa', 'v3', ['#002664', '#fecb00', '#c60c30']],
  ['AO', 'أنغولا', 'Angola', 'africa', 'h2', ['#cc092f', '#111111'], 'star', '#ffcb00'],
  ['CD', 'الكونغو الديمقراطية', 'DR Congo', 'africa', 'diag', ['#007fff', '#ce1021', '#007fff']],
  ['CG', 'الكونغو', 'Congo', 'africa', 'diag', ['#009543', '#fbde4a', '#dc241f']],
  ['GA', 'الغابون', 'Gabon', 'africa', 'h3', ['#009e60', '#fcd116', '#3a75c4']],
  ['BJ', 'بنين', 'Benin', 'africa', 'uae', ['#008751', '#fcd116', '#fcd116', '#e8112d']],
  ['TG', 'توغو', 'Togo', 'africa', 'canton_h', ['#006a4e', '#ffce00', '#d21034'], 'star', '#ffffff'],
  ['SL', 'سيراليون', 'Sierra Leone', 'africa', 'h3', ['#1eb53a', '#ffffff', '#0072c6']],
  ['LR', 'ليبيريا', 'Liberia', 'africa', 'canton_h', ['#bf0a30', '#ffffff', '#002868'], 'star', '#ffffff'],
  ['GM', 'غامبيا', 'Gambia', 'africa', 'h3', ['#ce1126', '#0c1c8c', '#3a7728']],
  ['GW', 'غينيا بيساو', 'Guinea-Bissau', 'africa', 'uae', ['#ce1126', '#fcd116', '#fcd116', '#009e49']],
  ['CV', 'الرأس الأخضر', 'Cape Verde', 'africa', 'h3', ['#003893', '#cf2027', '#003893']],
  ['ZW', 'زيمبابوي', 'Zimbabwe', 'africa', 'h_chev', ['#006400', '#ffd200', '#d40000', '#ffffff']],
  ['ZM', 'زامبيا', 'Zambia', 'africa', 'solid_emblem', ['#198a00'], 'bar', '#de2010'],
  ['MZ', 'موزمبيق', 'Mozambique', 'africa', 'h_chev', ['#007168', '#111111', '#fce100', '#d21034']],
  ['MG', 'مدغشقر', 'Madagascar', 'africa', 'uae', ['#ffffff', '#fc3d32', '#fc3d32', '#007e3a']],
  ['BW', 'بوتسوانا', 'Botswana', 'africa', 'h3', ['#75aadb', '#111111', '#75aadb']],
  ['NA', 'ناميبيا', 'Namibia', 'africa', 'diag', ['#003580', '#d21034', '#009543']],
  ['MW', 'مالاوي', 'Malawi', 'africa', 'h3', ['#111111', '#ce1126', '#339e35']],
  ['RW', 'رواندا', 'Rwanda', 'africa', 'h3', ['#00a1de', '#fad201', '#20603d']],
  ['BI', 'بوروندي', 'Burundi', 'africa', 'saltire', ['#ce1126', '#ffffff', '#1eb53a']],
  ['ER', 'إريتريا', 'Eritrea', 'africa', 'cz', ['#12ad2b', '#4189dd', '#ea0437']],
  ['SS', 'جنوب السودان', 'South Sudan', 'africa', 'h_chev', ['#111111', '#da121a', '#078930', '#0f47af'], 'lstar', '#fcdd09'],
  ['CF', 'أفريقيا الوسطى', 'Central African Rep.', 'africa', 'h4', ['#003082', '#ffffff', '#289728', '#ffce00']],
  ['GQ', 'غينيا الاستوائية', 'Equatorial Guinea', 'africa', 'h_chev', ['#3e9a00', '#ffffff', '#e32118', '#0073ce']],
  ['LS', 'ليسوتو', 'Lesotho', 'africa', 'h3', ['#00209f', '#ffffff', '#009543']],
  ['SZ', 'إسواتيني', 'Eswatini', 'africa', 'h3', ['#3e5eb9', '#b10c0c', '#3e5eb9']],
  ['MU', 'موريشيوس', 'Mauritius', 'africa', 'h4', ['#ea2839', '#1a206d', '#ffd500', '#00a551']],
  ['SC', 'سيشل', 'Seychelles', 'africa', 'seychelles', ['#003f87', '#fcd856', '#d62828', '#ffffff', '#007a3d']],
  ['ST', 'ساو تومي', 'Sao Tome', 'africa', 'h_chev', ['#12ad2b', '#ffce00', '#12ad2b', '#d21034']],

  // ===== OCEANIA (14) =====
  ['AU', 'أستراليا', 'Australia', 'oceania', 'canton_s', ['#00008b', '#c8102e'], 'star', '#ffffff'],
  ['NZ', 'نيوزيلندا', 'New Zealand', 'oceania', 'canton_s', ['#00247d', '#cc142b'], '3star', '#cc142b'],
  ['FJ', 'فيجي', 'Fiji', 'oceania', 'canton_s', ['#68bfe5', '#c8102e'], 'shield', '#ffffff'],
  ['PG', 'بابوا غينيا الجديدة', 'Papua New Guinea', 'oceania', 'diag', ['#ce1126', '#ce1126', '#111111']],
  ['WS', 'ساموا', 'Samoa', 'oceania', 'canton_s', ['#ce1126', '#002b7f'], 'star', '#ffffff'],
  ['TO', 'تونغا', 'Tonga', 'oceania', 'canton_s', ['#c10000', '#ffffff'], 'cross', '#c10000'],
  ['SB', 'جزر سليمان', 'Solomon Islands', 'oceania', 'diag', ['#0051ba', '#fcd116', '#215b33']],
  ['VU', 'فانواتو', 'Vanuatu', 'oceania', 'cz', ['#d21034', '#009543', '#111111']],
  ['FM', 'ميكرونيزيا', 'Micronesia', 'oceania', 'solid_emblem', ['#75b2dd'], '3star', '#ffffff'],
  ['PW', 'بالاو', 'Palau', 'oceania', 'circle', ['#4aadd6', '#ffde00']],
  ['MH', 'جزر مارشال', 'Marshall Islands', 'oceania', 'diag', ['#003893', '#dd7500', '#003893']],
  ['KI', 'كيريباتي', 'Kiribati', 'oceania', 'h2', ['#ce1126', '#003f87'], 'dot', '#facf16'],
  ['NR', 'ناورو', 'Nauru', 'oceania', 'h3', ['#002b7f', '#ffc61e', '#002b7f']],
  ['TV', 'توفالو', 'Tuvalu', 'oceania', 'canton_s', ['#5b97b1', '#c8102e'], '3star', '#ffce00'],
];

export const FLAG_PRICE = 180;

export const WORLD_FLAGS: ReadonlyArray<CountryFlagSpec> = RAW_WORLD_FLAGS.map(
  ([code, nameAr, nameEn, region, pattern, colors, emblem, emblemColor]) => ({
    code,
    id: `flag_${code}`,
    nameAr,
    nameEn,
    region,
    pattern,
    colors,
    emblem,
    emblemColor,
  })
);

const FLAG_MAP = new Map<string, CountryFlagSpec>(WORLD_FLAGS.map((f) => [f.id, f]));

export interface FunAntennaSpec {
  id: AntennaId;
  nameAr: string;
  nameEn: string;
  emoji: string;
  color: string;
  accent: string;
  shape: 'sphere' | 'star' | 'bolt' | 'diamond' | 'heart' | 'crown' | 'rocket' | 'ufo' | 'skull' | 'soccer' | 'fire' | 'crescent' | 'sword' | '8ball' | 'music' | 'smiley';
  price: number;
}

export const FUN_ANTENNAS: ReadonlyArray<FunAntennaSpec> = [
  { id: 'ant_ufo', nameAr: 'طبق فضائي', nameEn: 'Alien UFO', emoji: '🛸', color: '#94a3b8', accent: '#4ade80', shape: 'ufo', price: 950 },
  { id: 'ant_crown', nameAr: 'تاج مصغّر', nameEn: 'Mini Crown', emoji: '👑', color: '#fbbf24', accent: '#ef4444', shape: 'crown', price: 820 },
  { id: 'ant_skull', nameAr: 'جمجمة المقاتل', nameEn: 'Skull Top', emoji: '💀', color: '#f8fafc', accent: '#1e293b', shape: 'skull', price: 740 },
  { id: 'ant_sword', nameAr: 'سيف الفارس', nameEn: 'Knight Sword', emoji: '⚔️', color: '#cbd5e1', accent: '#fbbf24', shape: 'sword', price: 680 },
  { id: 'ant_rocket', nameAr: 'صاروخ نفاث', nameEn: 'Mini Rocket', emoji: '🚀', color: '#e2e8f0', accent: '#ef4444', shape: 'rocket', price: 620 },
  { id: 'ant_diamond', nameAr: 'ألماسة مشعة', nameEn: 'Diamond', emoji: '💎', color: '#38bdf8', accent: '#e0f2fe', shape: 'diamond', price: 560 },
  { id: 'ant_orb', nameAr: 'كرة طاقة نيون', nameEn: 'Plasma Orb', emoji: '🔮', color: '#a855f7', accent: '#22d3ee', shape: 'sphere', price: 500 },
  { id: 'ant_crescent', nameAr: 'هلال ذهبي', nameEn: 'Gold Crescent', emoji: '🌙', color: '#fbbf24', accent: '#fde68a', shape: 'crescent', price: 460 },
  { id: 'ant_fire', nameAr: 'شعلة نار', nameEn: 'Flame Orb', emoji: '🔥', color: '#f97316', accent: '#fde047', shape: 'fire', price: 420 },
  { id: 'ant_music', nameAr: 'نوتة موسيقية', nameEn: 'Music Note', emoji: '🎵', color: '#c084fc', accent: '#f5d0fe', shape: 'music', price: 380 },
  { id: 'ant_lightning', nameAr: 'صاعقة برق', nameEn: 'Lightning Bolt', emoji: '⚡', color: '#22d3ee', accent: '#ffffff', shape: 'bolt', price: 350 },
  { id: 'ant_heart', nameAr: 'قلب مضيء', nameEn: 'Neon Heart', emoji: '❤️', color: '#f43f5e', accent: '#fda4af', shape: 'heart', price: 320 },
  { id: 'ant_8ball', nameAr: 'كرة بلياردو 8', nameEn: '8-Ball', emoji: '🎱', color: '#111827', accent: '#ffffff', shape: '8ball', price: 290 },
  { id: 'ant_star', nameAr: 'نجمة ذهبية', nameEn: 'Golden Star', emoji: '⭐', color: '#fbbf24', accent: '#fef08a', shape: 'star', price: 270 },
  { id: 'ant_smiley', nameAr: 'وجه مبتسم', nameEn: 'Smiley Ball', emoji: '😎', color: '#facc15', accent: '#111827', shape: 'smiley', price: 250 },
  { id: 'ant_soccer', nameAr: 'كرة قدم', nameEn: 'Soccer Ball', emoji: '⚽', color: '#ffffff', accent: '#111827', shape: 'soccer', price: 240 },
];

const FUN_ANTENNA_MAP = new Map<string, FunAntennaSpec>(FUN_ANTENNAS.map((a) => [a.id, a]));
const VALID_DECALS = new Set<string>(DECAL_CATALOG.map((d) => d.id));
const VALID_TOPPERS = new Set<string>(TOPPER_CATALOG.map((t) => t.id));

export function isValidDecalStyle(v: unknown): v is DecalStyleId {
  return typeof v === 'string' && VALID_DECALS.has(v);
}

export function isValidTopperStyle(v: unknown): v is TopperStyleId {
  return typeof v === 'string' && VALID_TOPPERS.has(v);
}

export function isValidAntennaId(v: unknown): v is AntennaId {
  return typeof v === 'string' && (v === 'none' || FLAG_MAP.has(v) || FUN_ANTENNA_MAP.has(v));
}

export function getCountryFlagSpec(id: string): CountryFlagSpec | undefined {
  return FLAG_MAP.get(id);
}

export function getFunAntennaSpec(id: string): FunAntennaSpec | undefined {
  return FUN_ANTENNA_MAP.get(id);
}

// ===== HIGH-DETAIL VECTOR FLAG CANVAS RENDERER (lazily cached) =====
function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  points = 5
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a1 = -Math.PI / 2 + (i * Math.PI * 2) / points;
    const a2 = a1 + Math.PI / points;
    const x1 = cx + Math.cos(a1) * r;
    const y1 = cy + Math.sin(a1) * r;
    const x2 = cx + Math.cos(a2) * r * (points >= 7 ? 0.48 : 0.4);
    const y2 = cy + Math.sin(a2) * r * (points >= 7 ? 0.48 : 0.4);
    if (i === 0) ctx.moveTo(x1, y1);
    else ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.closePath();
  ctx.fill();
}

function drawMiniUnionJack(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, cw, ch);
  ctx.clip();
  ctx.fillStyle = '#012169';
  ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = ch * 0.2;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(cw, ch);
  ctx.moveTo(cw, 0); ctx.lineTo(0, ch);
  ctx.stroke();
  ctx.strokeStyle = '#c8102e';
  ctx.lineWidth = ch * 0.085;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(cw, ch);
  ctx.moveTo(cw, 0); ctx.lineTo(0, ch);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cw * 0.39, 0, cw * 0.22, ch);
  ctx.fillRect(0, ch * 0.35, cw, ch * 0.3);
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(cw * 0.44, 0, cw * 0.12, ch);
  ctx.fillRect(0, ch * 0.42, cw, ch * 0.16);
  ctx.restore();
}

function drawMapleLeaf(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const s = h * 0.34;
  ctx.moveTo(cx, cy - s * 1.05);
  ctx.lineTo(cx + s * 0.22, cy - s * 0.56);
  ctx.lineTo(cx + s * 0.48, cy - s * 0.66);
  ctx.lineTo(cx + s * 0.36, cy - s * 0.18);
  ctx.lineTo(cx + s * 0.85, cy - s * 0.24);
  ctx.lineTo(cx + s * 0.68, cy + s * 0.04);
  ctx.lineTo(cx + s * 0.86, cy + s * 0.16);
  ctx.lineTo(cx + s * 0.42, cy + s * 0.42);
  ctx.lineTo(cx + s * 0.46, cy + s * 0.58);
  ctx.lineTo(cx + s * 0.06, cy + s * 0.52);
  ctx.lineTo(cx + s * 0.06, cy + s * 0.96);
  ctx.lineTo(cx - s * 0.06, cy + s * 0.96);
  ctx.lineTo(cx - s * 0.06, cy + s * 0.52);
  ctx.lineTo(cx - s * 0.46, cy + s * 0.58);
  ctx.lineTo(cx - s * 0.42, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.86, cy + s * 0.16);
  ctx.lineTo(cx - s * 0.68, cy + s * 0.04);
  ctx.lineTo(cx - s * 0.85, cy - s * 0.24);
  ctx.lineTo(cx - s * 0.36, cy - s * 0.18);
  ctx.lineTo(cx - s * 0.48, cy - s * 0.66);
  ctx.lineTo(cx - s * 0.22, cy - s * 0.56);
  ctx.closePath();
  ctx.fill();
}

function drawFlagEmblem(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  emblem: string | undefined,
  color: string,
  bgColor: string,
  code?: string
) {
  if (!emblem) return;
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.fillStyle = color;
  if (emblem === 'star') {
    drawStar(ctx, cx, cy, h * 0.16, color);
  } else if (emblem === 'lstar') {
    drawStar(ctx, w * 0.14, cy, h * 0.11, color);
  } else if (emblem === '3star') {
    drawStar(ctx, cx - w * 0.17, cy, h * 0.095, color);
    drawStar(ctx, cx, cy, h * 0.095, color);
    drawStar(ctx, cx + w * 0.17, cy, h * 0.095, color);
  } else if (emblem === 'crescent' || emblem === 'lcrescent') {
    const rx = emblem === 'lcrescent' ? w * 0.18 : cx - w * 0.02;
    const ry = emblem === 'lcrescent' ? h * 0.28 : cy;
    const r = emblem === 'lcrescent' ? h * 0.14 : h * 0.18;
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.arc(rx + r * 0.34, ry, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, rx + r * 0.72, ry, r * 0.38, color);
  } else if (emblem === 'sword') {
    ctx.fillRect(w * 0.22, h * 0.28, w * 0.56, h * 0.07);
    ctx.fillRect(w * 0.26, h * 0.38, w * 0.48, h * 0.055);
    ctx.fillRect(w * 0.31, h * 0.22, w * 0.06, h * 0.12);
    ctx.fillRect(w * 0.58, h * 0.22, w * 0.06, h * 0.12);
    ctx.fillRect(w * 0.24, h * 0.61, w * 0.52, h * 0.05);
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.61);
    ctx.lineTo(w * 0.19, h * 0.635);
    ctx.lineTo(w * 0.24, h * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(w * 0.68, h * 0.55, w * 0.035, h * 0.16);
  } else if (emblem === 'tree') {
    if (code === 'CA') {
      drawMapleLeaf(ctx, cx, cy, h, color);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx, h * 0.30);
      ctx.lineTo(cx + w * 0.12, h * 0.58);
      ctx.lineTo(cx + w * 0.035, h * 0.58);
      ctx.lineTo(cx + w * 0.035, h * 0.70);
      ctx.lineTo(cx - w * 0.035, h * 0.70);
      ctx.lineTo(cx - w * 0.035, h * 0.58);
      ctx.lineTo(cx - w * 0.12, h * 0.58);
      ctx.closePath();
      ctx.fill();
    }
  } else if (emblem === 'eagle') {
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.35);
    ctx.lineTo(cx + w * 0.08, h * 0.42);
    ctx.lineTo(cx + w * 0.075, h * 0.60);
    ctx.lineTo(cx + w * 0.03, h * 0.65);
    ctx.lineTo(cx, h * 0.59);
    ctx.lineTo(cx - w * 0.03, h * 0.65);
    ctx.lineTo(cx - w * 0.075, h * 0.60);
    ctx.lineTo(cx - w * 0.08, h * 0.42);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'bar') {
    ctx.fillRect(w * 0.30, h * 0.43, w * 0.40, h * 0.14);
  } else if (emblem === 'dot') {
    ctx.beginPath();
    ctx.arc(cx, cy, h * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (emblem === 'dotl') {
    ctx.beginPath();
    ctx.arc(w * 0.36, cy, h * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (emblem === 'shield') {
    ctx.fillRect(cx - w * 0.07, cy - h * 0.12, w * 0.14, h * 0.24);
  } else if (emblem === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.2);
    ctx.lineTo(cx + w * 0.14, cy);
    ctx.lineTo(cx, cy + h * 0.2);
    ctx.lineTo(cx - w * 0.14, cy);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderFlagToCanvas(spec: CountryFlagSpec, w = 192, h = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const c = spec.colors;
  const c0 = c[0] ?? '#1e293b';
  const c1 = c[1] ?? '#ffffff';
  const c2 = c[2] ?? '#ef4444';
  const c3 = c[3] ?? '#111111';

  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, w, h);

  switch (spec.pattern) {
    case 'h2':
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c0, spec.code);
      break;
    case 'h3':
    case 'h3_star':
      ctx.fillStyle = c1;
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c1, spec.code);
      break;
    case 'h4': {
      const n = c.length;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = c[i];
        ctx.fillRect(0, (i * h) / n, w, h / n + 1);
      }
      break;
    }
    case 'v2':
      ctx.fillStyle = c1;
      ctx.fillRect(w * (spec.code === 'PT' ? 0.38 : 0.5), 0, w, h);
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c1, spec.code);
      break;
    case 'v3':
    case 'v3_emblem':
      if (spec.code === 'CA') {
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.25, 0, w * 0.5, h);
        ctx.fillStyle = c2;
        ctx.fillRect(w * 0.75, 0, w * 0.25 + 1, h);
      } else {
        ctx.fillStyle = c1;
        ctx.fillRect(w / 3, 0, w / 3, h);
        ctx.fillStyle = c2;
        ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
      }
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c1, spec.code);
      break;
    case 'h_chev':
      ctx.fillStyle = c1;
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.42, h * 0.5);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c3, spec.code);
      break;
    case 'h_trap':
      ctx.fillStyle = c1;
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.26, h / 3);
      ctx.lineTo(w * 0.26, (h * 2) / 3);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    case 'uae':
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.26, 0, w, h / 3);
      ctx.fillStyle = c2;
      ctx.fillRect(w * 0.26, h / 3, w, h / 3);
      ctx.fillStyle = c3;
      ctx.fillRect(w * 0.26, (h * 2) / 3, w, h / 3 + 1);
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w * 0.26, h);
      break;
    case 'serrated': {
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w * 0.28, 0);
      const teeth = 9;
      for (let i = 0; i < teeth; i++) {
        const yMid = ((i + 0.5) * h) / teeth;
        const yEnd = ((i + 1) * h) / teeth;
        ctx.lineTo(w * 0.40, yMid);
        ctx.lineTo(w * 0.28, yEnd);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'nordic':
      if (c[2]) {
        ctx.fillStyle = c[2];
        ctx.fillRect(w * 0.26, 0, w * 0.18, h);
        ctx.fillRect(0, h * 0.36, w, h * 0.28);
      }
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.30, 0, w * 0.10, h);
      ctx.fillRect(0, h * 0.42, w, h * 0.16);
      break;
    case 'cross':
      if (spec.code === 'CH') {
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.42, h * 0.22, w * 0.16, h * 0.56);
        ctx.fillRect(w * 0.30, h * 0.40, w * 0.40, h * 0.20);
      } else if (spec.code === 'DO') {
        ctx.fillStyle = c2;
        ctx.fillRect(w * 0.5, 0, w * 0.5, h * 0.5);
        ctx.fillRect(0, h * 0.5, w * 0.5, h * 0.5);
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.43, 0, w * 0.14, h);
        ctx.fillRect(0, h * 0.41, w, h * 0.18);
      } else if (spec.code === 'GE') {
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.42, 0, w * 0.16, h);
        ctx.fillRect(0, h * 0.40, w, h * 0.20);
        for (const [qx, qy] of [[0.21, 0.2], [0.79, 0.2], [0.21, 0.8], [0.79, 0.8]]) {
          ctx.fillRect(w * qx - w * 0.02, h * qy - h * 0.11, w * 0.04, h * 0.22);
          ctx.fillRect(w * qx - w * 0.075, h * qy - h * 0.03, w * 0.15, h * 0.06);
        }
      } else {
        ctx.fillStyle = c1;
        ctx.fillRect(w * 0.42, 0, w * 0.16, h);
        ctx.fillRect(0, h * 0.40, w, h * 0.20);
      }
      break;
    case 'saltire':
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.5, h * 0.5); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w, 0); ctx.lineTo(w * 0.5, h * 0.5); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c1;
      ctx.lineWidth = h * 0.16;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      break;
    case 'uk':
      drawMiniUnionJack(ctx, w, h);
      break;
    case 'canton_h': {
      const stripes =
        spec.code === 'US'
          ? 13
          : spec.code === 'MY'
            ? 14
            : spec.code === 'LR'
              ? 11
              : spec.code === 'TG'
                ? 5
                : 9;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? c0 : c1;
        ctx.fillRect(0, (i * h) / stripes, w, h / stripes + 0.8);
      }
      const cw = spec.code === 'US' ? w * 0.40 : spec.code === 'MY' ? w * 0.50 : w * 0.42;
      const cantonRows =
        spec.code === 'US'
          ? 7
          : spec.code === 'MY'
            ? 8
            : spec.code === 'LR'
              ? 5
              : spec.code === 'TG'
                ? 3
                : 5;
      const ch = (cantonRows / stripes) * h;
      ctx.fillStyle = c2;
      ctx.fillRect(0, 0, cw, ch);

      if (spec.code === 'US') {
        // Exact 50 stars arranged in 9 alternating staggered rows (6,5,6,5,6,5,6,5,6)
        const starR = Math.max(1.5, ch * 0.048);
        for (let r = 0; r < 9; r++) {
          const isEven = r % 2 === 0;
          const cols = isEven ? 6 : 5;
          const y = ((r + 1) / 10) * ch;
          for (let col = 0; col < cols; col++) {
            const x = isEven
              ? ((col + 0.5) / 6) * cw
              : ((col + 1) / 6) * cw;
            drawStar(ctx, x, y, starR, '#ffffff');
          }
        }
      } else if (spec.code === 'MY') {
        const mx = cw * 0.40;
        const my = ch * 0.50;
        const mr = ch * 0.30;
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(mx + mr * 0.28, my, mr * 0.82, 0, Math.PI * 2);
        ctx.fill();
        drawStar(ctx, cw * 0.64, my, ch * 0.24, '#ffcc00', 14);
      } else if (spec.emblem === 'cross') {
        ctx.fillStyle = spec.emblemColor ?? '#ffffff';
        ctx.fillRect(cw * 0.40, 0, cw * 0.20, ch);
        ctx.fillRect(0, ch * 0.40, cw, ch * 0.20);
      } else if (spec.code === 'UY') {
        ctx.fillStyle = spec.emblemColor ?? '#fcd116';
        ctx.beginPath();
        ctx.arc(cw * 0.5, ch * 0.5, ch * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawStar(ctx, cw * 0.5, ch * 0.5, ch * 0.28, spec.emblemColor ?? '#ffffff');
      }
      break;
    }
    case 'canton_s':
      if (spec.code === 'CL') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h * 0.5);
        ctx.fillStyle = c1;
        ctx.fillRect(0, 0, w * 0.36, h * 0.5);
        drawStar(ctx, w * 0.18, h * 0.25, h * 0.13, '#ffffff');
      } else if (spec.code === 'AU' || spec.code === 'NZ' || spec.code === 'FJ' || spec.code === 'TV') {
        drawMiniUnionJack(ctx, w * 0.5, h * 0.5);
        if (spec.code === 'AU') {
          drawStar(ctx, w * 0.25, h * 0.75, h * 0.13, '#ffffff', 7);
          drawStar(ctx, w * 0.75, h * 0.20, h * 0.055, '#ffffff', 7);
          drawStar(ctx, w * 0.63, h * 0.44, h * 0.055, '#ffffff', 7);
          drawStar(ctx, w * 0.86, h * 0.38, h * 0.055, '#ffffff', 7);
          drawStar(ctx, w * 0.75, h * 0.82, h * 0.06, '#ffffff', 7);
          drawStar(ctx, w * 0.81, h * 0.54, h * 0.038, '#ffffff', 5);
        } else if (spec.code === 'NZ') {
          for (const [sx, sy] of [[0.75, 0.22], [0.64, 0.46], [0.86, 0.40], [0.75, 0.82]]) {
            drawStar(ctx, w * sx, h * sy, h * 0.072, '#ffffff');
            drawStar(ctx, w * sx, h * sy, h * 0.052, '#cc142b');
          }
        } else if (spec.code === 'FJ') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(w * 0.68, h * 0.36, w * 0.14, h * 0.26);
        } else {
          for (const [sx, sy] of [[0.56, 0.75], [0.66, 0.60], [0.76, 0.48], [0.86, 0.32], [0.86, 0.68]]) {
            drawStar(ctx, w * sx, h * sy, h * 0.05, '#ffce00');
          }
        }
      } else {
        ctx.fillStyle = c1;
        ctx.fillRect(0, 0, w * 0.44, h * 0.52);
        if (spec.emblem === 'cross') {
          ctx.fillStyle = spec.emblemColor ?? '#c10000';
          ctx.fillRect(w * 0.18, h * 0.10, w * 0.08, h * 0.32);
          ctx.fillRect(w * 0.10, h * 0.21, w * 0.24, h * 0.10);
        } else if (spec.code === 'CN') {
          drawStar(ctx, w * 0.16, h * 0.26, h * 0.12, '#ffde00');
          for (const [sx, sy] of [[0.30, 0.12], [0.35, 0.22], [0.35, 0.34], [0.30, 0.43]]) {
            drawStar(ctx, w * sx, h * sy, h * 0.042, '#ffde00');
          }
        } else {
          drawStar(ctx, w * 0.22, h * 0.26, h * 0.13, spec.emblemColor ?? '#ffffff');
        }
      }
      break;
    case 'circle':
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.27, 0, Math.PI * 2);
      ctx.fill();
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? c0, c1, spec.code);
      break;
    case 'diag':
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c1;
      ctx.lineWidth = h * 0.26;
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(w, 0);
      ctx.stroke();
      break;
    case 'brazil':
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.12);
      ctx.lineTo(w * 0.88, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.88);
      ctx.lineTo(w * 0.12, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = h * 0.042;
      ctx.beginPath();
      ctx.moveTo(w * 0.32, h * 0.47);
      ctx.quadraticCurveTo(w * 0.5, h * 0.42, w * 0.68, h * 0.53);
      ctx.stroke();
      for (const [sx, sy] of [[0.43, 0.56], [0.50, 0.60], [0.56, 0.55], [0.47, 0.41]]) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w * sx, h * sy, w * 0.015, w * 0.015);
      }
      break;
    case 'solid_emblem':
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c0, spec.code);
      break;
    case 'sa':
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = h * 0.32;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.42, h * 0.5); ctx.lineTo(w, h * 0.5);
      ctx.moveTo(0, h); ctx.lineTo(w * 0.42, h * 0.5);
      ctx.stroke();
      ctx.strokeStyle = c1;
      ctx.lineWidth = h * 0.20;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.42, h * 0.5); ctx.lineTo(w, h * 0.5);
      ctx.moveTo(0, h); ctx.lineTo(w * 0.42, h * 0.5);
      ctx.stroke();
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.15); ctx.lineTo(w * 0.26, h * 0.5); ctx.lineTo(0, h * 0.85); ctx.closePath(); ctx.fill();
      break;
    case 'cz':
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w * 0.45, h * 0.5); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      drawFlagEmblem(ctx, w, h, spec.emblem, spec.emblemColor ?? '#ffffff', c2, spec.code);
      break;
    case 'panama':
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.5, 0, w * 0.5, h * 0.5);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.5, w * 0.5, h * 0.5);
      drawStar(ctx, w * 0.25, h * 0.25, h * 0.12, c2);
      drawStar(ctx, w * 0.75, h * 0.75, h * 0.12, c1);
      break;
    case 'seychelles':
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = c[i] ?? '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, h);
        if (i === 0) { ctx.lineTo(0, 0); ctx.lineTo(w * 0.34, 0); }
        else if (i === 1) { ctx.lineTo(w * 0.34, 0); ctx.lineTo(w * 0.68, 0); }
        else if (i === 2) { ctx.lineTo(w * 0.68, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.34); }
        else if (i === 3) { ctx.lineTo(w, h * 0.34); ctx.lineTo(w, h * 0.68); }
        else { ctx.lineTo(w, h * 0.68); ctx.lineTo(w, h); }
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'custom_kr': {
      // Tilted Taegeuk + 4 diagonal corner trigrams
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(Math.atan2(2, 3));
      const tr = h * 0.24;
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(0, 0, tr, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(0, 0, tr, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(-tr * 0.5, 0, tr * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(tr * 0.5, 0, tr * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const drawTrigram = (tx: number, ty: number, angle: number, brokenMask: [boolean, boolean, boolean]) => {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(angle);
        ctx.fillStyle = '#111111';
        const bw = w * 0.14;
        const bh = h * 0.036;
        const gap = h * 0.06;
        brokenMask.forEach((broken, idx) => {
          const yy = (idx - 1) * gap - bh * 0.5;
          if (!broken) {
            ctx.fillRect(-bw * 0.5, yy, bw, bh);
          } else {
            ctx.fillRect(-bw * 0.5, yy, bw * 0.44, bh);
            ctx.fillRect(bw * 0.06, yy, bw * 0.44, bh);
          }
        });
        ctx.restore();
      };
      drawTrigram(w * 0.22, h * 0.24, -Math.atan2(2, 3), [false, false, false]);
      drawTrigram(w * 0.78, h * 0.24, Math.atan2(2, 3), [true, false, true]);
      drawTrigram(w * 0.22, h * 0.76, Math.atan2(2, 3), [false, true, false]);
      drawTrigram(w * 0.78, h * 0.76, -Math.atan2(2, 3), [true, true, true]);
      break;
    }
  }

  // Subtle fabric edge border so white flags stay crisp on bright skies
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  return canvas;
}

const flagTextureCache = new Map<string, THREE.CanvasTexture>();
const flagDataUrlCache = new Map<string, string>();

export function getFlagTexture(flagId: string): THREE.CanvasTexture | null {
  const existing = flagTextureCache.get(flagId);
  if (existing) return existing;
  const spec = FLAG_MAP.get(flagId);
  if (!spec) return null;
  const canvas = renderFlagToCanvas(spec, 192, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  flagTextureCache.set(flagId, tex);
  return tex;
}

export function getFlagPreviewDataUrl(flagId: string): string {
  const existing = flagDataUrlCache.get(flagId);
  if (existing) return existing;
  const spec = FLAG_MAP.get(flagId);
  if (!spec) return '';
  const url = renderFlagToCanvas(spec, 128, 84).toDataURL('image/png');
  flagDataUrlCache.set(flagId, url);
  return url;
}

// ===== HIGH-CONTRAST PROCEDURAL CAR DECAL TEXTURE GENERATOR (team-color proof!) =====
export function renderDecalToCanvas(
  style: DecalStyleId,
  colorHex: string,
  size = 256,
  withPreviewBg = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (withPreviewBg) {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#0f2847');
    g.addColorStop(1, '#1e293b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
  }
  if (style === 'none') return canvas;

  const s = size;
  const cx = s * 0.5;
  const cy = s * 0.5;
  const isDark = colorHex.toLowerCase() === '#111827';
  const outlineCol = isDark ? 'rgba(255,255,255,0.88)' : 'rgba(6,10,18,0.86)';

  const paintShape = (lineW = s * 0.024) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.fillStyle = colorHex;
    ctx.fill();
  };

  ctx.save();
  switch (style) {
    case 'racing_stripes':
      for (const ox of [-0.14, 0.14]) {
        ctx.beginPath();
        ctx.rect(cx + ox * s - s * 0.085, 0, s * 0.17, s);
        paintShape(s * 0.02);
      }
      ctx.fillStyle = outlineCol;
      ctx.fillRect(cx - s * 0.27, 0, s * 0.022, s);
      ctx.fillRect(cx + s * 0.248, 0, s * 0.022, s);
      break;

    case 'flames':
      for (let i = 0; i < 5; i++) {
        const bx = s * (0.12 + i * 0.19);
        const h = s * (i % 2 === 0 ? 0.84 : 0.64);
        ctx.beginPath();
        ctx.moveTo(bx - s * 0.11, s);
        ctx.quadraticCurveTo(bx - s * 0.14, s - h * 0.45, bx + (i - 2) * s * 0.04, s - h);
        ctx.quadraticCurveTo(bx + s * 0.14, s - h * 0.42, bx + s * 0.11, s);
        ctx.closePath();
        paintShape(s * 0.026);
      }
      // Hot white inner core tips
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 3; i++) {
        const bx = s * (0.24 + i * 0.26);
        ctx.beginPath();
        ctx.moveTo(bx - s * 0.05, s);
        ctx.quadraticCurveTo(bx, s * 0.56, bx + s * 0.05, s);
        ctx.closePath();
        ctx.fill();
      }
      break;

    case 'lightning':
      for (const ox of [-0.22, 0.0, 0.22]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox * s + s * 0.05, s * 0.04);
        ctx.lineTo(cx + ox * s - s * 0.11, s * 0.44);
        ctx.lineTo(cx + ox * s + s * 0.02, s * 0.46);
        ctx.lineTo(cx + ox * s - s * 0.10, s * 0.94);
        ctx.lineTo(cx + ox * s + s * 0.13, s * 0.40);
        ctx.lineTo(cx + ox * s - s * 0.01, s * 0.38);
        ctx.closePath();
        paintShape(s * 0.022);
      }
      break;

    case 'checker_flag': {
      const cells = 6;
      const cw = s / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = colorHex;
            ctx.fillRect(c * cw, r * cw, cw, cw);
          } else {
            ctx.fillStyle = 'rgba(10,14,22,0.78)';
            ctx.fillRect(c * cw, r * cw, cw, cw);
          }
        }
      }
      break;
    }

    case 'hazard_stripes':
      ctx.beginPath();
      for (let i = -3; i < 7; i++) {
        const x = i * s * 0.22;
        ctx.moveTo(x, s);
        ctx.lineTo(x + s * 0.11, s);
        ctx.lineTo(x + s * 0.38, 0);
        ctx.lineTo(x + s * 0.27, 0);
        ctx.closePath();
      }
      paintShape(s * 0.025);
      break;

    case 'tiger_claws':
      for (let i = -1; i <= 1; i++) {
        const ox = i * s * 0.22;
        ctx.beginPath();
        ctx.moveTo(cx + ox - s * 0.08, s * 0.08);
        ctx.quadraticCurveTo(cx + ox + s * 0.09, s * 0.46, cx + ox - s * 0.02, s * 0.92);
        ctx.quadraticCurveTo(cx + ox + s * 0.01, s * 0.48, cx + ox - s * 0.15, s * 0.14);
        ctx.closePath();
        paintShape(s * 0.022);
      }
      break;

    case 'shark_teeth':
      ctx.beginPath();
      ctx.moveTo(s * 0.05, s * 0.26);
      ctx.quadraticCurveTo(cx, s * 0.08, s * 0.95, s * 0.26);
      ctx.quadraticCurveTo(cx, s * 0.92, s * 0.05, s * 0.26);
      ctx.fillStyle = '#991b1b';
      ctx.fill();
      ctx.strokeStyle = outlineCol;
      ctx.lineWidth = s * 0.03;
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const tx = s * (0.14 + i * 0.14);
        ctx.moveTo(tx - s * 0.06, s * 0.25);
        ctx.lineTo(tx, s * 0.56);
        ctx.lineTo(tx + s * 0.06, s * 0.25);
      }
      paintShape(s * 0.018);
      break;

    case 'carbon_hex': {
      const r = s * 0.11;
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = s * 0.024;
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 6; col++) {
          const hx = col * r * 1.75 + (row % 2 === 0 ? 0 : r * 0.87);
          const hy = row * r * 1.5;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3 + Math.PI / 6;
            const px = hx + Math.cos(a) * r * 0.86;
            const py = hy + Math.sin(a) * r * 0.86;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }

    case 'camo_stealth': {
      const blobs = [
        [0.18, 0.22, 0.24], [0.72, 0.18, 0.22], [0.46, 0.48, 0.28],
        [0.16, 0.74, 0.22], [0.80, 0.72, 0.25], [0.52, 0.84, 0.16],
      ];
      blobs.forEach(([bx, by, br], idx) => {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + idx;
          const rr = br * s * (k % 2 === 0 ? 1 : 0.66);
          const px = bx * s + Math.cos(a) * rr;
          const py = by * s + Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = idx % 2 === 0 ? colorHex : 'rgba(255,255,255,0.42)';
        ctx.fill();
        ctx.strokeStyle = outlineCol;
        ctx.lineWidth = s * 0.015;
        ctx.stroke();
      });
      break;
    }

    case 'cyber_circuit':
      ctx.strokeStyle = outlineCol;
      ctx.lineWidth = s * 0.048;
      ctx.beginPath();
      ctx.moveTo(s * 0.12, s * 0.18); ctx.lineTo(s * 0.36, s * 0.18); ctx.lineTo(s * 0.48, s * 0.34); ctx.lineTo(s * 0.48, s * 0.86);
      ctx.moveTo(s * 0.88, s * 0.18); ctx.lineTo(s * 0.64, s * 0.18); ctx.lineTo(s * 0.52, s * 0.34);
      ctx.moveTo(s * 0.18, s * 0.62); ctx.lineTo(s * 0.34, s * 0.62); ctx.lineTo(s * 0.44, s * 0.76);
      ctx.moveTo(s * 0.82, s * 0.62); ctx.lineTo(s * 0.66, s * 0.62); ctx.lineTo(s * 0.56, s * 0.76);
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = s * 0.024;
      ctx.stroke();
      for (const [nx, ny] of [[0.12, 0.18], [0.88, 0.18], [0.18, 0.62], [0.82, 0.62], [0.48, 0.86], [0.5, 0.34]]) {
        ctx.beginPath();
        ctx.arc(nx * s, ny * s, s * 0.046, 0, Math.PI * 2);
        paintShape(s * 0.018);
      }
      break;

    case 'neon_pulse':
      for (let i = 0; i < 3; i++) {
        const yOff = (i - 1) * s * 0.24;
        ctx.beginPath();
        ctx.moveTo(0, cy + yOff);
        ctx.lineTo(s * 0.28, cy + yOff);
        ctx.lineTo(s * 0.38, cy + yOff - s * 0.18);
        ctx.lineTo(s * 0.50, cy + yOff + s * 0.20);
        ctx.lineTo(s * 0.62, cy + yOff - s * 0.12);
        ctx.lineTo(s * 0.72, cy + yOff);
        ctx.lineTo(s, cy + yOff);
        ctx.strokeStyle = outlineCol;
        ctx.lineWidth = s * 0.05;
        ctx.stroke();
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = s * 0.026;
        ctx.stroke();
      }
      break;

    case 'viper_scales': {
      const r = s * 0.13;
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 6; col++) {
          const sx = col * r * 1.55 + (row % 2 === 0 ? 0 : r * 0.78);
          const sy = row * r * 1.15;
          ctx.beginPath();
          ctx.arc(sx, sy, r * 0.72, 0, Math.PI);
          ctx.closePath();
          paintShape(s * 0.016);
        }
      }
      break;
    }

    case 'venom_web':
      ctx.strokeStyle = outlineCol;
      ctx.lineWidth = s * 0.036;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55);
        ctx.stroke();
      }
      for (const rr of [0.14, 0.28, 0.42]) {
        ctx.beginPath();
        ctx.arc(cx, cy, rr * s, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = s * 0.016;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55);
        ctx.stroke();
      }
      for (const rr of [0.14, 0.28, 0.42]) {
        ctx.beginPath();
        ctx.arc(cx, cy, rr * s, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;

    case 'sakura_drift':
      for (const [fx, fy, fr] of [[0.3, 0.3, 0.14], [0.7, 0.45, 0.16], [0.38, 0.74, 0.13], [0.72, 0.18, 0.09], [0.18, 0.62, 0.08]]) {
        for (let p = 0; p < 5; p++) {
          const a = (p * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(fx * s + Math.cos(a) * fr * s * 0.6, fy * s + Math.sin(a) * fr * s * 0.6, fr * s * 0.48, fr * s * 0.28, a, 0, Math.PI * 2);
          paintShape(s * 0.014);
        }
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, fr * s * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case 'samurai_slash':
      ctx.beginPath();
      ctx.moveTo(s * 0.06, s * 0.88);
      ctx.quadraticCurveTo(s * 0.48, s * 0.44, s * 0.94, s * 0.08);
      ctx.lineTo(s * 0.88, s * 0.24);
      ctx.quadraticCurveTo(s * 0.50, s * 0.56, s * 0.16, s * 0.94);
      ctx.closePath();
      paintShape(s * 0.026);
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.26, 0, Math.PI * 2);
      ctx.strokeStyle = outlineCol;
      ctx.lineWidth = s * 0.05;
      ctx.stroke();
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = s * 0.025;
      ctx.stroke();
      break;

    case 'wolf_pack':
      // Bold geometric wolf head emblem
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.28, s * 0.12); // left ear
      ctx.lineTo(cx - s * 0.12, s * 0.26);
      ctx.lineTo(cx + s * 0.12, s * 0.26);
      ctx.lineTo(cx + s * 0.28, s * 0.12); // right ear
      ctx.lineTo(cx + s * 0.34, s * 0.48);
      ctx.lineTo(cx + s * 0.20, s * 0.72);
      ctx.lineTo(cx, s * 0.90);
      ctx.lineTo(cx - s * 0.20, s * 0.72);
      ctx.lineTo(cx - s * 0.34, s * 0.48);
      ctx.closePath();
      paintShape(s * 0.03);
      // Glowing eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.20, s * 0.46); ctx.lineTo(cx - s * 0.06, s * 0.52); ctx.lineTo(cx - s * 0.16, s * 0.56); ctx.closePath();
      ctx.moveTo(cx + s * 0.20, s * 0.46); ctx.lineTo(cx + s * 0.06, s * 0.52); ctx.lineTo(cx + s * 0.16, s * 0.56); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx - s * 0.13, s * 0.51, s * 0.025, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.13, s * 0.51, s * 0.025, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'skull_king':
      ctx.beginPath();
      ctx.arc(cx, s * 0.44, s * 0.30, Math.PI, 0);
      ctx.lineTo(cx + s * 0.26, s * 0.66);
      ctx.lineTo(cx + s * 0.16, s * 0.86);
      ctx.lineTo(cx - s * 0.16, s * 0.86);
      ctx.lineTo(cx - s * 0.26, s * 0.66);
      ctx.closePath();
      paintShape(s * 0.03);
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(cx - s * 0.11, s * 0.48, s * 0.075, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.11, s * 0.48, s * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, s * 0.58); ctx.lineTo(cx - s * 0.05, s * 0.68); ctx.lineTo(cx + s * 0.05, s * 0.68); ctx.closePath();
      ctx.fill();
      for (const tx of [-0.09, -0.03, 0.03, 0.09]) {
        ctx.fillRect(cx + tx * s - s * 0.012, s * 0.74, s * 0.024, s * 0.11);
      }
      break;

    case 'arabic_kufic':
      // 8-pointed Rub el Hizb geometric star crest
      for (const rot of [0, Math.PI / 4]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.rect(-s * 0.28, -s * 0.28, s * 0.56, s * 0.56);
        ctx.strokeStyle = outlineCol;
        ctx.lineWidth = s * 0.065;
        ctx.stroke();
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = s * 0.036;
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.12, 0, Math.PI * 2);
      paintShape(s * 0.024);
      break;

    case 'falcon_crest':
    case 'phoenix_wings':
      // Sweeping symmetrical wings
      for (const side of [-1, 1]) {
        for (let f = 0; f < 4; f++) {
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.04, s * (0.28 + f * 0.13));
          ctx.quadraticCurveTo(
            cx + side * s * (0.28 + f * 0.02),
            s * (0.14 + f * 0.14),
            cx + side * s * (0.46 - f * 0.05),
            s * (0.18 + f * 0.18)
          );
          ctx.lineTo(cx + side * s * 0.04, s * (0.38 + f * 0.12));
          ctx.closePath();
          paintShape(s * 0.02);
        }
      }
      ctx.beginPath();
      ctx.moveTo(cx, s * 0.14);
      ctx.lineTo(cx + s * 0.08, s * 0.44);
      ctx.lineTo(cx, s * 0.86);
      ctx.lineTo(cx - s * 0.08, s * 0.44);
      ctx.closePath();
      paintShape(s * 0.022);
      break;

    case 'galaxy_stars':
      for (const [sx, sy, sr] of [
        [0.5, 0.5, 0.22], [0.22, 0.24, 0.11], [0.78, 0.26, 0.12],
        [0.24, 0.78, 0.10], [0.76, 0.74, 0.13], [0.5, 0.16, 0.07],
      ]) {
        drawStar(ctx, sx * s, sy * s, sr * s, outlineCol);
        drawStar(ctx, sx * s, sy * s, sr * s * 0.78, colorHex);
      }
      break;

    case 'tribal_dragon':
      ctx.beginPath();
      ctx.moveTo(cx, s * 0.06);
      ctx.bezierCurveTo(s * 0.88, s * 0.12, s * 0.92, s * 0.52, cx, s * 0.50);
      ctx.bezierCurveTo(s * 0.12, s * 0.48, s * 0.14, s * 0.84, cx, s * 0.94);
      ctx.bezierCurveTo(s * 0.34, s * 0.78, s * 0.32, s * 0.62, cx, s * 0.62);
      ctx.bezierCurveTo(s * 0.74, s * 0.62, s * 0.70, s * 0.26, cx, s * 0.24);
      ctx.closePath();
      paintShape(s * 0.028);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * s * 0.08, s * 0.18);
        ctx.lineTo(cx + side * s * 0.36, s * 0.08);
        ctx.lineTo(cx + side * s * 0.20, s * 0.30);
        ctx.closePath();
        paintShape(s * 0.02);
      }
      break;

    case 'golden_crown':
      ctx.beginPath();
      ctx.moveTo(s * 0.14, s * 0.74);
      ctx.lineTo(s * 0.10, s * 0.30);
      ctx.lineTo(s * 0.32, s * 0.50);
      ctx.lineTo(cx, s * 0.18);
      ctx.lineTo(s * 0.68, s * 0.50);
      ctx.lineTo(s * 0.90, s * 0.30);
      ctx.lineTo(s * 0.86, s * 0.74);
      ctx.closePath();
      paintShape(s * 0.032);
      ctx.fillStyle = outlineCol;
      ctx.fillRect(s * 0.14, s * 0.76, s * 0.72, s * 0.09);
      ctx.fillStyle = colorHex;
      ctx.fillRect(s * 0.16, s * 0.78, s * 0.68, s * 0.05);
      for (const gx of [0.30, 0.50, 0.70]) {
        ctx.fillStyle = gx === 0.5 ? '#ef4444' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(gx * s, s * 0.64, s * 0.042, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
  ctx.restore();
  return canvas;
}

const decalTexCache = new Map<string, THREE.CanvasTexture>();
const decalPreviewCache = new Map<string, string>();

export function getDecalTexture(style: DecalStyleId, colorHex: string): THREE.CanvasTexture | null {
  if (style === 'none') return null;
  const key = `${style}_${colorHex.toLowerCase()}`;
  const existing = decalTexCache.get(key);
  if (existing) return existing;
  const canvas = renderDecalToCanvas(style, colorHex, 256, false);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  decalTexCache.set(key, tex);
  return tex;
}

export function getDecalPreviewDataUrl(style: DecalStyleId, colorHex: string): string {
  const key = `${style}_${colorHex.toLowerCase()}`;
  const existing = decalPreviewCache.get(key);
  if (existing) return existing;
  const url = renderDecalToCanvas(style, colorHex, 96, true).toDataURL('image/png');
  decalPreviewCache.set(key, url);
  return url;
}
