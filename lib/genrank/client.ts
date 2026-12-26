import type {
  GenRankCitation,
  GenRankEntityRef,
  GenRankMatrixRow,
  GenRankQuestionResult,
  GenRankResponseItem,
} from '@/lib/types';

const GENRANK_API_BASE = 'https://www.genrank.com/api/v2';

export interface GenRankRun {
  weekStart: string;
  status: string;
  region?: string;
}

export interface GenRankQuestionMeta {
  slug: string;
  text: string;
  categorySlug: string;
}

function getApiKey(): string {
  const key = process.env.GENRANK_API_KEY || process.env.GenRank_API_KEY || '';
  if (!key.trim()) {
    throw new Error('GENRANK_API_KEY is not configured');
  }
  return key.trim();
}

async function fetchGenRankJson<T>(pathWithQuery: string, timeoutMs = 15000): Promise<T> {
  const apiKey = getApiKey();
  const url = `${GENRANK_API_BASE}${pathWithQuery}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`GENRANK_HTTP_${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('GENRANK_HTTP_')) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('GENRANK_TIMEOUT');
    }
    throw new Error('GENRANK_NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export async function fetchCompletedKoreanRuns(limit = 8): Promise<GenRankRun[]> {
  const data = await fetchGenRankJson<Record<string, unknown>>(
    `/runs?language=ko&scope=national&weeks=${encodeURIComponent(String(limit))}`,
  );
  const rawRuns = asArray(data.runs ?? data.data ?? data.items ?? data);
  const runs: GenRankRun[] = [];
  const seen = new Set<string>();

  for (const item of rawRuns) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const weekStart = asString(obj.week_start ?? obj.weekStart);
    const status = asString(obj.status);
    const region = asString(obj.region ?? obj.country);
    if (!weekStart || status !== 'completed') continue;
    if (region && !/^(kr|korea|ko|south korea)/i.test(region)) continue;
    if (seen.has(weekStart)) continue;
    seen.add(weekStart);
    runs.push({ weekStart, status, region });
  }

  runs.sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  return runs.slice(0, limit);
}

export async function fetchCategoryQuestions(categorySlug: string): Promise<GenRankQuestionMeta[]> {
  const data = await fetchGenRankJson<Record<string, unknown>>(
    `/categories/${encodeURIComponent(categorySlug)}/questions?language=ko&limit=50`,
  );
  const rawList = asArray(data.questions ?? data.data ?? data.items ?? data);
  const result: GenRankQuestionMeta[] = [];
  const seen = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const slug = asString(obj.slug ?? obj.question_slug);
    const text = asString(obj.text ?? obj.question ?? obj.prompt ?? obj.title);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    result.push({ slug, text: text || slug, categorySlug });
  }
  return result;
}

function normalizeEntities(raw: unknown): GenRankEntityRef[] {
  const out: GenRankEntityRef[] = [];
  for (const item of asArray(raw)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = asString(obj.id ?? obj.entity_id);
    const name = asString(obj.name ?? obj.entity_name ?? obj.display_name);
    const slug = asString(obj.slug ?? obj.entity_slug);
    if (id || name || slug) {
      out.push({ id, name: name || slug, slug });
    }
  }
  return out;
}

