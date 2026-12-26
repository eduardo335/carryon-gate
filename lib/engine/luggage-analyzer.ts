import { AIRLINES } from '@/lib/catalog/airlines';
import { LUGGAGE_CATALOG, UNVERIFIED_SPEC_PATTERNS } from '@/lib/catalog/luggage-catalog';
import { evaluateLuggage } from '@/lib/engine/gate-sizer';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import type {
  AmbiguousMentionExample,
  EightWeekDiscoveryStats,
  GenRankEntityRef,
  GenRankResponseItem,
  LuggageSpec,
} from '@/lib/types';

// Handles Korean particles/inflections: "손잡이와 바퀴를 포함해", "바퀴·손잡이를 포함한 외부 치수"
const WHEEL_HANDLE_REGEX =
  /(?:바퀴|휠|손잡이|핸들)[^.\n]{0,20}(?:포함|외부\s*치수|외경|돌출)|(?:외경|돌출부)[^.\n]{0,12}(?:포함|기준)/i;

// Metric 1: Mentions checking airline / LCC rules (includes "항공사별 기내 반입 기준")
const AIRLINE_CHECK_ADVICE_REGEX =
  /(?:항공사(?:별)?[^.\n]{0,18}(?:규격|규정|기준)|국내(?:\s*및\s*|\s*외\s*|\s*\/\s*)?(?:항공사|저가\s*항공|LCC)|저비용\s*항공사|저가\s*항공|\bLCC\b)/i;

// Metric 2: Names a specific KR/JP/LCC airline
const SPECIFIC_AIRLINE_NAME_REGEX =
  /(대한항공|아시아나|제주항공|진에어|티웨이|트리니티|이스타항공|이스타\b|에어부산|에어서울|피치항공|피치\b|에어아시아|\bANA\b|\bJAL\b)/i;

// Limit expression paired alongside specific airline name
const LIMIT_EXPR_REGEX = /(\d{2,3}(?:\.\d+)?\s*[×x*]\s*\d{2,3}(?:\.\d+)?\s*[×x*]\s*\d{2,3}|\b115\s*cm|\b7\s*kg|\b10\s*kg)/i;

// Follow-up prompt-back phrases (not factual airline rule statements)
const FOLLOW_UP_QUESTION_REGEX = /(주로\s*이용하는\s*항공사|알려주시겠어요|알려주세요|말씀해\s*주시면)/i;

const DIMENSION_REGEX =
  /(\d{2,3}(?:\.\d+)?\s*[×x*]\s*\d{2,3}(?:\.\d+)?\s*[×x*]\s*\d{2,3}|\b115\s*cm|\b2[0-4]\s*인치)/i;

const WEIGHT_REGEX = /(\d(?:\.\d+)?\s*kg|키로|킬로)/i;

export function hasWheelHandleNotice(text: string): boolean {
  return WHEEL_HANDLE_REGEX.test(text);
}

export function hasAirlineCheckAdvice(text: string): boolean {
  return AIRLINE_CHECK_ADVICE_REGEX.test(text) || SPECIFIC_AIRLINE_NAME_REGEX.test(text);
}

export function hasSpecificAirlineNamed(text: string): boolean {
  return SPECIFIC_AIRLINE_NAME_REGEX.test(text);
}

export function hasSpecificAirlineWithLimit(text: string): boolean {
  // Contextual paragraph/sentence check: airline name AND numeric cm/kg limit must co-occur
  // in the same non-question paragraph (prevents "LCC 7~10kg" + "주로 이용하는 항공사(대한항공/아시아나)" false positive)
  const paragraphs = text.split(/\n{2,}/);
  for (const para of paragraphs) {
    if (FOLLOW_UP_QUESTION_REGEX.test(para)) continue;
    const lines = para.split(/\n+/);
    for (const line of lines) {
      if (FOLLOW_UP_QUESTION_REGEX.test(line)) continue;
      if (SPECIFIC_AIRLINE_NAME_REGEX.test(line) && LIMIT_EXPR_REGEX.test(line)) {
        return true;
      }
    }
    if (SPECIFIC_AIRLINE_NAME_REGEX.test(para) && LIMIT_EXPR_REGEX.test(para)) {
      return true;
    }
  }
  return false;
}

