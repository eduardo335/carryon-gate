export type AirlineCode =
  | 'korean-air'
  | 'peach'
  | 'jeju-air'
  | 'airasia'
  | 'jin-air'
  | 'trinity'
  | 'eastar'
  | 'ana'
  | 'jal';

export type DimensionRuleMode =
  | 'each_side_or_sum'
  | 'each_side_and_sum'
  | 'each_side_only'
  | 'sum_only';

export interface AirlineRule {
  code: AirlineCode;
  iata: string;
  nameKo: string;
  nameEn: string;
  category: 'FSC' | 'LCC';
  country: 'KR' | 'JP' | 'MY';
  maxH: number;
  maxW: number;
  maxD: number;
  maxSumCm: number;
  ruleMode: DimensionRuleMode;
  maxWeightKg: number;
  combinedWithPersonalItem: boolean;
  personalItemNote: string;
  sizeNote: string;
  gateCheckFeeNote: string;
  officialRuleUrl: string;
  ruleCheckedAt: string;
}

export interface LuggageSpec {
  key: string;
  nameKo: string;
  nameEn: string;
  brandKo: string;
  hCm: number;
  wCm: number;
  dCm: number;
  expandedDCm: number | null;
  expandedIsApprox?: boolean;
  weightKg: number;
  capacityL: number | null;
  isUsOversizeSpec: boolean;
  specNote: string;
  officialSpecUrl: string;
  specCheckedAt: string;
  genrankEntityIds: string[];
  genrankPrimarySlug: string;
  aliases: string[];
  excludePatterns: string[];
  requirePatterns?: string[];
  ambiguousSeriesPatterns?: string[];
}

export type GateSizeVerdict = 'PASS' | 'PASS_WITH_ADVISORY' | 'FAIL_OVERSIZE';
export type WeightVerdict = 'PASS' | 'TIGHT' | 'OVERWEIGHT';

export interface GateTestInput {
  hCm: number;
  wCm: number;
  dCm: number;
  weightKg: number;
  label: string;
  expanded?: boolean;
  expandedDCm?: number | null;
}

export interface GateTestResult {
  airlineCode: AirlineCode;
  airlineNameKo: string;
  effectiveH: number;
  effectiveW: number;
  effectiveD: number;
  sumCm: number;
  overflowH: number;
  overflowW: number;
  overflowD: number;
  overflowSum: number;
  sizeVerdict: GateSizeVerdict;
  sizeReason: string;
  fitAdvisory: string | null;
  emptyWeightKg: number;
  personalItemInputKg: number;
  personalItemCountedKg: number;
  packedKg: number;
  baseWeightKg: number;
  totalWeightKg: number;
  maxWeightKg: number;
  remainingClothesKg: number;
  remainingAfterPackedKg: number;
  totalWeightGrams: number;
  maxWeightGrams: number;
  remainingClothesGrams: number;
  remainingAfterPackedGrams: number;
  weightVerdict: WeightVerdict;
  weightReason: string;
  overallPass: boolean;
  isExpanded: boolean;
}

export interface GenRankEntityRef {
  id: string;
  name: string;
  slug: string;
}

export interface GenRankCitation {
  url: string;
  title?: string;
}

export interface GenRankResponseItem {
  modelId: string;
  surface: string;
  status: string;
  weekStart: string;
  responseText: string;
  entities: GenRankEntityRef[];
  citations: GenRankCitation[];
}

export interface GenRankQuestionResult {
  slug: string;
  text: string;
  categorySlug: string;
  weekStart: string;
  responses: GenRankResponseItem[];
}

export interface GenRankMatrixCell {
  modelId: string;
  surface: string;
  mentions: number;
  trials: number;
  rate: number;
}

export interface GenRankMatrixRow {
  entityId: string;
  entityName: string;
  entitySlug: string;
  cells: GenRankMatrixCell[];
  totalMentions: number;
  totalTrials: number;
}

export interface EightWeekAirlinePassStat {
  airlineCode: AirlineCode;
  airlineNameKo: string;
  totalCatalogMentions: number;
  passCount: number;
  advisoryCount: number;
  failOversizeCount: number;
  passRate: number;
  officialPassCount: number;
  officialPassRate: number;
  failRate: number;
}

export interface ModelMentionSummary {
  modelKey: string;
  nameKo: string;
  mentions8w: number;
  mentionRank: number;
  latestSurfaces: string[];
}

