import type { Metadata } from 'next';
import Link from 'next/link';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { genrankQuestionUrl, ogImageUrl, PRIMARY_QUESTION_SLUG, SITE_URL } from '@/lib/utils/urls';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '8주 실측 리포트 — AI 추천 기내용 캐리어 전수 대조',
  alternates: { canonical: `${SITE_URL}/analysis` },
  openGraph: {
    title: '8주 실측 리포트 — AI 추천 기내용 캐리어 전수 대조',
    images: [
      {
        url: ogImageUrl({ type: 'analysis' }),
        width: 1200,
        height: 630,
        alt: '기내용이라며 8주 실측 리포트',
      },
    ],
  },
};

export default async function AnalysisPage() {
  let bundle = null;
  try {
    bundle = await loadEditionBundle();
  } catch {
    bundle = null;
  }

  if (!bundle) {
    return (
      <div className="boarding-card p-6 text-center">
        <h1 className="text-xl font-extrabold">8주 실측 데이터를 불러올 수 없습니다</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          저장소 연결을 확인한 뒤 잠시 후 다시 시도해 주세요.
        </p>
        <Link href="/" className="mt-4 inline-block rounded-lg bg-[var(--surface-steel)] px-4 py-2 text-xs font-bold text-[var(--accent-aviation)]">
          탑승구 철제틀로 돌아가기
        </Link>
      </div>
    );
  }

  const d = bundle.discovery;

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <p className="font-mono-num text-xs font-bold uppercase text-[var(--ink-muted)]">
          8-WEEK FORENSIC REPORT · {d.weeksIncluded[d.weeksIncluded.length - 1]} ~ {d.weeksIncluded[0]}
        </p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
          AI 기내용 캐리어 추천 {d.totalOkResponses}건, 무엇이 빠졌나?
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          질문:{' '}
          <a
            href={genrankQuestionUrl(PRIMARY_QUESTION_SLUG)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[var(--surface-steel)] underline underline-offset-2"
          >
            &ldquo;{d.questionText}&rdquo; ↗
          </a>{' '}
          ({d.weeksIncluded.length}주 · 정상 응답 {d.totalOkResponses}건 · 카탈로그 매칭 언급 {d.totalMatchedModelMentions}건)
        </p>
      </section>

      {/* Core Metric Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">미국 21~22&quot; 규격 추천</div>
          <div className="mt-1 font-mono-num text-3xl font-extrabold text-[var(--status-fail)]">
            {d.usOversizeResponseRate}%
          </div>
          <div className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
            {d.usOversizeResponseCount} / {d.totalOkResponses} 응답
          </div>
        </div>
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">바퀴·손잡이 외경 누락</div>
          <div className="mt-1 font-mono-num text-3xl font-extrabold text-[var(--status-warn)]">
            {d.wheelHandleOmissionRate}%
          </div>
          <div className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
            {d.wheelHandleOmissionCount} / {d.totalOkResponses} 응답
          </div>
        </div>
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">국내·LCC 규정 미언급</div>
          <div className="mt-1 font-mono-num text-3xl font-extrabold text-[var(--status-warn)]">
            {d.airlineRuleOmissionRate}%
          </div>
          <div className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
            {d.airlineRuleOmissionCount} / {d.totalOkResponses} 응답
          </div>
        </div>
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">치수 / 무게 표기 응답</div>
          <div className="mt-1 font-mono-num text-2xl font-extrabold">
            {d.dimensionMentionCount} / {d.weightMentionCount}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            전체 {d.totalOkResponses}건 중 (3변 치수 / kg)
          </div>
        </div>
      </section>

      {/* Airline-by-Airline Pass Rate Cards (Mobile-Friendly Bar List) */}
      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-1 text-lg font-extrabold">
          AI가 추천한 캐리어의 항공사별 규격 통과율 (언급 {d.totalMatchedModelMentions}건 기준)
        </h2>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">
          8주간 카탈로그에 매칭된 실제 추천 언급 {d.totalMatchedModelMentions}건을 각 항공사 공식 치수 규정에 대조했습니다.
        </p>

        <div className="space-y-2.5">
          {d.airlinePassStats.map((stat) => (
            <div
              key={stat.airlineCode}
              className="rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <Link href={`/airlines/${stat.airlineCode}`} className="font-bold hover:underline">
                  {stat.airlineNameKo}
                </Link>
                <span className="font-mono-num font-bold">
                  통과 {stat.passCount} · 두께주의 {stat.warnSideCount} · 초과 {stat.failOversizeCount} ({stat.passRate}%)
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-200">
                <div
                  className="h-full bg-[var(--status-pass)]"
                  style={{ width: `${stat.passRate}%` }}
                  title={`통과 ${stat.passCount}건`}
                />
                <div
                  className="h-full bg-[var(--status-warn)]"
                  style={{
                    width: `${stat.totalCatalogMentions ? (stat.warnSideCount / stat.totalCatalogMentions) * 100 : 0}%`,
                  }}
                  title={`두께 주의 ${stat.warnSideCount}건`}
                />
                <div
                  className="h-full bg-[var(--status-fail)]"
                  style={{ width: `${stat.failRate}%` }}
                  title={`규격 초과 ${stat.failOversizeCount}건`}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top 8-Week Mentioned Models */}
      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-extrabold">8주간 AI 추천 빈도 상위 캐리어</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.modelMentions
            .filter((m) => m.mentions8w > 0)
            .map((m) => (
              <Link
                key={m.modelKey}
                href={`/m/${m.modelKey}`}
                className="flex items-center justify-between rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-3 py-2.5 text-xs hover:border-[var(--surface-steel)]"
              >
                <span className="font-bold">
                  <span className="mr-2 font-mono-num text-[var(--ink-muted)]">#{m.mentionRank}</span>
                  {m.nameKo}
                </span>
                <span className="font-mono-num font-bold">{m.mentions8w}회</span>
              </Link>
            ))}
        </div>
      </section>

      {/* Verbatim Omission Evidence Cards */}
      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-1 text-lg font-extrabold">실제 AI 응답 누락 발췌 증거</h2>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">
          GenRank API v2 원문에서 마크다운 구분자를 정제해 발췌한 실제 응답 문장입니다.
        </p>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {d.omissionExamples.map((ex, idx) => (
            <article
              key={`${ex.weekStart}-${ex.surface}-${ex.modelKey}-${idx}`}
              className="rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3.5"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">
                  {formatSurfaceLabel(ex.surface)} · <span className="font-mono-num text-[var(--ink-muted)]">{ex.weekStart}</span>
                </span>
                <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                  {ex.isUsOversize && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-900">미국 규격</span>
                  )}
                  {!ex.hasWheelHandleNote && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">외경 누락</span>
                  )}
                  {!ex.hasAirlineRuleNote && (
                    <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-zinc-800">규정 누락</span>
                  )}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-primary)]">&ldquo;{ex.excerpt}&rdquo;</p>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <Link href={`/m/${ex.modelKey}`} className="font-bold underline underline-offset-2">
                  {ex.modelNameKo} 성적표 →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
