import type { Metadata } from 'next';
import Link from 'next/link';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import { genrankQuestionUrl, ogImageUrl, PRIMARY_QUESTION_SLUG, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '8주 실측 리포트 — AI 추천 캐리어 공시 규정 검산',
  alternates: { canonical: `${SITE_URL}/analysis` },
  openGraph: {
    title: '8주 실측 리포트 — AI 추천 캐리어 공시 규정 검산',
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
        <Link href="/" className="touch-target mt-4 inline-flex items-center rounded-lg bg-[var(--surface-steel)] px-4 py-2 text-xs font-bold text-[var(--accent-aviation)]">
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
          8주 실측 검산 · {d.weeksIncluded[d.weeksIncluded.length - 1]} ~ {d.weeksIncluded[0]}
        </p>
        <h1 className="text-2xl font-black sm:text-3xl">
          AI 기내용 캐리어 응답 {d.totalOkResponses}편, 무엇을 확인했고 무엇이 빠졌나?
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
          </a>
        </p>
        <p className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-card)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-primary)]">
          <strong>모집단 공개:</strong> 8주 정상 응답 <strong>{d.totalOkResponses}편</strong>(추출 엔티티{' '}
          {d.totalExtractedEntities}건) 중, 제조사 공식 사양이 확인된 확정 SKU와 연결된{' '}
          <strong>{d.responsesWithConfirmedSku}편</strong>의 중복 제거 언급{' '}
          <strong>{d.confirmedSkuMentions}건</strong>을 통과율 분모로 사용했습니다.
          품번·인치가 불명확한 계열명 언급 <strong>{d.ambiguousSkuMentions}건</strong>과 제조사 외경 미확정{' '}
          <strong>{d.unverifiedSpecMentions}건</strong>은 통계 오염을 막기 위해 별도 분리했습니다.
        </p>
      </section>

      {/* Core Metric Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">바퀴·손잡이 포함 기준 누락</div>
          <div className="mt-1 font-mono-num text-3xl font-extrabold text-[var(--status-warn)]">
            {d.wheelHandleOmissionRate}%
          </div>
          <div className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
            {d.wheelHandleOmissionCount} / {d.totalOkResponses}편 (언급 {d.wheelHandleMentionCount}편)
          </div>
        </div>
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">특정 항공사+치수/무게 연결</div>
          <div className="mt-1 font-mono-num text-3xl font-extrabold text-[var(--status-fail)]">
            {d.specificAirlineWithLimitRate}%
          </div>
          <div className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
            {d.specificAirlineWithLimitCount} / {d.totalOkResponses}편 (확인 권고 {d.airlineCheckAdvisedCount}편)
          </div>
        </div>
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">미국 규격 확정 SKU 포함</div>
          <div className="mt-1 font-mono-num text-3xl font-extrabold">
            {d.usOversizeResponseRate}%
          </div>
          <div className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
            {d.usOversizeResponseCount} / {d.totalOkResponses}편 응답
          </div>
        </div>
        <div className="boarding-card p-4">
          <div className="text-xs font-semibold text-[var(--ink-muted)]">치수 / 무게 표기 응답</div>
          <div className="mt-1 font-mono-num text-2xl font-extrabold">
            {d.dimensionMentionCount} / {d.weightMentionCount}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            전체 {d.totalOkResponses}편 중 (3변 치수 / kg)
          </div>
        </div>
      </section>

      {/* Airline-by-Airline Official Pass Rate Bars */}
      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-1 text-lg font-extrabold">
          9개 항공사 공식 규정 통과율 (확정 SKU 언급 {d.confirmedSkuMentions}건 기준)
        </h2>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">
          대한항공은 공식 기준(세 변 합 115cm 이내 <strong>또는</strong> 55×40×20cm)을, 피치항공은 합 115cm 기준을 적용했습니다.
          노란 막대는 &lsquo;합산 통과(한 변 돌출·선반 주의)&rsquo; 건수입니다.
        </p>

        <div className="space-y-2.5">
          {d.airlinePassStats.map((stat) => {
            const denom = stat.totalCatalogMentions || 1;
            const advPct = (stat.advisoryCount / denom) * 100;
            return (
              <div
                key={stat.airlineCode}
                className="rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Link href={`/airlines/${stat.airlineCode}`} className="font-bold hover:underline">
                    {stat.airlineNameKo}
                  </Link>
                  <span className="font-mono-num font-bold">
                    공시 충족 {stat.officialPassCount}/{stat.totalCatalogMentions} ({stat.officialPassRate}%)
                    <span className="ml-1.5 font-medium text-[var(--ink-muted)]">
                      [통과 {stat.passCount} · 합산주의 {stat.advisoryCount} · 초과 {stat.failOversizeCount}]
                    </span>
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className="h-full bg-[var(--status-pass)]"
                    style={{ width: `${stat.passRate}%` }}
                  />
                  <div
                    className="h-full bg-[var(--status-warn)]"
                    style={{ width: `${advPct}%` }}
                  />
                  <div
                    className="h-full bg-[var(--status-fail)]"
                    style={{ width: `${stat.failRate}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI Surface Blindspot Scorecard */}
      {d.surfaceRuleBreakdown && d.surfaceRuleBreakdown.length > 0 && (
        <section className="boarding-card p-4 sm:p-5">
          <h2 className="mb-1 text-lg font-extrabold">AI별 외경·항공사 규정 안내 성적표 (8주 {d.totalOkResponses}편)</h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">
            문단 맥락에서 특정 항공사명과 허용 치수·무게가 함께 안내된 응답만 계수했습니다(질문 되묻기 제외).
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {d.surfaceRuleBreakdown.map((s) => (
              <div
                key={s.surface}
                className="rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3 text-xs"
              >
                <div className="flex items-center justify-between font-extrabold">
                  <span>{s.surface}</span>
                  <span className="font-mono-num text-[var(--ink-muted)]">{s.totalResponses}편</span>
                </div>
                <div className="mt-2 space-y-1 font-mono-num text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">바퀴·손잡이 포함</span>
                    <strong>
                      {s.wheelHandleMentionCount}/{s.totalResponses}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">항공사 확인 권고</span>
                    <strong>
                      {s.airlineCheckAdvisedCount}/{s.totalResponses}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">특정 항공사+수치</span>
                    <strong className={s.specificAirlineWithLimitCount === 0 ? 'text-[var(--status-fail)]' : 'text-[var(--status-pass)]'}>
                      {s.specificAirlineWithLimitCount}/{s.totalResponses}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Confirmed 8-Week Mentions */}
      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-1 text-lg font-extrabold">확정 SKU 8주 언급 빈도 (자체 카탈로그 기준)</h2>
        <p className="mb-3 text-xs text-[var(--ink-muted)]">
          GenRank 공식 카테고리 순위와 달리, 세부 SKU/인치가 명시되어 제조사 공식 사양과 1:1 연결된 모델의 8주 누적 언급 수입니다.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.modelMentions
            .filter((m) => m.mentions8w > 0)
            .map((m) => (
              <Link
                key={m.modelKey}
                href={`/m/${m.modelKey}`}
                className="flex min-h-[44px] items-center justify-between rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-3 py-2 text-xs hover:border-[var(--surface-steel)]"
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

      {/* Ambiguous / Unverified Examples */}
      {d.ambiguousExamples.length > 0 && (
        <section className="boarding-card p-4 sm:p-5">
          <h2 className="mb-1 text-lg font-extrabold">통계에서 분리한 품번 미특정·사양 미확정 사례</h2>
          <p className="mb-3 text-xs text-[var(--ink-muted)]">
            계열명만 적혀 21인치 미국판인지 국제선판인지 알 수 없거나 제조사 외경이 확인되지 않은 항목은 임의로 초과/통과 처리하지 않았습니다.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {d.ambiguousExamples.slice(0, 8).map((ex, idx) => (
              <div
                key={`${ex.weekStart}-${ex.entityName}-${idx}`}
                className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>{ex.entityName}</span>
                  <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px]">
                    {ex.status === 'ambiguous_sku' ? 'SKU 미특정' : '사양 미확정'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {formatSurfaceLabel(ex.surface)} ({ex.weekStart}) · {ex.reason}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Verbatim Omission Evidence Cards */}
      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-1 text-lg font-extrabold">실제 AI 응답 발췌 근거</h2>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">
          GenRank API v2 원문에서 마크다운 표 구분자를 제거해 발췌한 실제 응답 문장입니다.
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
                  {!ex.hasSpecificAirlineLimit && (
                    <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-zinc-800">
                      {ex.hasAirlineCheckAdvice ? '구체 수치 없음' : '규정 미언급'}
                    </span>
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
