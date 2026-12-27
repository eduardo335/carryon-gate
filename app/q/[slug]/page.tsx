import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DataStateNotice } from '@/components/ui/DataStateNotice';
import { AIRLINE_MAP } from '@/lib/catalog/airlines';
import { evaluateLuggage } from '@/lib/engine/gate-sizer';
import {
  classifyEntityMatch,
  extractCleanExcerpt,
  hasAirlineCheckAdvice,
  hasSpecificAirlineWithLimit,
  hasWheelHandleNotice,
  matchCatalogModelsInResponse,
} from '@/lib/engine/luggage-analyzer';
import { loadEditionResult } from '@/lib/storage/blob-loader';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import { CATEGORY_SLUG, genrankEntityUrl, genrankQuestionUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const loadRes = await loadEditionResult();
  const q = loadRes.status === 'ok' ? loadRes.bundle.questions.find((item) => item.slug === slug) : null;
  if (!q) {
    return { title: '질문을 찾을 수 없습니다', robots: { index: false, follow: false } };
  }
  return {
    title: `${q.text} — AI 추천 캐리어 검증`,
    description: `"${q.text}" 질문의 ${q.weekStart}주 AI 응답 ${q.responses.length}건에서 추천된 캐리어와 외경·항공사 규정 안내 여부를 대한항공·제주항공 기준으로 대조했습니다.`,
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
  const loadRes = await loadEditionResult();

  if (loadRes.status === 'error') {
    return (
      <DataStateNotice
        variant="error"
        title="질문 응답 데이터를 불러오는 중 오류가 발생했습니다"
        description={loadRes.reason}
        retryHref={`/q/${slug}`}
      />
    );
  }
  if (loadRes.status === 'empty') {
    return (
      <DataStateNotice
        variant="empty"
        title="표시할 질문 응답 데이터가 비어 있습니다"
        description={loadRes.reason}
        retryHref={`/c/${CATEGORY_SLUG}`}
        actionLabel="카테고리 목록으로"
      />
    );
  }

  const question = loadRes.bundle.questions.find((item) => item.slug === slug);
  if (!question) notFound();

  const koreanAir = AIRLINE_MAP['korean-air'];
  const jejuAir = AIRLINE_MAP['jeju-air'];

  return (
    <div className="space-y-6">
      <div className="space-y-2 border-b-2 border-[var(--surface-steel)] pb-4">
        <Link href={`/c/${CATEGORY_SLUG}`} className="touch-target inline-flex items-center text-xs font-bold text-[var(--ink-muted)] hover:underline">
          ← 여행가방 질문 목록으로 돌아가기
        </Link>
        <h1 className="text-2xl font-black sm:text-3xl">{question.text}</h1>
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

      <div className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
        {question.responses.map((resp) => {
          const matched = matchCatalogModelsInResponse(resp);
          const unresolved = resp.entities
            .map((e) => ({ name: e.name, cls: classifyEntityMatch(e) }))
            .filter((x) => x.cls.status === 'ambiguous_sku' || x.cls.status === 'unverified_spec');
          const wheelOk = hasWheelHandleNotice(resp.responseText);
          const checkAdvice = hasAirlineCheckAdvice(resp.responseText);
          const specificLimit = hasSpecificAirlineWithLimit(resp.responseText);
          const excerpt = extractCleanExcerpt(
            resp.responseText,
            matched.flatMap((m) => m.spec.aliases),
            240,
          );

          return (
            <article
              key={`${resp.modelId}-${resp.weekStart}`}
              className="grid grid-cols-1 gap-3 px-4 py-4 md:grid-cols-[170px_1fr] md:gap-5"
            >
              <div className="space-y-1.5">
                <h2 className="text-base font-extrabold">{formatSurfaceLabel(resp.surface)}</h2>
                <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                  {!wheelOk && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                      외경 기준 누락
                    </span>
                  )}
                  {!specificLimit && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-900">
                      {checkAdvice ? '구체 항공사 수치 없음' : '항공사 규정 미언급'}
                    </span>
                  )}
                </div>
                {resp.citations.length > 0 && (
                  <a
                    href={resp.citations[0].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[11px] text-[var(--ink-muted)] underline"
                  >
                    출처 {resp.citations.length}건 중 첫 링크 ↗
                  </a>
                )}
              </div>

              <div className="space-y-2">
                <p className="border-l-2 border-[var(--accent-aviation)] pl-3 text-xs leading-relaxed text-[var(--ink-primary)]">
                  &ldquo;{excerpt}&rdquo;
                </p>

                {matched.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {matched.map(({ spec, entitySlug }) => {
                      const keRes = evaluateLuggage(spec, koreanAir);
                      const jjRes = evaluateLuggage(spec, jejuAir);
                      return (
                        <div
                          key={spec.key}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <Link href={`/m/${spec.key}`} className="font-bold underline underline-offset-2">
                            {spec.nameKo}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] font-bold">
                            <span
                              className={
                                keRes.sizeVerdict === 'PASS'
                                  ? 'text-[var(--status-pass)]'
                                  : keRes.sizeVerdict === 'PASS_WITH_ADVISORY'
                                    ? 'text-[var(--status-warn)]'
                                    : 'text-[var(--status-fail)]'
                              }
                            >
                              대한항공 {keRes.sizeVerdict === 'PASS' ? '통과' : keRes.sizeVerdict === 'PASS_WITH_ADVISORY' ? '합산통과' : '초과'}
                            </span>
                            <span
                              className={
                                jjRes.sizeVerdict === 'PASS'
                                  ? 'text-[var(--status-pass)]'
                                  : 'text-[var(--status-fail)]'
                              }
                            >
                              제주 {jjRes.sizeVerdict === 'PASS' ? '통과' : '초과'}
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

                {unresolved.length > 0 && (
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    <strong>사양 확인/품번 미특정 {unresolved.length}건: </strong>
                    {unresolved.map((u) => u.name).join(', ')}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
