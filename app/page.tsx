import type { Metadata } from 'next';
import Link from 'next/link';
import { GateSizerArena } from '@/components/gate/GateSizerArena';
import { AIRLINES, getAirlineByCode } from '@/lib/catalog/airlines';
import { getLuggageByKey, LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { CATEGORY_SLUG, genrankCategoryUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  return undefined;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: PageSearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const airlineCode = pickParam(sp.airline);
  const modelKey = pickParam(sp.model);

  let hasStorage = true;
  try {
    const bundle = await loadEditionBundle();
    hasStorage = Boolean(bundle);
  } catch {
    hasStorage = false;
  }

  const airline = getAirlineByCode(airlineCode);
  const model = getLuggageByKey(modelKey);

  const title =
    airline && model
      ? `${model.nameKo} × ${airline.nameKo} 탑승구 철제틀 통과 시험`
      : '기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험';

  const ogType = airline && model ? 'check' : 'home';

  return {
    title,
    alternates: { canonical: `${SITE_URL}/` },
    ...(!hasStorage ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title,
      images: [
        {
          url: ogImageUrl({
            type: ogType,
            airline: airline?.code,
            model: model?.key,
          }),
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: PageSearchParams;
}) {
  const sp = await searchParams;
  const initialAirline = pickParam(sp.airline);
  const initialModel = pickParam(sp.model);
  const initialExpanded = pickParam(sp.expanded) === '1';
  const personalRaw = Number(pickParam(sp.personal));
  const packedRaw = Number(pickParam(sp.packed));
  const hasSharedParams = Boolean(initialAirline || initialModel);

  let bundle = null;
  try {
    bundle = await loadEditionBundle();
  } catch {
    bundle = null;
  }

  return (
    <div className="space-y-8">
      <GateSizerArena
        bundle={bundle}
        initialAirline={initialAirline}
        initialModel={initialModel}
        initialExpanded={initialExpanded}
        initialPersonalKg={Number.isFinite(personalRaw) && personalRaw >= 0 ? personalRaw : 2.0}
        initialPackedKg={Number.isFinite(packedRaw) && packedRaw > 0 ? packedRaw : undefined}
        hasSharedParams={hasSharedParams}
      />

      {/* SSR 8-Week Discovery Highlights */}
      {bundle && (
        <section className="boarding-panel-dark p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--accent-aviation)]">
                8-WEEK GENRANK DISCOVERY · {bundle.weeksIncluded[bundle.weeksIncluded.length - 1]} ~{' '}
                {bundle.measurementWeek}
              </p>
              <h2 className="text-xl font-extrabold sm:text-2xl">
                한국어 AI 추천 {bundle.discovery.totalOkResponses}건을 전수 대조해 발견한 숫자
              </h2>
            </div>
            <Link
              href="/analysis"
              className="touch-target inline-flex items-center justify-center rounded-lg bg-[var(--accent-aviation)] px-4 py-2 text-xs font-extrabold text-[var(--surface-steel)]"
            >
              8주 실측 리포트 전문 보기 →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(() => {
              const keStat = bundle.discovery.airlinePassStats.find((s) => s.airlineCode === 'korean-air');
              return (
                <div className="rounded-xl border border-zinc-700 bg-[var(--surface-steel-soft)] p-4">
                  <div className="text-xs text-zinc-300">대한항공 55×40×20 깔끔 통과</div>
                  <div className="mt-1 font-mono-num text-3xl font-bold text-[#FCA5A5]">
                    {keStat ? `${keStat.passRate}%` : '-'}
                  </div>
                  <div className="mt-1 font-mono-num text-xs text-zinc-400">
                    {keStat ? `${keStat.passCount} / ${keStat.totalCatalogMentions}건 (초과 ${keStat.failOversizeCount} · 주의 ${keStat.warnSideCount})` : ''}
                  </div>
                </div>
              );
            })()}
            <div className="rounded-xl border border-zinc-700 bg-[var(--surface-steel-soft)] p-4">
              <div className="text-xs text-zinc-300">바퀴·손잡이 포함 외경 미언급</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--accent-aviation)]">
                {bundle.discovery.wheelHandleOmissionRate}%
              </div>
              <div className="mt-1 font-mono-num text-xs text-zinc-400">
                {bundle.discovery.wheelHandleOmissionCount} / {bundle.discovery.totalOkResponses}건 누락
              </div>
            </div>
            <div className="rounded-xl border border-zinc-700 bg-[var(--surface-steel-soft)] p-4">
              <div className="text-xs text-zinc-300">국내·LCC 항공사 규정 미언급</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--accent-aviation)]">
                {bundle.discovery.airlineRuleOmissionRate}%
              </div>
              <div className="mt-1 font-mono-num text-xs text-zinc-400">
                {bundle.discovery.airlineRuleOmissionCount} / {bundle.discovery.totalOkResponses}건 누락
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SEO Hub Links */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="boarding-card p-4">
          <h3 className="text-sm font-extrabold">항공사별 공식 규정 &amp; 통과율</h3>
          <ul className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
            {AIRLINES.map((a) => (
              <li key={a.code}>
                <Link
                  href={`/airlines/${a.code}`}
                  className="inline-block rounded-md border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-2 py-1 font-semibold hover:border-[var(--surface-steel)]"
                >
                  {a.nameKo}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="boarding-card p-4">
          <h3 className="text-sm font-extrabold">인기 기내용 캐리어 10개 항공사표</h3>
          <ul className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
            {LUGGAGE_CATALOG.slice(0, 8).map((m) => (
              <li key={m.key}>
                <Link
                  href={`/m/${m.key}`}
                  className="inline-block rounded-md border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-2 py-1 font-semibold hover:border-[var(--surface-steel)]"
                >
                  {m.nameKo}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="boarding-card p-4">
          <h3 className="text-sm font-extrabold">
            GenRank 여행가방 질문 {bundle ? `${bundle.questions.length}선` : '모음'}
          </h3>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            출장·가성비·장기·프레임·바퀴 등 실제 한국어 질문과 AI 응답을 그대로 확인하세요.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
            <Link
              href={`/c/${CATEGORY_SLUG}`}
              className="rounded-md bg-[var(--surface-steel)] px-3 py-1.5 text-[var(--accent-aviation)]"
            >
              카테고리 전체 보기 →
            </Link>
            <a
              href={genrankCategoryUrl(CATEGORY_SLUG)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-[var(--surface-steel)] px-3 py-1.5"
            >
              GenRank 원문 ↗
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
