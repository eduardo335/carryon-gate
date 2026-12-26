import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AIRLINE_MAP } from '@/lib/catalog/airlines';
import { evaluateLuggage } from '@/lib/engine/gate-sizer';
import {
  extractCleanExcerpt,
  hasAirlineRuleNotice,
  hasWheelHandleNotice,
  matchCatalogModelsInResponse,
} from '@/lib/engine/luggage-analyzer';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { CATEGORY_SLUG, genrankEntityUrl, genrankQuestionUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';

export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  let bundle = null;
  try {
    bundle = await loadEditionBundle();
  } catch {
    bundle = null;
  }
  const q = bundle?.questions.find((item) => item.slug === slug);
  if (!q) {
    return { title: '질문을 찾을 수 없습니다', robots: { index: false, follow: false } };
  }
  return {
    title: `${q.text} — AI 추천 캐리어 검증`,
    alternates: { canonical: `${SITE_URL}/q/${q.slug}` },
    openGraph: {
      title: q.text,
      images: [
        {
          url: ogImageUrl({ type: 'question', q: q.slug }),
          width: 1200,
          height: 630,
          alt: q.text,
        },
      ],
    },
  };
}

export default async function QuestionDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  let bundle = null;
  try {
    bundle = await loadEditionBundle();
  } catch {
    bundle = null;
  }
  const question = bundle?.questions.find((item) => item.slug === slug);
  if (!question) {
    notFound();
  }

  const koreanAir = AIRLINE_MAP['korean-air'];
  const peach = AIRLINE_MAP.peach;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href={`/c/${CATEGORY_SLUG}`} className="text-xs font-bold text-[var(--ink-muted)] hover:underline">
          ← 여행가방 질문 목록으로 돌아가기
        </Link>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{question.text}</h1>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
          <span className="font-mono-num">측정 주: {question.weekStart}</span>
          <span className="font-mono-num">응답 {question.responses.length}건</span>
          <a
            href={genrankQuestionUrl(question.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[var(--surface-steel)] underline underline-offset-2"
          >
            GenRank 질문 원문 ↗
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {question.responses.map((resp) => {
          const matched = matchCatalogModelsInResponse(resp);
          const wheelOk = hasWheelHandleNotice(resp.responseText);
          const ruleOk = hasAirlineRuleNotice(resp.responseText);
          const excerpt = extractCleanExcerpt(
            resp.responseText,
            matched.flatMap((m) => m.spec.aliases),
            240,
          );

          return (
            <article key={`${resp.modelId}-${resp.weekStart}`} className="boarding-card flex flex-col justify-between p-4">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold">{formatSurfaceLabel(resp.surface)}</h2>
                  <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                    {!wheelOk && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                        바퀴·손잡이 누락
                      </span>
                    )}
                    {!ruleOk && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-900">
                        항공사 규정 누락
                      </span>
                    )}
                  </div>
                </div>

                <p className="rounded-lg bg-[var(--surface-boarding)] p-3 text-xs leading-relaxed text-[var(--ink-primary)]">
                  &ldquo;{excerpt}&rdquo;
                </p>

                {matched.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-[var(--ink-muted)]">카탈로그 실측 대조 모델</p>
                    {matched.map(({ spec, entitySlug }) => {
                      const keRes = evaluateLuggage(spec, koreanAir);
                      const mmRes = evaluateLuggage(spec, peach);
                      return (
                        <div
                          key={spec.key}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--line-boarding)] px-2.5 py-2 text-xs"
                        >
                          <Link href={`/m/${spec.key}`} className="font-bold underline underline-offset-2">
                            {spec.nameKo}
                          </Link>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10px] font-bold">
                            <span
                              className={`rounded px-1.5 py-0.5 ${
                                keRes.sizeVerdict === 'PASS'
                                  ? 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                                  : keRes.sizeVerdict === 'WARN_SIDE_ONLY'
                                    ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                                    : 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                              }`}
                            >
                              대한항공 {keRes.sizeVerdict === 'PASS' ? '통과' : keRes.sizeVerdict === 'WARN_SIDE_ONLY' ? '주의' : '초과'}
                            </span>
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-800">
                              피치 옷 {mmRes.remainingClothesKg.toFixed(1)}kg
                            </span>
                            <a
                              href={genrankEntityUrl(entitySlug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[var(--ink-muted)]"
                            >
                              ↗
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {resp.citations.length > 0 && (
                <div className="mt-3 border-t border-[var(--line-boarding)] pt-2 text-[11px] text-[var(--ink-muted)]">
                  인용 출처 {resp.citations.length}건 ·{' '}
                  <a
                    href={resp.citations[0].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {resp.citations[0].title || '첫 번째 출처 열기'} ↗
                  </a>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
