import type { LuggageSpec } from '@/lib/types';

export const SPEC_CHECKED_AT = '2026-12-26';

/**
 * 14 manufacturer-verified SKU carry-on models.
 * Unverified SKU specs (리드볼트 몬딱/오딧 플랩, HUNDO V2 혼재, Omni 2 404, 로우로우 세대 미확정)
 * are intentionally excluded from confirmed pass/fail verdicts and labeled separately as "사양 확인 필요".
 */
export const LUGGAGE_CATALOG: LuggageSpec[] = [
  {
    key: 'travelpro-platinum-elite-21',
    nameKo: 'Travelpro Platinum Elite 21"',
    nameEn: 'Travelpro Platinum Elite 21" Expandable Carry-On Spinner',
    brandKo: '트래블프로',
    hCm: 59.7,
    wCm: 36.8,
    dCm: 22.9,
    expandedDCm: 27.9,
    expandedIsApprox: true,
    weightKg: 3.54,
    capacityL: 46,
    isUsOversizeSpec: true,
    specNote:
      '공식 외경 23.5×14.5×9in(59.69×36.83×22.86cm), 공차 7.8lb(3.54kg), 바퀴·손잡이 포함. 2인치 확장은 근사치. 원문에 21형이 명시된 경우에만 확정 매칭.',
    officialSpecUrl:
      'https://travelpro.com/collections/platinum%C2%AE-elite-soft-side-collection/products/platinum%C2%AE-elite-21-expandable-carry-on-spinner',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: [],
    genrankPrimarySlug: 'travelpro-platinum-elite',
    aliases: ['platinum elite 21', 'travelpro platinum elite 21'],
    excludePatterns: ['international', 'intl', '20"', '20인치', 'compact'],
    requirePatterns: ['21'],
    ambiguousSeriesPatterns: ['travelpro platinum elite', '트래블프로 플래티넘 엘리트', 'platinum elite'],
  },
  {
    key: 'monos-carry-on-pro',
    nameKo: 'Monos Carry-On Pro',
    nameEn: 'Monos Carry-On Pro',
    brandKo: '모노스',
    hCm: 55.9,
    wCm: 35.6,
    dCm: 22.9,
    expandedDCm: null,
    weightKg: 3.54,
    capacityL: 36,
    isUsOversizeSpec: true,
    specNote:
      '공식 외경 22×14×9in(55.9×35.6×22.9cm, 합 114.4cm), 공차 3.54kg, 손잡이·바퀴 포함. Pro Plus 파생형은 제외.',
    officialSpecUrl: 'https://monos.com/products/carry-on-pro?variant=32538695270474',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['2cc54c99-bc5a-4954-8513-bcf4992e7f42'],
    genrankPrimarySlug: 'monos-carry-on-pro-2',
    aliases: ['monos carry-on pro', 'monos carry on pro', '모노스 캐리온 프로'],
    excludePatterns: ['pro plus', 'pro+'],
  },
  {
    key: 'away-the-carry-on',
    nameKo: 'Away The Carry-On',
    nameEn: 'Away The Carry-On (Jet Black)',
    brandKo: '어웨이',
    hCm: 55.9,
    wCm: 36.6,
    dCm: 23.1,
    expandedDCm: null,
    weightKg: 3.4,
    capacityL: 39.8,
    isUsOversizeSpec: true,
    specNote:
      '공식 Jet Black 기준 외경 55.9×36.6×23.1cm(22.0×14.4×9.1in, 합 115.6cm), 공차 3.4kg. Pocket형 및 타 브랜드(Béis) 제외.',
    officialSpecUrl: 'https://www.awaytravel.com/products/carry-on-jet-black?v=1.117.0-02-11-26',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['a8d7840b-5999-4eba-bd55-38e3fa550504'],
    genrankPrimarySlug: 'away-the-carry-on-2',
    aliases: ['away the carry-on', 'the carry-on', '어웨이 더 캐리온', 'away carry-on'],
    excludePatterns: ['béis', 'beis', 'pocket', 'bigger', 'flex'],
  },
  {
    key: 'briggs-riley-baseline-essential',
    nameKo: 'Briggs & Riley Baseline Essential',
    nameEn: 'Briggs & Riley Baseline Essential Carry-On Spinner',
    brandKo: '브릭스앤라일리',
    hCm: 55.9,
    wCm: 35.6,
    dCm: 22.9,
    expandedDCm: 29.2,
    weightKg: 4.6,
    capacityL: 38,
    isUsOversizeSpec: true,
    specNote:
      '공식 공차 4.6kg, 외경 55.9×35.6×22.9cm(확장 최대 29.2cm). 피치 7kg에서 노트북 백팩(2.0kg) 동반 시 남은 옷 무게는 0.4kg뿐.',
    officialSpecUrl:
      'https://www.briggs-riley.com/products/essential-carry-on-spinner?variant=39999346638890',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['9d33a1cf-1887-4a1e-8f33-a02d593ec0bd'],
    genrankPrimarySlug: 'briggs-riley-baseline-essential-carry-on',
    aliases: ['baseline essential', 'briggs & riley baseline essential', 'briggs and riley baseline essential'],
    excludePatterns: ['international', 'global', 'compact'],
    requirePatterns: ['essential'],
    ambiguousSeriesPatterns: ['briggs & riley baseline', '브릭스 앤 라일리', '브릭스앤라일리'],
  },
  {
    key: 'away-the-bigger-carry-on',
    nameKo: 'Away The Bigger Carry-On',
    nameEn: 'Away The Bigger Carry-On (Cream White)',
    brandKo: '어웨이',
    hCm: 58.4,
    wCm: 39.1,
    dCm: 23.9,
    expandedDCm: null,
    weightKg: 3.58,
    capacityL: 47.9,
    isUsOversizeSpec: true,
    specNote:
      '현행 Cream White 공식 외경 23×15.4×9.4in(58.4×39.1×23.9cm, 합 121.4cm), 공차 7.9lb(3.58kg). 구형 22.7인치판과 세대 구분 필요.',
    officialSpecUrl: 'https://www.awaytravel.com/products/bigger-carry-on-cream-white',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['9e475b60-4c89-4a1f-9232-300285992017'],
    genrankPrimarySlug: 'away-the-bigger-carry-on-2',
    aliases: ['away the bigger carry-on', 'the bigger carry-on', 'bigger carry-on', '비거 캐리온'],
    excludePatterns: ['flex'],
  },
  {
    key: 'samsonite-freeform-carryon',
    nameKo: 'Samsonite Freeform Carry-On',
    nameEn: 'Samsonite Freeform Carry-On Spinner (78255)',
    brandKo: '쌤소나이트',
    hCm: 58.4,
    wCm: 38.1,
    dCm: 24.8,
    expandedDCm: 27.3,
    expandedIsApprox: true,
    weightKg: 2.95,
    capacityL: 38,
    isUsOversizeSpec: true,
    specNote:
      '공식 78255 외경 23×15×9.75in(58.4×38.1×24.8cm, 합 121.3cm), 6.5lb(2.95kg). 1인치 확장 적용 시 약 27.3cm.',
    officialSpecUrl: 'https://shop.samsonite.com/freeform-carry-on-spinner/78255XXXX.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['eb8ef776-0bbb-4cf5-b555-ac3d2859e257'],
    genrankPrimarySlug: 'samsonite-freeform-carry-on-spinner',
    aliases: ['samsonite freeform', 'freeform carry-on', 'freeform', '쌤소나이트 프리폼'],
    excludePatterns: ['medium', 'large', '24', '28'],
  },
  {
    key: 'samsonite-enwrap',
    nameKo: '쌤소나이트 ENWRAP 55/20 EXP',
    nameEn: 'Samsonite ENWRAP Spinner 55/20 EXP (125647)',
    brandKo: '쌤소나이트',
    hCm: 55.0,
    wCm: 36.0,
    dCm: 24.0,
    expandedDCm: 28.0,
    weightKg: 3.0,
    capacityL: 38,
    isUsOversizeSpec: false,
    specNote:
      '공식 125647 기본 55×36×24cm(합 115cm), 공차 3.0kg, 확장 최대 28cm. 대한항공·피치 합 115cm 충족(확장 시 119cm 초과).',
    officialSpecUrl:
      'https://www.samsonite.co.kr/samsonite/enwrap/%EC%BA%90%EB%A6%AC%EC%96%B4-55/20-exp/ss-125647-8188.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['7eaf766d-ca96-4b42-8c2b-759f8b421255'],
    genrankPrimarySlug: '쌤소나이트-enwrap',
    aliases: ['쌤소나이트 enwrap', 'samsonite enwrap', 'enwrap', '인랩'],
    excludePatterns: ['68', '75', '24', '28'],
  },
  {
    key: 'travelpro-maxlite-5-21',
    nameKo: 'Travelpro Maxlite 5 21"',
    nameEn: 'Travelpro Maxlite 5 21" Expandable Carry-On Spinner',
    brandKo: '트래블프로',
    hCm: 58.4,
    wCm: 36.8,
    dCm: 22.9,
    expandedDCm: 27.9,
    expandedIsApprox: true,
    weightKg: 2.45,
    capacityL: 46,
    isUsOversizeSpec: true,
    specNote:
      '공식 바퀴·손잡이 포함 23×14.5×9in(58.4×36.8×22.9cm, 합 118.1cm), 5.4lb(2.45kg). 2인치 경사 확장은 근사치.',
    officialSpecUrl:
      'https://travelpro.com/collections/maxlite%C2%AE-5/products/maxlite%C2%AE-5-21-expandable-carry-on-spinner',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['206349db-8a76-444a-b0c8-2549f5e9fd19'],
    genrankPrimarySlug: 'travelpro-maxlite-5-21-carry-on-spinner',
    aliases: ['travelpro maxlite 5', 'maxlite 5 21', 'maxlite 5', '맥스라이트 5'],
    excludePatterns: ['international', '19', '20', '25', '29'],
  },
  {
    key: 'rimowa-essential-cabin',
    nameKo: '리모와 에센셜 캐빈',
    nameEn: 'RIMOWA Essential Cabin (83253691)',
    brandKo: '리모와',
    hCm: 55.0,
    wCm: 39.0,
    dCm: 23.0,
    expandedDCm: null,
    weightKg: 3.2,
    capacityL: 36,
    isUsOversizeSpec: false,
    specNote:
      '공식 사양 55×39×23cm(합 117cm), 공차 3.2kg. 가로 39cm로 에어아시아(36cm) 초과, 합 115cm 규정 초과. Cabin S(두께 20cm)와 별도.',
    officialSpecUrl: 'https://www.rimowa.com/pl/en/luggage/colour/blue/cabin/83253691.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['bb2d8e73-5a9c-4872-9849-fe1551ee6ed4'],
    genrankPrimarySlug: '리모와-에센셜-캐빈-essential-cabin',
    aliases: ['리모와 에센셜 캐빈', 'rimowa essential cabin', 'essential cabin', '에센셜 캐빈'],
    excludePatterns: ['cabin s', 'cabin plus', 'plus', 'check-in'],
  },
  {
    key: 'rimowa-essential-cabin-s',
    nameKo: '리모와 에센셜 캐빈 S',
    nameEn: 'RIMOWA Essential Cabin S (83252631)',
    brandKo: '리모와',
    hCm: 55.0,
    wCm: 39.0,
    dCm: 20.0,
    expandedDCm: null,
    weightKg: 3.1,
    capacityL: 34,
    isUsOversizeSpec: false,
    specNote:
      '공식 사양 55×39×20cm(합 114cm), 공차 3.1kg. 일반 Cabin(23cm)과 달리 55×40×20 국내·일본 항공사 규격을 충족.',
    officialSpecUrl: 'https://www.rimowa.com/ww/en/luggage/colour/black/cabin-s/83252631.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: [],
    genrankPrimarySlug: '리모와-essential-cabin-s',
    aliases: ['essential cabin s', '에센셜 캐빈 s', '캐빈 s'],
    excludePatterns: ['cabin plus'],
  },
  {
    key: 'samsonite-c-lite-55-20',
    nameKo: '쌤소나이트 C-Lite 55/20 EXP',
    nameEn: 'Samsonite C-Lite Spinner 55/20 EXP (134679)',
    brandKo: '쌤소나이트',
    hCm: 55.0,
    wCm: 40.0,
    dCm: 20.0,
    expandedDCm: 23.0,
    weightKg: 2.1,
    capacityL: 36,
    isUsOversizeSpec: false,
    specNote:
      '공식 134679 EXP 55×40×20cm(합 115cm), 공차 2.1kg, 확장 23cm. 에어아시아(가로 36cm) 제외 주요 8개 항공사 통과. 확장 시 합 118cm로 초과.',
    officialSpecUrl: 'https://www.samsonite.co.kr/samsonite/c-lite/spinner-55/20-exp/ss-134679-1041.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['02dd3ed6-6532-4f68-ad7e-9cddf741f7b0'],
    genrankPrimarySlug: '쌤소나이트-c-lite-55-20',
    aliases: ['c-lite 55/20', 'c-lite 55', '씨라이트 55'],
    excludePatterns: ['pp', '69', '75', '81', 'cabin s'],
    ambiguousSeriesPatterns: ['c-lite pp', 'c-lite'],
  },
  {
    key: 'samsonite-proxis-55-20',
    nameKo: '쌤소나이트 Proxis 55/20 EXP',
    nameEn: 'Samsonite Proxis Spinner 55/20 EXP (126035)',
    brandKo: '쌤소나이트',
    hCm: 55.0,
    wCm: 40.0,
    dCm: 20.0,
    expandedDCm: 23.0,
    weightKg: 2.3,
    capacityL: 38,
    isUsOversizeSpec: false,
    specNote:
      '공식 126035 EXP 55×40×20cm(합 115cm), 공차 2.3kg, 확장 23cm. 에어아시아(가로 36cm) 제외 8개 항공사 통과.',
    officialSpecUrl:
      'https://www.samsonite.co.kr/samsonite/proxis%E2%84%A2/%EC%BA%90%EB%A6%AC%EC%96%B4-55/20-exp/ss-126035-1041.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: ['2579e0a7-3917-4e06-894b-86a0b350b87d'],
    genrankPrimarySlug: '쌤소나이트-proxis-55-20',
    aliases: ['proxis 55/20', 'proxis 55', '프록시스 55/20'],
    excludePatterns: ['69', '75', '81'],
    ambiguousSeriesPatterns: ['프록시스', 'proxis'],
  },
  {
    key: 'samsonite-minter-55',
    nameKo: '쌤소나이트 민터 55/20',
    nameEn: 'Samsonite Minter Spinner 55/20 (134532)',
    brandKo: '쌤소나이트',
    hCm: 55.0,
    wCm: 38.0,
    dCm: 22.0,
    expandedDCm: null,
    weightKg: 3.3,
    capacityL: 33,
    isUsOversizeSpec: false,
    specNote:
      '공식 134532 돌출부 포함 55×38×22cm(합 115cm), 공차 3.3kg. 확장 기능 미기재(Minter+와 별도).',
    officialSpecUrl: 'https://www.samsonite.com.hk/en/minter/spinner-55-20/ss-134532-1041.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: [],
    genrankPrimarySlug: '쌤소나이트-민터',
    aliases: ['쌤소나이트 민터', 'samsonite minter', '민터 기내용', '민터 55'],
    excludePatterns: ['minter+', 'minter plus', '69', '75', '24', '28'],
  },
  {
    key: 'samsonite-robez-55',
    nameKo: '쌤소나이트 로베즈 55/20 EXP',
    nameEn: 'Samsonite Robez Spinner 55/20 EXP (129464)',
    brandKo: '쌤소나이트',
    hCm: 55.0,
    wCm: 36.0,
    dCm: 24.0,
    expandedDCm: 28.0,
    weightKg: 2.9,
    capacityL: 37,
    isUsOversizeSpec: false,
    specNote:
      '공식 129464 기본 55×36×24cm(합 115cm), 공차 2.9kg, 확장 최대 28cm. 대한항공·피치 합 115cm 충족(확장 시 초과).',
    officialSpecUrl: 'https://www.samsonite.co.kr/samsonite/robez/spinner-55/20-exp/ss-129464-4386.html',
    specCheckedAt: SPEC_CHECKED_AT,
    genrankEntityIds: [],
    genrankPrimarySlug: '쌤소나이트-로베즈',
    aliases: ['쌤소나이트 로베즈', 'samsonite robez', '로베즈 기내용', '로베즈 55'],
    excludePatterns: ['68', '75', '24', '28'],
  },
];

