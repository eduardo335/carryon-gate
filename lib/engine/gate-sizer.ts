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

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function evaluateGateTest(
  input: GateTestInput,
  airline: AirlineRule,
  options: { expanded?: boolean; personalItemKg?: number; packedKg?: number } = {},
): GateTestResult {
  const isExpanded = Boolean(options.expanded && input.expandedDCm && input.expandedDCm > input.dCm);
  const effectiveH = round1(input.hCm);
  const effectiveW = round1(input.wCm);
  const effectiveD = round1(isExpanded && input.expandedDCm ? input.expandedDCm : input.dCm);
  const sumCm = round1(effectiveH + effectiveW + effectiveD);

  // Check overflow against airline frame axes (height/width/depth)
  const overflowH = Math.max(0, round1(effectiveH - airline.maxH));
  const overflowW = Math.max(0, round1(effectiveW - airline.maxW));
  const overflowD = Math.max(0, round1(effectiveD - airline.maxD));
  const overflowSum = Math.max(0, round1(sumCm - airline.maxSumCm));

  const anySideOverflow = overflowH > 0 || overflowW > 0 || overflowD > 0;
  let sizeVerdict: GateSizeVerdict = 'PASS';
  let sizeReason = `세 변(${effectiveH}×${effectiveW}×${effectiveD}cm, 합 ${sumCm}cm) 모두 ${airline.nameKo} 기준 이내`;

  if (airline.ruleMode === 'sum_only') {
    if (overflowSum > 0) {
      sizeVerdict = 'FAIL_OVERSIZE';
      sizeReason = `세 변 합 ${sumCm}cm로 ${airline.nameKo} 상한(${airline.maxSumCm}cm)보다 +${overflowSum.toFixed(1)}cm 초과`;
    } else if (anySideOverflow) {
      sizeVerdict = 'WARN_SIDE_ONLY';
      sizeReason = `합 ${sumCm}cm는 통과하지만 권장 치수(${airline.maxH}×${airline.maxW}×${airline.maxD}cm)보다 한 변이 초과 — 선반 수납 주의`;
    }
  } else if (airline.ruleMode === 'each_side_only') {
    if (anySideOverflow) {
      sizeVerdict = 'FAIL_OVERSIZE';
      const parts: string[] = [];
      if (overflowH > 0) parts.push(`높이 +${overflowH.toFixed(1)}cm`);
      if (overflowW > 0) parts.push(`가로 +${overflowW.toFixed(1)}cm`);
      if (overflowD > 0) parts.push(`두께 +${overflowD.toFixed(1)}cm`);
      sizeReason = `${parts.join(' · ')} 초과로 ${airline.nameKo} 철제틀(${airline.maxH}×${airline.maxW}×${airline.maxD}cm) 통과 불가`;
    }
  } else {
    // each_side_and_sum
    if (overflowSum > 0 || overflowH > 2.5 || overflowW > 2.5) {
      sizeVerdict = 'FAIL_OVERSIZE';
      const parts: string[] = [];
      if (overflowH > 0) parts.push(`높이 +${overflowH.toFixed(1)}cm`);
      if (overflowW > 0) parts.push(`가로 +${overflowW.toFixed(1)}cm`);
      if (overflowD > 0) parts.push(`두께 +${overflowD.toFixed(1)}cm`);
      if (overflowSum > 0) parts.push(`합 +${overflowSum.toFixed(1)}cm`);
      sizeReason = `${parts.join(' · ')} 초과로 ${airline.nameKo} 철제틀(${airline.maxH}×${airline.maxW}×${airline.maxD}cm) 통과 불가`;
    } else if (anySideOverflow) {
      sizeVerdict = 'WARN_SIDE_ONLY';
      const parts: string[] = [];
      if (overflowH > 0) parts.push(`높이 +${overflowH.toFixed(1)}cm`);
      if (overflowW > 0) parts.push(`가로 +${overflowW.toFixed(1)}cm`);
      if (overflowD > 0) parts.push(`두께 +${overflowD.toFixed(1)}cm`);
      sizeReason = `세 변 합(${sumCm}cm)은 이내지만 ${parts.join(' · ')} 초과 — 탑승구 철제틀 걸림 위험`;
    }
  }

  const personalItemInputKg = Math.max(0, round1(options.personalItemKg ?? 0));
  const personalItemCountedKg = airline.combinedWithPersonalItem ? personalItemInputKg : 0;
  const packedKg = Math.max(0, round1(options.packedKg ?? 0));
  const emptyWeightKg = round1(input.weightKg);
  const baseWeightKg = round1(emptyWeightKg + personalItemCountedKg);
  const totalWeightKg = round1(baseWeightKg + packedKg);
  const remainingClothesKg = round1(airline.maxWeightKg - baseWeightKg);
  const remainingAfterPackedKg = round1(airline.maxWeightKg - totalWeightKg);

  let weightVerdict: WeightVerdict = 'PASS';
  let weightReason = `${totalWeightKg.toFixed(1)}kg / 허용 ${airline.maxWeightKg}kg (여유 ${remainingAfterPackedKg.toFixed(1)}kg)`;

  if (totalWeightKg > airline.maxWeightKg) {
    weightVerdict = 'OVERWEIGHT';
    weightReason = `총 ${totalWeightKg.toFixed(1)}kg으로 ${airline.nameKo} ${airline.maxWeightKg}kg 제한 +${round1(totalWeightKg - airline.maxWeightKg).toFixed(1)}kg 초과`;
  } else if (remainingAfterPackedKg <= 0.8) {
    weightVerdict = 'TIGHT';
    weightReason = `총 ${totalWeightKg.toFixed(1)}kg으로 통과 가능하지만 여유 ${remainingAfterPackedKg.toFixed(1)}kg — 기념품·면세품 추가 주의`;
  }

  return {
    airlineCode: airline.code,
    airlineNameKo: airline.nameKo,
    effectiveH,
    effectiveW,
    effectiveD,
    sumCm,
    overflowH,
    overflowW,
    overflowD,
    overflowSum,
    sizeVerdict,
    sizeReason,
    emptyWeightKg,
    personalItemInputKg,
    personalItemCountedKg,
    packedKg,
    baseWeightKg,
    totalWeightKg,
    maxWeightKg: airline.maxWeightKg,
    remainingClothesKg,
    remainingAfterPackedKg,
    weightVerdict,
    weightReason,
    overallPass: sizeVerdict === 'PASS' && weightVerdict !== 'OVERWEIGHT',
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
  warnCount: number;
  failCount: number;
  total: number;
  results: Array<{ airline: AirlineRule; test: GateTestResult }>;
} {
  const results = AIRLINES.map((airline) => ({
    airline,
    test: evaluateLuggage(spec, airline, options),
  }));
  const passCount = results.filter((r) => r.test.sizeVerdict === 'PASS' && r.test.weightVerdict !== 'OVERWEIGHT').length;
  const warnCount = results.filter((r) => r.test.sizeVerdict === 'WARN_SIDE_ONLY').length;
  const failCount = results.filter((r) => r.test.sizeVerdict === 'FAIL_OVERSIZE' || r.test.weightVerdict === 'OVERWEIGHT').length;
  return { passCount, warnCount, failCount, total: results.length, results };
}

function sizeScore(verdict: GateSizeVerdict): number {
  if (verdict === 'PASS') return 3;
  if (verdict === 'WARN_SIDE_ONLY') return 2;
  return 1;
}

export function buildRankInversionTable(
  bundle: EditionBundle | null,
  airline: AirlineRule,
  personalItemKg: number,
): RankInversionRow[] {
  const mentionMap = new Map<string, { mentions: number; rank: number }>();
  if (bundle) {
    for (const item of bundle.discovery.modelMentions) {
      mentionMap.set(item.modelKey, { mentions: item.mentions8w, rank: item.mentionRank });
    }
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

  // Sort by real airline fit first, then remaining clothes weight descending
  const sortedByFit = [...baseRows].sort((a, b) => {
    const diff = sizeScore(b.test.sizeVerdict) - sizeScore(a.test.sizeVerdict);
    if (diff !== 0) return diff;
    return b.test.remainingClothesKg - a.test.remainingClothesKg;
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
): LuggageSpec {
  const candidates = LUGGAGE_CATALOG.filter((item) => item.key !== excludeKey);
  const scored = candidates
    .map((spec) => ({
      spec,
      test: evaluateLuggage(spec, airline, { personalItemKg, packedKg: 0 }),
    }))
    .sort((a, b) => {
      const diff = sizeScore(b.test.sizeVerdict) - sizeScore(a.test.sizeVerdict);
      if (diff !== 0) return diff;
      return b.test.remainingClothesKg - a.test.remainingClothesKg;
    });
  return scored[0]?.spec ?? LUGGAGE_CATALOG[0];
}
