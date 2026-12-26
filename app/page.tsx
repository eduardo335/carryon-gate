import type { Metadata } from 'next';
import Link from 'next/link';
import { GateSizerArena } from '@/components/gate/GateSizerArena';
import { AIRLINES, getAirlineByCode } from '@/lib/catalog/airlines';
import { getLuggageByKey, LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import { buildClientArenaPayload } from '@/lib/engine/client-payload';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { parseCheckParams } from '@/lib/utils/check-state';
import { CATEGORY_SLUG, genrankCategoryUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: PageSearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const { state, hasSharedParams } = parseCheckParams(sp);

  let hasStorage = true;
  try {
    const bundle = await loadEditionBundle();
    hasStorage = Boolean(bundle);
  } catch {
    hasStorage = false;
  }

  const airline = getAirlineByCode(state.airline);
  const model = state.mode === 'catalog' ? getLuggageByKey(state.model) : null;

  const title =
    hasSharedParams && airline
      ? `${state.mode === 'custom' ? `직접 입력 ${state.h}×${state.w}×${state.d}cm` : (model?.nameKo ?? '')} × ${airline.nameKo} 탑승구 시험`
      : '기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험';

  return {
    title,
    alternates: { canonical: `${SITE_URL}/` },
    ...(!hasStorage ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title,
      images: [
        {
          url: ogImageUrl(
            hasSharedParams
              ? {
                  type: 'check',
                  airline: state.airline,
                  model: state.mode === 'catalog' ? state.model : undefined,
                  expanded: state.expanded,
                  personal: state.personal,
                  packed: state.packed,
                  custom: state.mode === 'custom',
                  h: state.h,
                  w: state.w,
                  d: state.d,
                  kg: state.kg,
                }
              : { type: 'home' },
          ),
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
  const { state, hasSharedParams } = parseCheckParams(sp, {
    defaultPersonal: 2.0,
    defaultPacked: 1.1,
  });

  let bundle = null;
  try {
    bundle = await loadEditionBundle();
  } catch {
    bundle = null;
  }

  const payload = bundle ? buildClientArenaPayload(bundle) : null;
  const jejuStat = payload?.discovery.airlinePassStats.find((s) => s.airlineCode === 'jeju-air');
  const keStat = payload?.discovery.airlinePassStats.find((s) => s.airlineCode === 'korean-air');

  return (
    <div className="space-y-7">
      <GateSizerArena
        payload={payload}
        initialState={state}
        hasSharedParams={hasSharedParams}
      />

      {/* SSR 8-Week Audited Highlights */}
      {payload && (
        <section className="boarding-panel-dark p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--accent-aviation)]">
                8주 실측 검산 · {payload.weeksIncluded[payload.weeksIncluded.length - 1]} ~{' '}
                {payload.measurementWeek}
              </p>
              <h2 className="text-xl font-extrabold sm:text-2xl">
                응답 {payload.discovery.totalOkResponses}편 중 사양 확정{' '}
                {payload.discovery.responsesWithConfirmedSku}편 ({payload.discovery.confirmedSkuMentions}건)
                대조 결과
              </h2>
            </div>
            <Link
              href="/analysis"
              className="touch-target inline-flex items-center justify-center rounded-lg bg-[var(--accent-aviation)] px-4 py-2 text-xs font-extrabold text-[var(--surface-steel)]"
            >
              8주 실측 리포트 보기 →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-700 bg-[var(--surface-steel-soft)] p-4">
              <div className="text-xs text-zinc-300">제주·진에어 등 55×40×20 통과</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[#FCA5A5]">
                {jejuStat ? `${jejuStat.officialPassRate}%` : '-'}
              </div>
              <div className="mt-1 font-mono-num text-xs text-zinc-400">
                {jejuStat ? `${jejuStat.officialPassCount} / ${jejuStat.totalCatalogMentions}건` : ''}
                {keStat ? ` · 대한항공 합산기준 ${keStat.officialPassRate}%` : ''}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-700 bg-[var(--surface-steel-soft)] p-4">
              <div className="text-xs text-zinc-300">바퀴·손잡이 포함 외경 미언급</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--accent-aviation)]">
                {payload.discovery.wheelHandleOmissionRate}%
              </div>
              <div className="mt-1 font-mono-num text-xs text-zinc-400">
                {payload.discovery.wheelHandleOmissionCount}/{payload.discovery.totalOkResponses}편 누락 (ChatGPT 8/8 · 외 7개 AI 0/50)
              </div>
            </div>
            <div className="rounded-xl border border-zinc-700 bg-[var(--surface-steel-soft)] p-4">
              <div className="text-xs text-zinc-300">특정 항공사+치수/무게 연결 안내</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--accent-aviation)]">
                {payload.discovery.specificAirlineWithLimitRate}%
              </div>
              <div className="mt-1 font-mono-num text-xs text-zinc-400">
                {payload.discovery.specificAirlineWithLimitCount} / {payload.discovery.totalOkResponses}편 (확인 권고 {payload.discovery.airlineCheckAdvisedRate}%)
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SEO Hub Links */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="boarding-card p-4">
          <h3 className="text-sm font-extrabold">9개 항공사 공식 규정 &amp; 통과표</h3>
          <ul className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
            {AIRLINES.map((a) => (
              <li key={a.code}>
                <Link
                  href={`/airlines/${a.code}`}
                  className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-2.5 py-1 font-semibold hover:border-[var(--surface-steel)]"
                >
                  {a.nameKo}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="boarding-card p-4">
          <h3 className="text-sm font-extrabold">제조사 사양 확인 {LUGGAGE_CATALOG.length}종</h3>
          <ul className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
            {LUGGAGE_CATALOG.slice(0, 8).map((m) => (
              <li key={m.key}>
                <Link
                  href={`/m/${m.key}`}
                  className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-2.5 py-1 font-semibold hover:border-[var(--surface-steel)]"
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
              className="touch-target inline-flex items-center rounded-md bg-[var(--surface-steel)] px-3 py-1.5 text-[var(--accent-aviation)]"
            >
              카테고리 전체 보기 →
            </Link>
            <a
              href={genrankCategoryUrl(CATEGORY_SLUG)}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target inline-flex items-center rounded-md border border-[var(--surface-steel)] px-3 py-1.5"
            >
              GenRank 원문 ↗
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