export interface AmbiguousMentionExample {
  weekStart: string;
  surface: string;
  entityName: string;
  status: 'ambiguous_sku' | 'unverified_spec';
  reason: string;
}

export interface EightWeekDiscoveryStats {
  questionSlug: string;
  questionText: string;
  weeksIncluded: string[];
  totalOkResponses: number;
  totalExtractedEntities: number;
  responsesWithConfirmedSku: number;
  responsesWithoutConfirmedSku: number;
  confirmedSkuMentions: number;
  ambiguousSkuMentions: number;
  unverifiedSpecMentions: number;
  usOversizeResponseCount: number;
  usOversizeResponseRate: number;
  wheelHandleMentionCount: number;
  wheelHandleOmissionCount: number;
  wheelHandleOmissionRate: number;
  airlineCheckAdvisedCount: number;
  airlineCheckAdvisedRate: number;
  specificAirlineNamedCount: number;
  specificAirlineNamedRate: number;
  specificAirlineWithLimitCount: number;
  specificAirlineWithLimitRate: number;
  dimensionMentionCount: number;
  weightMentionCount: number;
  totalMatchedModelMentions: number;
  airlinePassStats: EightWeekAirlinePassStat[];
  modelMentions: ModelMentionSummary[];
  omissionExamples: Array<{
    weekStart: string;
    surface: string;
    modelKey: string;
    modelNameKo: string;
    excerpt: string;
    hasWheelHandleNote: boolean;
    hasAirlineCheckAdvice: boolean;
    hasSpecificAirlineLimit: boolean;
    isUsOversize: boolean;
  }>;
  ambiguousExamples: AmbiguousMentionExample[];
  surfaceRuleBreakdown: Array<{
    surface: string;
    totalResponses: number;
    wheelHandleMentionCount: number;
    airlineCheckAdvisedCount: number;
    specificAirlineWithLimitCount: number;
  }>;
}

export interface EditionBundle {
  schemaVersion: 2;
  revision: string;
  categorySlug: string;
  primaryQuestionSlug: string;
  measurementWeek: string;
  weeksIncluded: string[];
  publishedAt: string;
  storageSource?: 'vercel-blob' | 'local-file';
  questions: GenRankQuestionResult[];
  primaryWeeklyHistory: Array<{
    weekStart: string;
    responses: GenRankResponseItem[];
  }>;
  matrix: {
    weeks: string[];
    surfaces: Array<{ modelId: string; surface: string }>;
    rows: GenRankMatrixRow[];
  };
  discovery: EightWeekDiscoveryStats;
}

export interface EditionPointer {
  revision: string;
  measurementWeek: string;
  publishedAt: string;
  bundlePath: string;
}

export interface ClientMatchedEntity {
  modelKey: string;
  entitySlug: string;
  entityName: string;
  excerpt: string;
}

export interface ClientUnresolvedEntity {
  entityName: string;
  status: 'ambiguous_sku' | 'unverified_spec';
  reason: string;
}

export interface ClientLatestResponse {
  modelId: string;
  surface: string;
  weekStart: string;
  status: string;
  rawExcerpt: string;
  hasWheelHandleNote: boolean;
  hasAirlineCheckAdvice: boolean;
  hasSpecificAirlineLimit: boolean;
  matchedEntities: ClientMatchedEntity[];
  unresolvedEntities: ClientUnresolvedEntity[];
}

export interface ClientArenaPayload {
  revision: string;
  measurementWeek: string;
  weeksIncluded: string[];
  primaryQuestionSlug: string;
  primaryQuestionText: string;
  latestResponses: ClientLatestResponse[];
  discovery: EightWeekDiscoveryStats;
}

export interface AiGateLineupItem {
  modelId: string;
  surface: string;
  weekStart: string;
  status: string;
  matchedModels: Array<{
    spec: LuggageSpec;
    excerpt: string;
    test: GateTestResult;
    entitySlug: string;
  }>;
  unresolvedEntities: ClientUnresolvedEntity[];
  rawExcerpt: string;
  hasWheelHandleNote: boolean;
  hasAirlineCheckAdvice: boolean;
  hasSpecificAirlineLimit: boolean;
  genrankQuestionUrl: string;
}

export interface RankInversionRow {
  spec: LuggageSpec;
  mentionRank: number;
  mentions8w: number;
  test: GateTestResult;
  fitRank: number;
  rankDelta: number;
}