export const UNVERIFIED_SPEC_PATTERNS: Array<{ pattern: string; reason: string }> = [
  { pattern: '리드볼트 몬딱', reason: '제조사 공식 도메인 확인 불가(판매처 수치만 존재, 돌출부 미확정)' },
  { pattern: '리드볼트 오딧 플랩', reason: '제조사 공차·바퀴 포함 외경 미확정' },
  { pattern: '오딧 플랩', reason: '제조사 공차·바퀴 포함 외경 미확정' },
  { pattern: 'hundo', reason: '공식 V2 가로(36/40cm) 및 확장 깊이 표기 혼재로 확인 보류' },
  { pattern: 'omni 2', reason: '제조사 공식 링크 404 및 확장 사양 미확인' },
  { pattern: '로우로우', reason: '세대·프론트 오픈형 여부 및 바퀴 포함 외경 미확정' },
  { pattern: 'r trunk', reason: '세대·프론트 오픈형 여부 및 바퀴 포함 외경 미확정' },
];

export const LUGGAGE_MAP: Record<string, LuggageSpec> = Object.fromEntries(
  LUGGAGE_CATALOG.map((item) => [item.key, item]),
);

export function getLuggageByKey(key: string | undefined): LuggageSpec | null {
  if (!key) return null;
  if (key === 'travelpro-platinum-elite') return LUGGAGE_MAP['travelpro-platinum-elite-21'] ?? null;
  if (key === 'briggs-riley-baseline') return LUGGAGE_MAP['briggs-riley-baseline-essential'] ?? null;
  if (key === 'travelpro-maxlite-5') return LUGGAGE_MAP['travelpro-maxlite-5-21'] ?? null;
  return LUGGAGE_MAP[key] ?? null;
}

export interface PackingPreset {
  id: string;
  label: string;
  kg: number;
}

export const PERSONAL_ITEM_PRESETS: PackingPreset[] = [
  { id: 'none', label: '보조가방 없음', kg: 0 },
  { id: 'cross', label: '크로스백', kg: 0.8 },
  { id: 'laptop', label: '노트북 백팩', kg: 2.0 },
  { id: 'camera-laptop', label: '카메라+노트북', kg: 2.8 },
];

export const PACKING_ITEM_PRESETS: PackingPreset[] = [
  { id: 'clothes-1n', label: '1박 옷', kg: 1.1 },
  { id: 'clothes-2n', label: '2박 옷', kg: 1.9 },
  { id: 'shoes', label: '여벌 운동화', kg: 0.7 },
  { id: 'toiletries', label: '세면·화장품', kg: 0.6 },
  { id: 'power', label: '보조배터리·충전기', kg: 0.5 },
  { id: 'souvenir', label: '귀국길 면세·선물', kg: 1.0 },
];

export const DEFAULT_MODEL_KEY = 'samsonite-c-lite-55-20';
export const DEFAULT_AIRLINE_CODE = 'korean-air';
export const RECOMMENDED_PASSING_KEY = 'samsonite-c-lite-55-20';
