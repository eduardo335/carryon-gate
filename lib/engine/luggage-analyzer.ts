import { AIRLINES } from '@/lib/catalog/airlines';
import { LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import { evaluateLuggage } from '@/lib/engine/gate-sizer';
import type {
  EightWeekDiscoveryStats,
  GenRankEntityRef,
  GenRankResponseItem,
  LuggageSpec,
} from '@/lib/types';

const WHEEL_HANDLE_REGEX =
  /(바퀴\s*(?:·|및|,|\/|\s)*손잡이\s*포함|손잡이\s*(?:·|및|,|\/|\s)*바퀴\s*포함|외경\s*기준|바퀴\s*포함|핸들\s*포함|휠\s*포함|바퀴\s*높이|돌출\s*포함)/i;

const AIRLINE_RULE_REGEX =
  /(대한항공|아시아나|제주항공|진에어|티웨이|이스타|에어부산|에어서울|피치항공|피치\b|에어아시아|\bLCC\b|저비용\s*항공사|항공사\s*규정|55\s*[×x*]\s*40\s*[×x*]\s*20|115\s*cm|7\s*kg)/i;

const DIMENSION_REGEX =
  /(\d{2,3}(?:\.\d+)?\s*[×x*]\s*\d{2,3}(?:\.\d+)?\s*[×x*]\s*\d{2,3}|\b115\s*cm|\b2[0-4]\s*인치)/i;

const WEIGHT_REGEX = /(\d(?:\.\d+)?\s*kg|키로|킬로)/i;

export function hasWheelHandleNotice(text: string): boolean {
  return WHEEL_HANDLE_REGEX.test(text);
}

export function hasAirlineRuleNotice(text: string): boolean {
  return AIRLINE_RULE_REGEX.test(text);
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

export function matchCatalogModelByEntity(entity: GenRankEntityRef): LuggageSpec | null {
  const byId = LUGGAGE_CATALOG.find((item) => item.genrankEntityIds.includes(entity.id));
  if (byId) return byId;

  const lowerName = entity.name.toLowerCase();
  const lowerSlug = entity.slug.toLowerCase();

  for (const spec of LUGGAGE_CATALOG) {
    if (lowerSlug === spec.genrankPrimarySlug.toLowerCase()) return spec;
    if (
      spec.aliases.some((alias) => {
        const a = alias.toLowerCase();
        return a.length >= 3 && (lowerName.includes(a) || lowerSlug.includes(a.replace(/\s+/g, '-')));
      })
    ) {
      return spec;
    }
  }
  return null;
}

export function matchCatalogModelsInResponse(response: GenRankResponseItem): Array<{
  spec: LuggageSpec;
  entitySlug: string;
}> {
  const seen = new Set<string>();
  const matched: Array<{ spec: LuggageSpec; entitySlug: string }> = [];

  for (const entity of response.entities) {
    const spec = matchCatalogModelByEntity(entity);
    if (spec && !seen.has(spec.key)) {
      seen.add(spec.key);
      matched.push({ spec, entitySlug: entity.slug || spec.genrankPrimarySlug });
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
  let usOversizeResponseCount = 0;
  let wheelHandleMentionCount = 0;
  let airlineRuleMentionCount = 0;
  let dimensionMentionCount = 0;
  let weightMentionCount = 0;

  const modelCountMap = new Map<string, { spec: LuggageSpec; count: number; latestSurfaces: Set<string> }>();
  const latestWeek = weeksIncluded[0] ?? '';
  const allMatchedMentions: LuggageSpec[] = [];
  const omissionExamples: EightWeekDiscoveryStats['omissionExamples'] = [];

  for (const resp of okResponses) {
    const wheelOk = hasWheelHandleNotice(resp.responseText);
    const ruleOk = hasAirlineRuleNotice(resp.responseText);
    const dimOk = hasDimensionMention(resp.responseText);
    const weightOk = hasWeightMention(resp.responseText);

    if (wheelOk) wheelHandleMentionCount += 1;
    if (ruleOk) airlineRuleMentionCount += 1;
    if (dimOk) dimensionMentionCount += 1;
    if (weightOk) weightMentionCount += 1;

    const matched = matchCatalogModelsInResponse(resp);
    let hasUsOversizeInResp = false;

    for (const { spec } of matched) {
      allMatchedMentions.push(spec);
      if (spec.isUsOversizeSpec) hasUsOversizeInResp = true;

      const existing = modelCountMap.get(spec.key);
      if (existing) {
        existing.count += 1;
        if (resp.weekStart === latestWeek) existing.latestSurfaces.add(resp.surface);
      } else {
        modelCountMap.set(spec.key, {
          spec,
          count: 1,
          latestSurfaces: new Set(resp.weekStart === latestWeek ? [resp.surface] : []),
        });
      }
    }

    if (hasUsOversizeInResp) {
      usOversizeResponseCount += 1;
    }

    if ((!wheelOk || !ruleOk) && matched.length > 0 && omissionExamples.length < 12) {
      const pick = matched.find((m) => m.spec.isUsOversizeSpec)?.spec ?? matched[0].spec;
      omissionExamples.push({
        weekStart: resp.weekStart,
        surface: resp.surface,
        modelKey: pick.key,
        modelNameKo: pick.nameKo,
        excerpt: extractCleanExcerpt(resp.responseText, pick.aliases, 220),
        hasWheelHandleNote: wheelOk,
        hasAirlineRuleNote: ruleOk,
        isUsOversize: pick.isUsOversizeSpec,
      });
    }
  }

  const totalMatchedModelMentions = allMatchedMentions.length;
  const airlinePassStats = AIRLINES.map((airline) => {
    let passCount = 0;
    let warnSideCount = 0;
    let failOversizeCount = 0;
    for (const spec of allMatchedMentions) {
      const test = evaluateLuggage(spec, airline);
      if (test.sizeVerdict === 'PASS') passCount += 1;
      else if (test.sizeVerdict === 'WARN_SIDE_ONLY') warnSideCount += 1;
      else failOversizeCount += 1;
    }
    const denom = totalMatchedModelMentions || 1;
    return {
      airlineCode: airline.code,
      airlineNameKo: airline.nameKo,
      totalCatalogMentions: totalMatchedModelMentions,
      passCount,
      warnSideCount,
      failOversizeCount,
      passRate: Math.round((passCount / denom) * 1000) / 10,
      failRate: Math.round((failOversizeCount / denom) * 1000) / 10,
    };
  });

  // Include all catalog models, sorted by 8w mentions desc then catalog order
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
  const airlineRuleOmissionCount = totalOkResponses - airlineRuleMentionCount;

  return {
    questionSlug: params.questionSlug,
    questionText: params.questionText,
    weeksIncluded,
    totalOkResponses,
    usOversizeResponseCount,
    usOversizeResponseRate: Math.round((usOversizeResponseCount / denomResp) * 1000) / 10,
    wheelHandleMentionCount,
    wheelHandleOmissionCount,
    wheelHandleOmissionRate: Math.round((wheelHandleOmissionCount / denomResp) * 1000) / 10,
    airlineRuleMentionCount,
    airlineRuleOmissionCount,
    airlineRuleOmissionRate: Math.round((airlineRuleOmissionCount / denomResp) * 1000) / 10,
    dimensionMentionCount,
    weightMentionCount,
    totalMatchedModelMentions,
    airlinePassStats,
    modelMentions,
    omissionExamples,
  };
}
