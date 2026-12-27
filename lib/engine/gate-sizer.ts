import { AIRLINES } from '@/lib/catalog/airlines';
import { LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import type {
  AirlineRule,
  EditionBundle,
  GateSizeVerdict,
  GateTestInput,
  GateTestResult,
  LuggageSpec,
  RankInversionRow,
  WeightVerdict,
} from '@/lib/types';

function toMm(cm: number): number {
  return Math.round(cm * 10);
}

function toCm(mm: number): number {
  return mm / 10;
}

function toGrams(kg: number): number {
  return Math.round(kg * 1000);
}

function toKgDisplay(grams: number): number {
  return Math.round(grams / 10) / 100;
}

function formatCm(mm: number): string {
  return (mm / 10).toFixed(1);
}

function formatGramsAsKg(grams: number): string {
  const abs = Math.abs(grams);
  const s = abs % 100 === 0 ? (abs / 1000).toFixed(1) : (abs / 1000).toFixed(2);
  return grams < 0 ? `-${s}` : s;
}

export function evaluateGateTest(
  input: GateTestInput,
  airline: AirlineRule,
  options: { expanded?: boolean; personalItemKg?: number; packedKg?: number } = {},
): GateTestResult {
  const isExpanded = Boolean(options.expanded && input.expandedDCm && input.expandedDCm > input.dCm);
  const hMm = toMm(input.hCm);
  const wMm = toMm(input.wCm);
  const dMm = toMm(isExpanded && input.expandedDCm ? input.expandedDCm : input.dCm);
  const sumMm = hMm + wMm + dMm;

  const maxHMm = toMm(airline.maxH);
  const maxWMm = toMm(airline.maxW);
  const maxDMm = toMm(airline.maxD);
  const maxSumMm = toMm(airline.maxSumCm);

  const overflowHMm = Math.max(0, hMm - maxHMm);
  const overflowWMm = Math.max(0, wMm - maxWMm);
  const overflowDMm = Math.max(0, dMm - maxDMm);
  const overflowSumMm = Math.max(0, sumMm - maxSumMm);

  const eachSideOk = overflowHMm === 0 && overflowWMm === 0 && overflowDMm === 0;
  const sumOk = overflowSumMm === 0;

  const sideOverflowParts: string[] = [];
  if (overflowHMm > 0) sideOverflowParts.push(`높이 +${formatCm(overflowHMm)}cm`);
  if (overflowWMm > 0) sideOverflowParts.push(`가로 +${formatCm(overflowWMm)}cm`);
  if (overflowDMm > 0) sideOverflowParts.push(`두께 +${formatCm(overflowDMm)}cm`);

  let sizeVerdict: GateSizeVerdict = 'PASS';
  let fitAdvisory: string | null = null;
  let sizeReason = `세 변(${toCm(hMm)}×${toCm(wMm)}×${toCm(dMm)}cm, 합 ${formatCm(sumMm)}cm) 모두 ${airline.nameKo} 공시 기준 이내`;

  if (airline.ruleMode === 'each_side_or_sum') {
    // Official Korean Air rule: sum <= 115cm OR each side <= 55x40x20cm
    if (eachSideOk) {
      sizeVerdict = 'PASS';
    } else if (sumOk) {
      sizeVerdict = 'PASS_WITH_ADVISORY';
      fitAdvisory = `공시 기준(합 ${airline.maxSumCm}cm 이내) 충족 · 단, 일반 규격 대비 ${sideOverflowParts.join(' · ')} 돌출로 기종별 선반 수납 주의`;
      sizeReason = fitAdvisory;
    } else {
      sizeVerdict = 'FAIL_OVERSIZE';
      const parts = [...sideOverflowParts];
      if (overflowSumMm > 0) parts.push(`합 +${formatCm(overflowSumMm)}cm`);
      sizeReason = `${parts.join(' · ')} 초과로 ${airline.nameKo} 공시 규격(합 ${airline.maxSumCm}cm 또는 ${airline.maxH}×${airline.maxW}×${airline.maxD}cm) 미충족`;
    }
  } else if (airline.ruleMode === 'sum_only') {
    // Official Peach rule: sum <= 115cm only (no artificial per-side penalty)
    if (sumOk) {
      sizeVerdict = 'PASS';
      sizeReason = `세 변 합 ${formatCm(sumMm)}cm로 ${airline.nameKo} 공시 상한(${airline.maxSumCm}cm) 충족`;
    } else {
      sizeVerdict = 'FAIL_OVERSIZE';
      sizeReason = `세 변 합 ${formatCm(sumMm)}cm로 ${airline.nameKo} 공시 상한(${airline.maxSumCm}cm)보다 +${formatCm(overflowSumMm)}cm 초과`;
    }
  } else if (airline.ruleMode === 'each_side_only') {
    // Official AirAsia rule: 56x36x23cm per side
    if (eachSideOk) {
      sizeVerdict = 'PASS';
      sizeReason = `각 변(${toCm(hMm)}×${toCm(wMm)}×${toCm(dMm)}cm) 모두 ${airline.nameKo} 공시 기준(${airline.maxH}×${airline.maxW}×${airline.maxD}cm) 이내`;
    } else {
      sizeVerdict = 'FAIL_OVERSIZE';
      sizeReason = `${sideOverflowParts.join(' · ')} 초과로 ${airline.nameKo} 공시 규격(${airline.maxH}×${airline.maxW}×${airline.maxD}cm) 미충족`;
    }
  } else {
    // each_side_and_sum
    if (eachSideOk && sumOk) {
      sizeVerdict = 'PASS';
    } else {
      sizeVerdict = 'FAIL_OVERSIZE';
      const parts = [...sideOverflowParts];
      if (overflowSumMm > 0) parts.push(`합 +${formatCm(overflowSumMm)}cm`);
      sizeReason = `${parts.join(' · ')} 초과로 ${airline.nameKo} 공시 규격(${airline.maxH}×${airline.maxW}×${airline.maxD}cm · 합 ${airline.maxSumCm}cm) 미충족`;
    }
  }

  // Exact integer gram accounting — NEVER round before comparing!
  const emptyWeightGrams = toGrams(input.weightKg);
  const personalItemInputGrams = Math.max(0, toGrams(options.personalItemKg ?? 0));
  const personalItemCountedGrams = airline.combinedWithPersonalItem ? personalItemInputGrams : 0;
  const packedGrams = Math.max(0, toGrams(options.packedKg ?? 0));
  const maxWeightGrams = toGrams(airline.maxWeightKg);

  const baseWeightGrams = emptyWeightGrams + personalItemCountedGrams;
  const totalWeightGrams = baseWeightGrams + packedGrams;
  const remainingClothesGrams = maxWeightGrams - baseWeightGrams;
  const remainingAfterPackedGrams = maxWeightGrams - totalWeightGrams;

  let weightVerdict: WeightVerdict = 'PASS';
  let weightReason = `총 ${formatGramsAsKg(totalWeightGrams)}kg / 허용 ${airline.maxWeightKg}kg (여유 ${formatGramsAsKg(remainingAfterPackedGrams)}kg)`;

  if (totalWeightGrams > maxWeightGrams) {
    weightVerdict = 'OVERWEIGHT';
    weightReason = `총 ${formatGramsAsKg(totalWeightGrams)}kg으로 ${airline.nameKo} ${airline.maxWeightKg}kg 제한 +${formatGramsAsKg(totalWeightGrams - maxWeightGrams)}kg 초과`;
  } else if (remainingAfterPackedGrams <= 800) {
    weightVerdict = 'TIGHT';
    weightReason = `총 ${formatGramsAsKg(totalWeightGrams)}kg으로 통과 가능하나 여유 ${formatGramsAsKg(remainingAfterPackedGrams)}kg — 기념품·면세품 추가 주의`;
  }

  const sizePassesOfficially = sizeVerdict === 'PASS' || sizeVerdict === 'PASS_WITH_ADVISORY';

  return {
    airlineCode: airline.code,
    airlineNameKo: airline.nameKo,
    effectiveH: toCm(hMm),
    effectiveW: toCm(wMm),
    effectiveD: toCm(dMm),
    sumCm: toCm(sumMm),
    overflowH: airline.ruleMode === 'sum_only' ? 0 : toCm(overflowHMm),
    overflowW: airline.ruleMode === 'sum_only' ? 0 : toCm(overflowWMm),
    overflowD: airline.ruleMode === 'sum_only' ? 0 : toCm(overflowDMm),
    overflowSum: toCm(overflowSumMm),
    sizeVerdict,
    sizeReason,
    fitAdvisory,
    emptyWeightKg: toKgDisplay(emptyWeightGrams),
    personalItemInputKg: toKgDisplay(personalItemInputGrams),
    personalItemCountedKg: toKgDisplay(personalItemCountedGrams),
    packedKg: toKgDisplay(packedGrams),
    baseWeightKg: toKgDisplay(baseWeightGrams),
    totalWeightKg: toKgDisplay(totalWeightGrams),
    maxWeightKg: airline.maxWeightKg,
    remainingClothesKg: toKgDisplay(remainingClothesGrams),
    remainingAfterPackedKg: toKgDisplay(remainingAfterPackedGrams),
    totalWeightGrams,
    maxWeightGrams,
    remainingClothesGrams,
    remainingAfterPackedGrams,
    weightVerdict,
    weightReason,
    overallPass: sizePassesOfficially && weightVerdict !== 'OVERWEIGHT',
    isExpanded,
  };
}

export function evaluateLuggage(
  spec: LuggageSpec,
  airline: AirlineRule,
  options: { expanded?: boolean; personalItemKg?: number; packedKg?: number } = {},
): GateTestResult {
  return evaluateGateTest(
    {
      hCm: spec.hCm,
      wCm: spec.wCm,
      dCm: spec.dCm,
      expandedDCm: spec.expandedDCm,
      weightKg: spec.weightKg,
      label: spec.nameKo,
    },
    airline,
    options,
  );
}

export function evaluateAllAirlinesForModel(
  spec: LuggageSpec,
  options: { expanded?: boolean; personalItemKg?: number; packedKg?: number } = {},
): {
  passCount: number;
  advisoryCount: number;
  failCount: number;
  total: number;
  results: Array<{ airline: AirlineRule; test: GateTestResult }>;
} {
  const results = AIRLINES.map((airline) => ({
    airline,
    test: evaluateLuggage(spec, airline, options),
  }));
  const passCount = results.filter(
    (r) => (r.test.sizeVerdict === 'PASS' || r.test.sizeVerdict === 'PASS_WITH_ADVISORY') && r.test.weightVerdict !== 'OVERWEIGHT',
  ).length;
  const advisoryCount = results.filter((r) => r.test.sizeVerdict === 'PASS_WITH_ADVISORY').length;
  const failCount = results.filter(
    (r) => r.test.sizeVerdict === 'FAIL_OVERSIZE' || r.test.weightVerdict === 'OVERWEIGHT',
  ).length;
  return { passCount, advisoryCount, failCount, total: results.length, results };
}

function sizeScore(verdict: GateSizeVerdict): number {
  if (verdict === 'PASS') return 3;
  if (verdict === 'PASS_WITH_ADVISORY') return 2;
  return 1;
}

export function buildRankInversionTable(
  discovery: EditionBundle['discovery'] | null,
  airline: AirlineRule,
  personalItemKg: number,
): RankInversionRow[] {
  if (!discovery) return [];
  const mentionMap = new Map<string, { mentions: number; rank: number }>();
  for (const item of discovery.modelMentions) {
    mentionMap.set(item.modelKey, { mentions: item.mentions8w, rank: item.mentionRank });
  }

  const baseRows = LUGGAGE_CATALOG.map((spec, idx) => {
    const info = mentionMap.get(spec.key);
    const test = evaluateLuggage(spec, airline, { personalItemKg, packedKg: 0 });
    return {
      spec,
      mentions8w: info?.mentions ?? 0,
      mentionRank: info?.rank ?? idx + 1,
      test,
    };
  });

  const sortedByFit = [...baseRows].sort((a, b) => {
    const diff = sizeScore(b.test.sizeVerdict) - sizeScore(a.test.sizeVerdict);
    if (diff !== 0) return diff;
    return b.test.remainingClothesGrams - a.test.remainingClothesGrams;
  });

  const fitRankMap = new Map<string, number>();
  sortedByFit.forEach((row, index) => fitRankMap.set(row.spec.key, index + 1));

  return sortedByFit.map((row) => {
    const fitRank = fitRankMap.get(row.spec.key) ?? 1;
    return {
      ...row,
      fitRank,
      rankDelta: row.mentionRank - fitRank,
    };
  });
}

export function findBestPassingAlternative(
  airline: AirlineRule,
  personalItemKg: number,
  excludeKey?: string,
  packedKg = 0,
): LuggageSpec | null {
  const candidates = LUGGAGE_CATALOG.filter((item) => item.key !== excludeKey);
  const passing = candidates
    .map((spec) => ({
      spec,
      test: evaluateLuggage(spec, airline, { personalItemKg, packedKg }),
    }))
    .filter(({ test }) => test.overallPass)
    .sort((a, b) => {
      const diff = sizeScore(b.test.sizeVerdict) - sizeScore(a.test.sizeVerdict);
      if (diff !== 0) return diff;
      return b.test.remainingAfterPackedGrams - a.test.remainingAfterPackedGrams;
    });
  return passing[0]?.spec ?? null;
}
