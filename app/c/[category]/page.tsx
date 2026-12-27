import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DataStateNotice } from '@/components/ui/DataStateNotice';
import { loadEditionResult } from '@/lib/storage/blob-loader';
import { CATEGORY_SLUG, genrankCategoryUrl, genrankEntityUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  if (category !== CATEGORY_SLUG) {
    return { title: '카테고리를 찾을 수 없습니다', robots: { index: false, follow: false } };
  }
  const title = '여행가방·캐리어 카테고리 질문 모음 & 4주 매트릭스';
  const description =
    'GenRank.com 한국어 여행가방·캐리어 카테고리의 활성 질문 목록과 최근 4주 AI 언급 빈도 매트릭스를 항공사 공식 규정 검증으로 연결합니다.';
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/c/${CATEGORY_SLUG}` },
    openGraph: {
      title,
      images: [{ url: ogImageUrl({ type: 'category' }), width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function CategoryPage({ params }: { params: Params }) {
  const { category } = await params;
  if (category !== CATEGORY_SLUG) {
    notFound();
  }

  const loadRes = await loadEditionResult();
  const bundle = loadRes.status === 'ok' ? loadRes.bundle : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2 border-b-2 border-[var(--surface-steel)] pb-4">
        <p className="font-mono-num text-xs font-bold uppercase text-[var(--ink-muted)]">
          GENRANK CATEGORY · {CATEGORY_SLUG}
        </p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
          여행가방·캐리어 한국어 질문 {bundle?.questions.length ?? 0}선 &amp; 4주 매트릭스
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          측정 주: {bundle?.measurementWeek ?? '확인 중'} ·{' '}
          <a
            href={genrankCategoryUrl(CATEGORY_SLUG)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[var(--surface-steel)] underline underline-offset-2"
          >
            출처: GenRank.com 카테고리 원문 ↗
          </a>
        </p>
      </div>

      {loadRes.status === 'error' ? (
        <DataStateNotice
          variant="error"
          title="카테고리 데이터를 불러오는 중 오류가 발생했습니다"
          description={loadRes.reason}
          retryHref={`/c/${CATEGORY_SLUG}`}
        />
      ) : loadRes.status === 'empty' || !bundle ? (
        <DataStateNotice
          variant="empty"
          title="표시할 카테고리 질문이 비어 있습니다"
          description={loadRes.status === 'empty' ? loadRes.reason : '저장된 측정 번들을 확인해 주세요.'}
          retryHref={`/c/${CATEGORY_SLUG}`}
        />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-black">카테고리 내 전체 질문</h2>
            <ul className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
              {bundle.questions.map((q) => (
                <li key={q.slug}>
                  <Link
                    href={`/q/${q.slug}`}
                    className="flex flex-col gap-1 px-4 py-3.5 hover:bg-[#faf8f2] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="text-sm font-bold text-[var(--ink-primary)]">{q.text}</span>
                    <span className="shrink-0 font-mono-num text-[11px] text-[var(--ink-muted)]">
                      응답 {q.responses.length}건 · {q.weekStart} · <strong className="text-[var(--surface-steel)]">열기 →</strong>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-black">4주 카테고리 언급 상위 엔티티</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                집계 주차: {bundle.matrix.weeks.join(', ') || bundle.measurementWeek}
              </p>
            </div>
            <ol className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
              {bundle.matrix.rows.slice(0, 15).map((row, idx) => (
                <li
                  key={row.entityId || row.entitySlug}
                  className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-block w-6 font-mono-num text-xs font-bold text-[var(--ink-muted)]">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-bold">{row.entityName}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono-num text-xs">
                    <span className="font-bold">
                      {row.totalMentions} / {row.totalTrials} 언급
                    </span>
                    {row.entitySlug && (
                      <a
                        href={genrankEntityUrl(row.entitySlug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--ink-muted)] underline underline-offset-2 hover:text-[var(--ink-primary)]"
                      >
                        GenRank ↗
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
