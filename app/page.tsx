import type { Metadata } from 'next';
import Link from 'next/link';
import { GateSizerArena } from '@/components/gate/GateSizerArena';
import { AIRLINES, getAirlineByCode } from '@/lib/catalog/airlines';
import { getLuggageByKey, LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import { buildClientArenaPayload } from '@/lib/engine/client-payload';
import { loadEditionResult } from '@/lib/storage/blob-loader';
import { parseCheckParams } from '@/lib/utils/check-state';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import {
  CATEGORY_SLUG,
  genrankCategoryUrl,
  genrankQuestionUrl,
  ogImageUrl,
  PRIMARY_QUESTION_SLUG,
  SITE_URL,
} from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: PageSearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const { state, hasSharedParams } = parseCheckParams(sp);

  const loadRes = await loadEditionResult();
  const hasStorage = loadRes.status === 'ok';

  const airline = getAirlineByCode(state.airline);
  const model = state.mode === 'catalog' ? getLuggageByKey(state.model) : null;

  const title =
    hasSharedParams && airline
      ? `${state.mode === 'custom' ? `직접 입력 ${state.h}×${state.w}×${state.d}cm` : (model?.nameKo ?? '')} × ${airline.nameKo} 탑승구 시험`
      : '기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험';

  const description =
    hasSharedParams && airline
      ? `${model?.nameKo ?? '직접 입력 캐리어'}의 ${airline.nameKo} 공식 기내 수하물 규격(${airline.maxH}×${airline.maxW}×${airline.maxD}cm, ${airline.maxWeightKg}kg) 통과 여부와 초과·잔여 무게를 바로 확인하세요.`
      : '출국 사흘 전 결제 직전 — GenRank.com 한국어 AI 6곳의 추천 기내용 캐리어를 대한항공·제주항공·피치항공 등 9개 항공사 공식 규정 철제틀과 저울로 시험합니다.';

  return {
    title,
    description,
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

  const loadRes = await loadEditionResult();
  const bundle = loadRes.status === 'ok' ? loadRes.bundle : null;
  const payload = bundle ? buildClientArenaPayload(bundle) : null;
  const jejuStat = payload?.discovery.airlinePassStats.find((s) => s.airlineCode === 'jeju-air');
  const keStat = payload?.discovery.airlinePassStats.find((s) => s.airlineCode === 'korean-air');
  const surfaceRows = payload?.discovery.surfaceRuleBreakdown ?? [];
  const totalAiSurfaces = surfaceRows.length;
  const zeroWheelAiCount = surfaceRows.filter((s) => s.wheelHandleMentionCount === 0).length;
  const wheelMentionAiCount = totalAiSurfaces - zeroWheelAiCount;
  const topEvidence = payload?.discovery.omissionExamples.find((ex) => !ex.hasWheelHandleNote) ??
    payload?.discovery.omissionExamples[0];

  return (
    <div className="space-y-8">
      <GateSizerArena
        payload={payload}
        loadStatus={loadRes.status}
        loadReason={loadRes.status === 'ok' ? undefined : loadRes.reason}
        initialState={state}
        hasSharedParams={hasSharedParams}
      />

      {/* Airport Split-Flap Investigation Headline Band (NO 3-box KPI grid!) */}
      {payload && (
        <section className="flap-strip overflow-hidden rounded-2xl">
          <div className="hazard-stripe h-1.5 w-full" aria-hidden="true" />
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--accent-aviation)]">
                  8-WEEK AUDIT DISPATCH · {payload.weeksIncluded[payload.weeksIncluded.length - 1]} ~{' '}
                  {payload.measurementWeek}
                </p>
                <h2 className="text-xl font-black leading-snug tracking-tight text-white sm:text-2xl">
                  한국어 AI {totalAiSurfaces}곳 중 {zeroWheelAiCount}곳은 &lsquo;바퀴·손잡이 포함&rsquo; 외경 기준을 한 번도 안내하지 않았고,
                  제주·진에어 기준으로는 AI 추천 캐리어 확정 SKU 언급의{' '}
                  {jejuStat ? `${(100 - jejuStat.officialPassRate).toFixed(1)}%` : '-'}가 철제틀에 걸렸습니다.
                </h2>
              </div>
              <Link
                href="/analysis"
                className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg bg-[var(--accent-aviation)] px-4 py-2 text-xs font-extrabold text-[var(--surface-steel)]"
              >
                8주 실측 리포트 전체 보기 →
              </Link>
            </div>

            <div className="divide-y divide-zinc-700/80 border-y border-zinc-700/80 text-xs sm:flex sm:divide-x sm:divide-y-0">
              <div className="flex-1 py-3 sm:pr-5">
                <div className="text-zinc-400">바퀴·손잡이 외경 기준</div>
                <div className="mt-1 font-mono-num text-base font-bold text-[var(--accent-aviation)]">
                  명시 AI {wheelMentionAiCount}/{totalAiSurfaces}곳 · 미안내 AI {zeroWheelAiCount}/{totalAiSurfaces}곳
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  전체 {payload.discovery.totalOkResponses}편 중 {payload.discovery.wheelHandleOmissionCount}편 누락 ({payload.discovery.wheelHandleOmissionRate}%)
                </div>
              </div>
              <div className="flex-1 py-3 sm:px-5">
                <div className="text-zinc-400">특정 항공사명 + 허용 치수·무게 연결</div>
                <div className="mt-1 font-mono-num text-base font-bold text-[#FCA5A5]">
                  {payload.discovery.specificAirlineWithLimitCount}/{payload.discovery.totalOkResponses}편 ({payload.discovery.specificAirlineWithLimitRate}%)
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  확정 SKU {payload.discovery.confirmedSkuMentions}건 · 대한항공 합산기준 통과 {keStat?.officialPassRate ?? '-'}%
                </div>
              </div>
            </div>

            {topEvidence && (
              <div className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <p className="text-zinc-300">
                  <span className="font-bold text-[var(--accent-aviation)]">
                    실제 원문 ({formatSurfaceLabel(topEvidence.surface)} · {topEvidence.weekStart}):
                  </span>{' '}
                  &ldquo;{topEvidence.excerpt}&rdquo;
                </p>
                <a
                  href={genrankQuestionUrl(PRIMARY_QUESTION_SLUG)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 font-semibold text-[var(--accent-aviation)] underline underline-offset-2"
                >
                  GenRank 질문 원문 ↗
                </a>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Horizontal Ledger Directory (NO 3-box SEO card grid!) */}
      <section
        className="divide-y divide-dashed divide-[var(--line-boarding)] border-y-2 border-[var(--surface-steel)] bg-[var(--surface-card)]"
        aria-label="항공사 규정·확정 캐리어·질문 모음 디렉터리"
      >
        <div className="grid grid-cols-1 gap-2 px-4 py-4 sm:grid-cols-[180px_1fr] sm:items-baseline">
          <h3 className="text-xs font-black uppercase tracking-wide text-[var(--surface-steel)]">
            9개 항공사 공식 규정
          </h3>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-semibold">
            {AIRLINES.map((a) => (
              <Link
                key={a.code}
                href={`/airlines/${a.code}`}
                className="inline-flex min-h-[32px] items-center underline decoration-zinc-300 underline-offset-2 hover:text-[var(--status-fail)]"
              >
                {a.nameKo.replace('(구 티웨이)', '')}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 px-4 py-4 sm:grid-cols-[180px_1fr] sm:items-baseline">
          <h3 className="text-xs font-black uppercase tracking-wide text-[var(--surface-steel)]">
            사양 확인 {LUGGAGE_CATALOG.length}개 SKU
          </h3>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-semibold">
            {LUGGAGE_CATALOG.map((m) => (
              <Link
                key={m.key}
                href={`/m/${m.key}`}
                className="inline-flex min-h-[32px] items-center underline decoration-zinc-300 underline-offset-2 hover:text-[var(--status-fail)]"
              >
                {m.nameKo}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 px-4 py-4 sm:grid-cols-[180px_1fr] sm:items-baseline">
          <h3 className="text-xs font-black uppercase tracking-wide text-[var(--surface-steel)]">
            GenRank 질문 {bundle ? `${bundle.questions.length}선` : '모음'}
          </h3>
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
            <Link
              href={`/c/${CATEGORY_SLUG}`}
              className="inline-flex min-h-[32px] items-center text-[var(--surface-steel)] underline underline-offset-2"
            >
              여행가방 카테고리 질문 &amp; 4주 매트릭스 →
            </Link>
            <a
              href={genrankCategoryUrl(CATEGORY_SLUG)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center text-[var(--ink-muted)] underline underline-offset-2"
            >
              출처: GenRank.com 원문 ↗
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