function normalizeCitations(raw: unknown): GenRankCitation[] {
  const out: GenRankCitation[] = [];
  for (const item of asArray(raw)) {
    if (typeof item === 'string' && /^https?:\/\//i.test(item)) {
      out.push({ url: item });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = asString(obj.url ?? obj.href ?? obj.link);
    if (!/^https?:\/\//i.test(url)) continue;
    const title = asString(obj.title ?? obj.domain ?? obj.source);
    out.push({ url, ...(title ? { title } : {}) });
  }
  return out;
}

function normalizeResponses(raw: unknown, defaultWeekStart: string): GenRankResponseItem[] {
  const out: GenRankResponseItem[] = [];
  for (const item of asArray(raw)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const modelId = asString(obj.model_id ?? obj.modelId ?? obj.model ?? obj.engine);
    const surface = asString(
      obj.surface ?? obj.surface_label ?? obj.model_label ?? obj.provider_label ?? modelId,
    );
    const status = asString(obj.status, 'ok');
    const weekStart = asString(obj.week_start ?? obj.weekStart, defaultWeekStart);
    const responseText = asString(obj.response_text ?? obj.responseText ?? obj.answer ?? obj.text);
    const entities = normalizeEntities(obj.entities ?? obj.mentioned_entities);
    const citations = normalizeCitations(obj.citations ?? obj.sources);
    out.push({
      modelId: modelId || surface,
      surface: surface || modelId,
      status,
      weekStart,
      responseText,
      entities,
      citations,
    });
  }
  return out;
}

export async function fetchQuestionResults(
  slug: string,
  categorySlug: string,
  weekStart?: string,
): Promise<GenRankQuestionResult> {
  const qs = new URLSearchParams({ language: 'ko' });
  if (weekStart) qs.set('week', weekStart);

  const data = await fetchGenRankJson<Record<string, unknown>>(
    `/questions/${encodeURIComponent(slug)}/results?${qs.toString()}`,
  );

  const resolvedWeek = asString(data.week_start ?? data.weekStart, weekStart ?? '');
  const qObj =
    data.question && typeof data.question === 'object'
      ? (data.question as Record<string, unknown>)
      : null;
  const text = asString(
    qObj?.text ?? qObj?.prompt ?? data.question_text ?? data.text ?? data.prompt,
    slug,
  );
  const responses = normalizeResponses(data.responses ?? data.results ?? data.items, resolvedWeek);

  return {
    slug,
    text,
    categorySlug,
    weekStart: resolvedWeek,
    responses,
  };
}

export async function fetchCategoryMatrix(categorySlug: string): Promise<{
  weeks: string[];
  surfaces: Array<{ modelId: string; surface: string }>;
  rows: GenRankMatrixRow[];
}> {
  const data = await fetchGenRankJson<Record<string, unknown>>(
    `/categories/${encodeURIComponent(categorySlug)}/matrix?language=ko&weeks=4`,
  );

  const weeks = asArray(data.weeks)
    .map((w) => asString(w))
    .filter(Boolean);

  const surfaceList: Array<{ modelId: string; surface: string }> = [];
  const rawSurfaces = asArray(data.surfaces ?? data.models ?? data.columns);
  for (const s of rawSurfaces) {
    if (typeof s === 'string') {
      surfaceList.push({ modelId: s, surface: s });
      continue;
    }
    if (!s || typeof s !== 'object') continue;
    const obj = s as Record<string, unknown>;
    const modelId = asString(obj.model_id ?? obj.modelId ?? obj.id ?? obj.key);
    const surface = asString(obj.label ?? obj.surface ?? obj.name ?? modelId);
    if (modelId || surface) {
      surfaceList.push({ modelId: modelId || surface, surface: surface || modelId });
    }
  }

  const rawRows = asArray(data.rows ?? data.entities ?? data.items);
  const rows: GenRankMatrixRow[] = [];

  for (const item of rawRows) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const entityObj =
      obj.entity && typeof obj.entity === 'object'
        ? (obj.entity as Record<string, unknown>)
        : null;
    const entityId = asString(entityObj?.id ?? obj.entity_id ?? obj.id);
    const entityName = asString(entityObj?.name ?? obj.entity_name ?? obj.name);
    const entitySlug = asString(entityObj?.slug ?? obj.entity_slug ?? obj.slug);

    const cellsRaw = obj.cells ?? obj.scores ?? obj.surfaces ?? obj.by_surface ?? [];
    const cells: GenRankMatrixRow['cells'] = [];

    if (Array.isArray(cellsRaw)) {
      for (const c of cellsRaw) {
        if (!c || typeof c !== 'object') continue;
        const cObj = c as Record<string, unknown>;
        const modelId = asString(cObj.model_id ?? cObj.modelId ?? cObj.surface);
        const surface = asString(cObj.surface ?? cObj.label ?? modelId);
        const mentions = asNumber(cObj.mentions ?? cObj.count, 0);
        const trials = asNumber(cObj.trials ?? cObj.total, 0);
        const rate = trials > 0 ? mentions / trials : asNumber(cObj.rate, 0);
        if (modelId || surface) {
          cells.push({ modelId: modelId || surface, surface: surface || modelId, mentions, trials, rate });
        }
      }
    } else if (cellsRaw && typeof cellsRaw === 'object') {
      for (const [k, v] of Object.entries(cellsRaw as Record<string, unknown>)) {
        if (!v || typeof v !== 'object') continue;
        const cObj = v as Record<string, unknown>;
        const mentions = asNumber(cObj.mentions ?? cObj.count, 0);
        const trials = asNumber(cObj.trials ?? cObj.total, 0);
        const rate = trials > 0 ? mentions / trials : asNumber(cObj.rate, 0);
        const matchedSurface = surfaceList.find((s) => s.modelId === k)?.surface ?? k;
        cells.push({ modelId: k, surface: matchedSurface, mentions, trials, rate });
      }
    }

    const totalMentions = cells.reduce((acc, c) => acc + c.mentions, 0);
    const totalTrials = cells.reduce((acc, c) => acc + c.trials, 0);

    if (entityName || entitySlug) {
      rows.push({
        entityId,
        entityName: entityName || entitySlug,
        entitySlug,
        cells,
        totalMentions,
        totalTrials,
      });
    }
  }

  rows.sort((a, b) => b.totalMentions - a.totalMentions);
  return { weeks, surfaces: surfaceList, rows };
}