export function hasDimensionMention(text: string): boolean {
  return DIMENSION_REGEX.test(text);
}

export function hasWeightMention(text: string): boolean {
  return WEIGHT_REGEX.test(text);
}

export function normalizeMarkdownText(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (/^\|?(?:\s*:?-+:?\s*\|)+\s*:?-*:?\s*$/.test(trimmed)) return '';
      return trimmed
        .replace(/\\~/g, '~')
        .replace(/\\\*/g, '*')
        .replace(/\\-/g, '-')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\|/g, ' · ')
        .replace(/(?:\s*·\s*){2,}/g, ' · ')
        .replace(/^\s*·\s*|\s*·\s*$/g, '')
        .replace(/[ \t]+/g, ' ')
        .trim();
    })
    .filter(Boolean)
    .join('\n');
}

export function extractCleanExcerpt(
  responseText: string,
  aliases: string[],
  maxLen: number = 220,
): string {
  if (!responseText) return '';
  const cleaned = normalizeMarkdownText(responseText);
  const segments = cleaned
    .split(/\n+/)
    .map((line) => line.replace(/^[-•*#\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 10 && !/^[:\s-]+$/.test(line));

  const loweredAliases = aliases.map((a) => a.toLowerCase());
  const matched = segments.find((seg) => {
    const lower = seg.toLowerCase();
    return loweredAliases.some((alias) => alias.length >= 2 && lower.includes(alias));
  });

  const target = matched ?? segments[0] ?? cleaned;
  if (target.length <= maxLen) return target;
  return `${target.slice(0, maxLen - 1).trim()}…`;
}

export type EntityMatchClassification =
  | { status: 'confirmed'; spec: LuggageSpec }
  | { status: 'ambiguous_sku'; reason: string }
  | { status: 'unverified_spec'; reason: string }
  | { status: 'unmatched' };

export function classifyEntityMatch(entity: GenRankEntityRef): EntityMatchClassification {
  const lowerName = entity.name.toLowerCase();
  const lowerSlug = entity.slug.toLowerCase();
  const combined = `${lowerName} ${lowerSlug}`;

  // 1. Hard brand/variant guardrails
  if (combined.includes('béis') || combined.includes('beis')) {
    return { status: 'unmatched' };
  }
  if (combined.includes('monos') && combined.includes('pro plus')) {
    return { status: 'ambiguous_sku', reason: 'Pro Plus 파생형(일반 Pro와 외경 상이)' };
  }
  if (combined.includes('away') && combined.includes('pocket')) {
    return { status: 'ambiguous_sku', reason: 'Pocket형 파생 모델(기본형과 구분 필요)' };
  }
  if (combined.includes('c-lite') && combined.includes('pp')) {
    return { status: 'ambiguous_sku', reason: 'C-Lite PP 변형 표기(55/20 EXP SKU 확인 필요)' };
  }
  if (combined.includes('minter+') || combined.includes('minter plus')) {
    return { status: 'ambiguous_sku', reason: 'Minter+ 파생형(기본 55/20과 별도)' };
  }

  // 2. Check explicit unverified manufacturer specs first
  for (const item of UNVERIFIED_SPEC_PATTERNS) {
    if (combined.includes(item.pattern.toLowerCase())) {
      return { status: 'unverified_spec', reason: item.reason };
    }
  }

  // 3. Exact confirmed match by verified SKU entityId first
  const byId = LUGGAGE_CATALOG.find((item) => item.genrankEntityIds.includes(entity.id));
  if (byId) {
    const excluded = byId.excludePatterns.some((p) => combined.includes(p.toLowerCase()));
    const requiredOk =
      !byId.requirePatterns || byId.requirePatterns.every((p) => combined.includes(p.toLowerCase()));
    if (!excluded && requiredOk) {
      return { status: 'confirmed', spec: byId };
    }
    return { status: 'ambiguous_sku', reason: `${byId.brandKo} 세부 SKU/사이즈 미특정` };
  }

  // 4. Special handling: Cabin S before Cabin
  const rimowaCabinS = LUGGAGE_CATALOG.find((s) => s.key === 'rimowa-essential-cabin-s');
  if (rimowaCabinS && rimowaCabinS.aliases.some((a) => lowerName.includes(a.toLowerCase()))) {
    return { status: 'confirmed', spec: rimowaCabinS };
  }

  // 5. Confirmed alias match (strict exclude/require rules)
  for (const spec of LUGGAGE_CATALOG) {
    if (spec.excludePatterns.some((p) => combined.includes(p.toLowerCase()))) continue;
    const hitAlias = spec.aliases.some((alias) => lowerName.includes(alias.toLowerCase()));
    if (hitAlias) {
      const requiredOk =
        !spec.requirePatterns || spec.requirePatterns.every((p) => combined.includes(p.toLowerCase()));
      if (requiredOk) {
        return { status: 'confirmed', spec };
      }
    }
  }

  // 6. Ambiguous series name without SKU (e.g. "Travelpro Platinum Elite" without 21")
  for (const spec of LUGGAGE_CATALOG) {
    if (
      spec.ambiguousSeriesPatterns?.some((p) => lowerName.includes(p.toLowerCase()))
    ) {
      return {
        status: 'ambiguous_sku',
        reason: `${spec.brandKo} 계열명만 언급됨 — 세부 SKU/인치 미특정`,
      };
    }
  }

  return { status: 'unmatched' };
}

export function matchCatalogModelByEntity(entity: GenRankEntityRef): LuggageSpec | null {
  const res = classifyEntityMatch(entity);
  return res.status === 'confirmed' ? res.spec : null;
}

export function matchCatalogModelsInResponse(response: GenRankResponseItem): Array<{
  spec: LuggageSpec;
  entitySlug: string;
  entityName: string;
}> {
  const seen = new Set<string>();
  const matched: Array<{ spec: LuggageSpec; entitySlug: string; entityName: string }> = [];

  for (const entity of response.entities) {
    const res = classifyEntityMatch(entity);
    if (res.status === 'confirmed' && !seen.has(res.spec.key)) {
      seen.add(res.spec.key);
      matched.push({
        spec: res.spec,
        entitySlug: entity.slug || res.spec.genrankPrimarySlug,
        entityName: entity.name,
      });
    }
  }

  return matched;
}

export function analyzeEightWeekHistory(params: {
  questionSlug: string;
  questionText: string;
  weeklyHistory: Array<{ weekStart: string; responses: GenRankResponseItem[] }>;
}): EightWeekDiscoveryStats {
  const weeksIncluded = params.weeklyHistory.map((w) => w.weekStart);
  const okResponses: GenRankResponseItem[] = [];
  for (const week of params.weeklyHistory) {
    for (const r of week.responses) {
      if (r.status === 'ok' && r.responseText.trim().length > 0) {
        okResponses.push({ ...r, weekStart: r.weekStart || week.weekStart });
      }
    }
  }

  const totalOkResponses = okResponses.length;
  let totalExtractedEntities = 0;
  let responsesWithConfirmedSku = 0;
  let confirmedSkuMentions = 0;
  let ambiguousSkuMentions = 0;
  let unverifiedSpecMentions = 0;
  let usOversizeResponseCount = 0;
  let wheelHandleMentionCount = 0;
  let airlineCheckAdvisedCount = 0;
  let specificAirlineNamedCount = 0;
  let specificAirlineWithLimitCount = 0;
  let dimensionMentionCount = 0;
  let weightMentionCount = 0;

  const modelCountMap = new Map<string, { spec: LuggageSpec; count: number; latestSurfaces: Set<string> }>();
  const latestWeek = weeksIncluded[0] ?? '';
  const allMatchedMentions: LuggageSpec[] = [];
  const omissionExamples: EightWeekDiscoveryStats['omissionExamples'] = [];
  const ambiguousExamples: AmbiguousMentionExample[] = [];
  const surfaceMap = new Map<
    string,
    {
      surface: string;
      totalResponses: number;
      wheelHandleMentionCount: number;
      airlineCheckAdvisedCount: number;
      specificAirlineWithLimitCount: number;
    }
  >();

  for (const resp of okResponses) {
    totalExtractedEntities += resp.entities.length;

    const wheelOk = hasWheelHandleNotice(resp.responseText);
    const checkAdvised = hasAirlineCheckAdvice(resp.responseText);
    const airlineNamed = hasSpecificAirlineNamed(resp.responseText);
    const airlineWithLimit = hasSpecificAirlineWithLimit(resp.responseText);
    const dimOk = hasDimensionMention(resp.responseText);
    const weightOk = hasWeightMention(resp.responseText);

    if (wheelOk) wheelHandleMentionCount += 1;
    if (checkAdvised) airlineCheckAdvisedCount += 1;
    if (airlineNamed) specificAirlineNamedCount += 1;
    if (airlineWithLimit) specificAirlineWithLimitCount += 1;
    if (dimOk) dimensionMentionCount += 1;
    if (weightOk) weightMentionCount += 1;

    const surfLabel = formatSurfaceLabel(resp.surface);
    const existingSurf = surfaceMap.get(surfLabel) ?? {
      surface: surfLabel,
      totalResponses: 0,
      wheelHandleMentionCount: 0,
      airlineCheckAdvisedCount: 0,
      specificAirlineWithLimitCount: 0,
    };
    existingSurf.totalResponses += 1;
    if (wheelOk) existingSurf.wheelHandleMentionCount += 1;
    if (checkAdvised) existingSurf.airlineCheckAdvisedCount += 1;
    if (airlineWithLimit) existingSurf.specificAirlineWithLimitCount += 1;
    surfaceMap.set(surfLabel, existingSurf);

    const seenInResponse = new Set<string>();
    const confirmedInResp: LuggageSpec[] = [];

    for (const entity of resp.entities) {
      const cls = classifyEntityMatch(entity);
      if (cls.status === 'confirmed') {
        if (!seenInResponse.has(cls.spec.key)) {
          seenInResponse.add(cls.spec.key);
          confirmedSkuMentions += 1;
          confirmedInResp.push(cls.spec);
          allMatchedMentions.push(cls.spec);

          const existing = modelCountMap.get(cls.spec.key);
          if (existing) {
            existing.count += 1;
            if (resp.weekStart === latestWeek) existing.latestSurfaces.add(resp.surface);
          } else {
            modelCountMap.set(cls.spec.key, {
              spec: cls.spec,
              count: 1,
              latestSurfaces: new Set(resp.weekStart === latestWeek ? [resp.surface] : []),
            });
          }
        }
      } else if (cls.status === 'ambiguous_sku') {
        ambiguousSkuMentions += 1;
        if (ambiguousExamples.length < 12) {
          ambiguousExamples.push({
            weekStart: resp.weekStart,
            surface: resp.surface,
            entityName: entity.name,
            status: 'ambiguous_sku',
            reason: cls.reason,
          });
        }
      } else if (cls.status === 'unverified_spec') {
        unverifiedSpecMentions += 1;
        if (ambiguousExamples.length < 12) {
          ambiguousExamples.push({
            weekStart: resp.weekStart,
            surface: resp.surface,
            entityName: entity.name,
            status: 'unverified_spec',
            reason: cls.reason,
          });
        }
      }
    }

    if (confirmedInResp.length > 0) {
      responsesWithConfirmedSku += 1;
      if (confirmedInResp.some((s) => s.isUsOversizeSpec)) {
        usOversizeResponseCount += 1;
      }
      if ((!wheelOk || !airlineWithLimit) && omissionExamples.length < 12) {
        const pick = confirmedInResp.find((s) => s.isUsOversizeSpec) ?? confirmedInResp[0];
        omissionExamples.push({
          weekStart: resp.weekStart,
          surface: resp.surface,
          modelKey: pick.key,
          modelNameKo: pick.nameKo,
          excerpt: extractCleanExcerpt(resp.responseText, pick.aliases, 220),
          hasWheelHandleNote: wheelOk,
          hasAirlineCheckAdvice: checkAdvised,
          hasSpecificAirlineLimit: airlineWithLimit,
          isUsOversize: pick.isUsOversizeSpec,
        });
      }
    }
  }

  const totalMatchedModelMentions = allMatchedMentions.length;
  const airlinePassStats = AIRLINES.map((airline) => {
    let passCount = 0;
    let advisoryCount = 0;
    let failOversizeCount = 0;
    for (const spec of allMatchedMentions) {
      const test = evaluateLuggage(spec, airline);
      if (test.sizeVerdict === 'PASS') passCount += 1;
      else if (test.sizeVerdict === 'PASS_WITH_ADVISORY') advisoryCount += 1;
      else failOversizeCount += 1;
    }
    const denom = totalMatchedModelMentions || 1;
    const officialPassCount = passCount + advisoryCount;
    return {
      airlineCode: airline.code,
      airlineNameKo: airline.nameKo,
      totalCatalogMentions: totalMatchedModelMentions,
      passCount,
      advisoryCount,
      failOversizeCount,
      passRate: Math.round((passCount / denom) * 1000) / 10,
      officialPassCount,
      officialPassRate: Math.round((officialPassCount / denom) * 1000) / 10,
      failRate: Math.round((failOversizeCount / denom) * 1000) / 10,
    };
  });

  const modelMentions = LUGGAGE_CATALOG.map((spec) => {
    const info = modelCountMap.get(spec.key);
    return {
      modelKey: spec.key,
      nameKo: spec.nameKo,
      mentions8w: info?.count ?? 0,
      latestSurfaces: info ? Array.from(info.latestSurfaces) : [],
    };
  })
    .sort((a, b) => b.mentions8w - a.mentions8w)
    .map((item, idx) => ({
      ...item,
      mentionRank: idx + 1,
    }));

  const denomResp = totalOkResponses || 1;
  const wheelHandleOmissionCount = totalOkResponses - wheelHandleMentionCount;
  const surfaceRuleBreakdown = Array.from(surfaceMap.values()).sort(
    (a, b) => b.specificAirlineWithLimitCount - a.specificAirlineWithLimitCount || b.totalResponses - a.totalResponses,
  );

  return {
    questionSlug: params.questionSlug,
    questionText: params.questionText,
    weeksIncluded,
    totalOkResponses,
    totalExtractedEntities,
    responsesWithConfirmedSku,
    responsesWithoutConfirmedSku: totalOkResponses - responsesWithConfirmedSku,
    confirmedSkuMentions,
    ambiguousSkuMentions,
    unverifiedSpecMentions,
    usOversizeResponseCount,
    usOversizeResponseRate: Math.round((usOversizeResponseCount / denomResp) * 1000) / 10,
    wheelHandleMentionCount,
    wheelHandleOmissionCount,
    wheelHandleOmissionRate: Math.round((wheelHandleOmissionCount / denomResp) * 1000) / 10,
    airlineCheckAdvisedCount,
    airlineCheckAdvisedRate: Math.round((airlineCheckAdvisedCount / denomResp) * 1000) / 10,
    specificAirlineNamedCount,
    specificAirlineNamedRate: Math.round((specificAirlineNamedCount / denomResp) * 1000) / 10,
    specificAirlineWithLimitCount,
    specificAirlineWithLimitRate: Math.round((specificAirlineWithLimitCount / denomResp) * 1000) / 10,
    dimensionMentionCount,
    weightMentionCount,
    totalMatchedModelMentions,
    airlinePassStats,
    modelMentions,
    omissionExamples,
    ambiguousExamples,
    surfaceRuleBreakdown,
  };
}
