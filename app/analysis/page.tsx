import type { Metadata } from 'next';
import Link from 'next/link';
import { DataStateNotice } from '@/components/ui/DataStateNotice';
import { loadEditionResult } from '@/lib/storage/blob-loader';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import { genrankQuestionUrl, ogImageUrl, PRIMARY_QUESTION_SLUG, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '8주 실측 리포트 — AI 추천 캐리어 공시 규정 검산',
  description:
    'GenRank.com 한국어 기내용 캐리어 8주 응답 58편(확정 SKU 49건)을 9개 항공사 공식 규정으로 전수 검산한 외경 기준 누락률·통과율 리포트입니다.',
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
  const loadRes = await loadEditionResult();

  if (loadRes.status === 'error') {
    return (
      <DataStateNotice
        variant="error"
        title="8주 실측 데이터를 불러오는 중 오류가 발생했습니다"
        description={loadRes.reason}
        retryHref="/analysis"
      />
    );
  }

  if (loadRes.status === 'empty') {
    return (
      <DataStateNotice
        variant="empty"
        title="저장된 8주 실측 리포트가 비어 있습니다"
        description={loadRes.reason}
        retryHref="/analysis"
      />
    );
  }

  const d = loadRes.bundle.discovery;

  return (
    <div className="space-y-7">
      <section className="space-y-2 border-b-2 border-[var(--surface-steel)] pb-5">
        <p className="font-mono-num text-xs font-bold uppercase text-[var(--ink-muted)]">
          8-WEEK AUDITED REPORT · {d.weeksIncluded[d.weeksIncluded.length - 1]} ~ {d.weeksIncluded[0]}
        </p>
        <h1 className="text-2xl font-black leading-tight sm:text-3xl">
          AI 기내용 캐리어 응답 {d.totalOkResponses}편, 무엇을 확인했고 무엇이 빠졌나?
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          분석 질문:{' '}
          <a
            href={genrankQuestionUrl(PRIMARY_QUESTION_SLUG)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[var(--surface-steel)] underline underline-offset-2"
          >
            &ldquo;{d.questionText}&rdquo; ↗
          </a>
        </p>
        <p className="text-xs leading-relaxed text-[var(--ink-primary)]">
          <strong>모집단 공개:</strong> 8주 정상 응답 <strong>{d.totalOkResponses}편</strong>(추출 엔티티{' '}
          {d.totalExtractedEntities}건) 중 제조사 공식 사양이 확인된 확정 SKU와 연결된{' '}
          <strong>{d.responsesWithConfirmedSku}편</strong>의 중복 제거 언급{' '}
          <strong>{d.confirmedSkuMentions}건</strong>을 통과율 분모로 사용했습니다.
          품번·인치가 불명확한 계열명 언급 <strong>{d.ambiguousSkuMentions}건</strong>과 제조사 외경 미확정{' '}
          <strong>{d.unverifiedSpecMentions}건</strong>은 별도 분리했습니다.
        </p>
      </section>

      {/* Horizontal Summary Ledger (NO 4-box KPI grid!) */}
      <section aria-label="핵심 검산 지표 요약">
        <dl className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
            <dt className="text-sm font-bold text-[var(--ink-primary)]">
              바퀴·손잡이 포함 외경 기준 누락
            </dt>
            <dd className="font-mono-num text-right">
              <strong className="text-xl font-black text-[var(--status-warn)]">
                {d.wheelHandleOmissionRate}%
              </strong>
              <span className="ml-2 text-xs text-[var(--ink-muted)]">
                {d.wheelHandleOmissionCount}/{d.totalOkResponses}편 (언급 {d.wheelHandleMentionCount}편)
              </span>
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
            <dt className="text-sm font-bold text-[var(--ink-primary)]">
              문단 내 특정 항공사명 + 허용 치수·무게 연결 안내
            </dt>
            <dd className="font-mono-num text-right">
              <strong className="text-xl font-black text-[var(--status-fail)]">
                {d.specificAirlineWithLimitRate}%
              </strong>
              <span className="ml-2 text-xs text-[var(--ink-muted)]">
                {d.specificAirlineWithLimitCount}/{d.totalOkResponses}편 (확인 권고 {d.airlineCheckAdvisedCount}편)
              </span>
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
            <dt className="text-sm font-bold text-[var(--ink-primary)]">
              미국 규격 확정 SKU 포함 응답
            </dt>
            <dd className="font-mono-num text-right">
              <strong className="text-xl font-black text-[var(--surface-steel)]">
                {d.usOversizeResponseRate}%
              </strong>
              <span className="ml-2 text-xs text-[var(--ink-muted)]">
                {d.usOversizeResponseCount}/{d.totalOkResponses}편
              </span>
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
            <dt className="text-sm font-bold text-[var(--ink-primary)]">
              치수(3변) 표기 / 무게(kg) 표기 응답
            </dt>
            <dd className="font-mono-num text-right">
              <strong className="text-xl font-black text-[var(--surface-steel)]">
                {d.dimensionMentionCount}편 / {d.weightMentionCount}편
              </strong>
              <span className="ml-2 text-xs text-[var(--ink-muted)]">
                전체 {d.totalOkResponses}편 중
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Airline-by-Airline Official Pass Rate Bars */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-black">
            9개 항공사 공식 규정 통과율 (확정 SKU {d.confirmedSkuMentions}건 기준)
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            대한항공은 공식 기준(세 변 합 115cm 이내 또는 55×40×20cm), 피치항공은 합 115cm 기준을 적용했습니다.
          </p>
        </div>

        <div className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
          {d.airlinePassStats.map((stat) => {
            const denom = stat.totalCatalogMentions || 1;
            const advPct = (stat.advisoryCount / denom) * 100;
            return (
              <div key={stat.airlineCode} className="px-4 py-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Link href={`/airlines/${stat.airlineCode}`} className="font-extrabold hover:underline">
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
                  <div className="h-full bg-[var(--status-pass)]" style={{ width: `${stat.passRate}%` }} />
                  <div className="h-full bg-[var(--status-warn)]" style={{ width: `${advPct}%` }} />
                  <div className="h-full bg-[var(--status-fail)]" style={{ width: `${stat.failRate}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI Surface Blindspot Scorecard Table (NO 3-box card grid!) */}
      {d.surfaceRuleBreakdown && d.surfaceRuleBreakdown.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-black">
              AI별 외경·항공사 규정 안내 성적표 (8주 {d.totalOkResponses}편)
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              문단 맥락에서 특정 항공사명과 허용 치수·무게가 함께 안내된 응답만 계수했습니다(질문 되묻기 제외).
            </p>
          </div>
          <div className="overflow-x-auto border-y-2 border-[var(--surface-steel)] bg-[var(--surface-card)]">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="border-b border-[var(--surface-steel)] bg-[var(--surface-boarding)] font-bold">
                <tr>
                  <th className="px-4 py-2.5">AI 서비스</th>
                  <th className="px-3 py-2.5 text-right">응답 수</th>
                  <th className="px-3 py-2.5 text-right">바퀴·손잡이 포함</th>
                  <th className="px-3 py-2.5 text-right">항공사 확인 권고</th>
                  <th className="px-4 py-2.5 text-right">특정 항공사+수치</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-[var(--line-boarding)] font-mono-num">
                {d.surfaceRuleBreakdown.map((s) => (
                  <tr key={s.surface} className="hover:bg-[#faf8f2]">
                    <td className="px-4 py-2.5 font-sans font-bold text-[var(--surface-steel)]">
                      {s.surface}
                    </td>
                    <td className="px-3 py-2.5 text-right">{s.totalResponses}편</td>
                    <td className="px-3 py-2.5 text-right font-bold">
                      {s.wheelHandleMentionCount}/{s.totalResponses}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {s.airlineCheckAdvisedCount}/{s.totalResponses}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold ${
                        s.specificAirlineWithLimitCount === 0
                          ? 'text-[var(--status-fail)]'
                          : 'text-[var(--status-pass)]'
                      }`}
                    >
                      {s.specificAirlineWithLimitCount}/{s.totalResponses}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Top Confirmed 8-Week Mentions Ledger */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-black">확정 SKU 8주 언급 빈도 (자체 카탈로그 기준)</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            세부 SKU/인치가 명시되어 제조사 공식 사양과 1:1 연결된 모델의 8주 누적 언급 수입니다.
          </p>
        </div>
        <ol className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
          {d.modelMentions
            .filter((m) => m.mentions8w > 0)
            .map((m) => (
              <li key={m.modelKey}>
                <Link
                  href={`/m/${m.modelKey}`}
                  className="flex min-h-[44px] items-center justify-between px-4 py-2.5 text-xs hover:bg-[#faf8f2]"
                >
                  <span className="font-bold">
                    <span className="mr-3 inline-block w-6 font-mono-num text-[var(--ink-muted)]">
                      #{m.mentionRank}
                    </span>
                    {m.nameKo}
                  </span>
                  <span className="font-mono-num font-bold">{m.mentions8w}회 →</span>
                </Link>
              </li>
            ))}
        </ol>
      </section>

      {/* Ambiguous / Unverified Examples */}
      {d.ambiguousExamples.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-black">통계에서 분리한 품번 미특정·사양 미확정 사례</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              계열명만 적혀 치수를 확정할 수 없거나 제조사 외경이 확인되지 않은 항목은 임의로 판정하지 않았습니다.
            </p>
          </div>
          <ul className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-zinc-300 bg-[#faf8f2] text-xs">
            {d.ambiguousExamples.slice(0, 8).map((ex, idx) => (
              <li
                key={`${ex.weekStart}-${ex.entityName}-${idx}`}
                className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="font-bold">
                  {ex.entityName}{' '}
                  <span className="ml-1 rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold">
                    {ex.status === 'ambiguous_sku' ? 'SKU 미특정' : '사양 미확정'}
                  </span>
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {formatSurfaceLabel(ex.surface)} ({ex.weekStart}) · {ex.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Verbatim Omission Evidence Ledger */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-black">실제 AI 응답 발췌 근거</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            GenRank API v2 원문에서 마크다운 표 구분자를 제거해 발췌한 실제 응답 문장입니다.
          </p>
        </div>

        <div className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
          {d.omissionExamples.map((ex, idx) => (
            <article
              key={`${ex.weekStart}-${ex.surface}-${ex.modelKey}-${idx}`}
              className="space-y-1.5 px-4 py-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold">
                  {formatSurfaceLabel(ex.surface)} ·{' '}
                  <span className="font-mono-num text-[var(--ink-muted)]">{ex.weekStart}</span>
                </span>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  {ex.isUsOversize && <span className="text-[var(--status-fail)]">[미국 규격]</span>}
                  {!ex.hasWheelHandleNote && <span className="text-[var(--status-warn)]">[외경 누락]</span>}
                  {!ex.hasSpecificAirlineLimit && (
                    <span className="text-zinc-600">
                      [{ex.hasAirlineCheckAdvice ? '구체 수치 없음' : '규정 미언급'}]
                    </span>
                  )}
                </div>
              </div>
              <p className="border-l-2 border-[var(--accent-aviation)] pl-3 leading-relaxed text-[var(--ink-primary)]">
                &ldquo;{ex.excerpt}&rdquo;
              </p>
              <Link href={`/m/${ex.modelKey}`} className="inline-block font-bold underline underline-offset-2">
                {ex.modelNameKo} 성적표 →
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
