import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { CATEGORY_SLUG, genrankCategoryUrl, genrankEntityUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  if (category !== CATEGORY_SLUG) {
    return { title: '카테고리를 찾을 수 없습니다', robots: { index: false, follow: false } };
  }
  const title = '여행가방·캐리어 카테고리 질문 모음 & 4주 매트릭스';
  return {
    title,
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

  let bundle = null;
  try {
    bundle = await loadEditionBundle();
  } catch {
    bundle = null;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="font-mono-num text-xs font-bold uppercase text-[var(--ink-muted)]">
          GENRANK CATEGORY · {CATEGORY_SLUG}
        </p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
          여행가방·캐리어 한국어 질문 {bundle?.questions.length ?? 0}선 &amp; 4주 매트릭스
        </h1>
        <p className="text-sm text-[var(--ink-muted)]">
          측정 주: {bundle?.measurementWeek ?? '불러오는 중'} · 출처:{' '}
          <a
            href={genrankCategoryUrl(CATEGORY_SLUG)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[var(--surface-steel)] underline underline-offset-2"
          >
            GenRank.com 카테고리 원문 ↗
          </a>
        </p>
      </div>

      {!bundle ? (
        <div className="boarding-card p-6 text-center text-sm text-[var(--status-fail)]">
          저장소에서 카테고리 데이터를 불러오지 못했습니다. 잠시 후 다시 시도하세요.
        </div>
      ) : (
        <>
          <section className="boarding-card p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">카테고리 내 전체 질문</h2>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {bundle.questions.map((q) => (
                <Link
                  key={q.slug}
                  href={`/q/${q.slug}`}
                  className="flex flex-col justify-between rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3.5 transition hover:border-[var(--surface-steel)]"
                >
                  <div className="font-bold text-sm text-[var(--ink-primary)]">{q.text}</div>
                  <div className="mt-2 flex items-center justify-between font-mono-num text-[11px] text-[var(--ink-muted)]">
                    <span>응답 {q.responses.length}건 · {q.weekStart}</span>
                    <span className="font-bold text-[var(--surface-steel)]">열어 보기 →</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="boarding-card p-4 sm:p-5">
            <h2 className="mb-1 text-lg font-extrabold">4주 카테고리 언급 상위 엔티티</h2>
            <p className="mb-4 text-xs text-[var(--ink-muted)]">
              집계 주차: {bundle.matrix.weeks.join(', ') || bundle.measurementWeek}
            </p>
            <div className="space-y-2">
              {bundle.matrix.rows.slice(0, 15).map((row, idx) => (
                <div
                  key={row.entityId || row.entitySlug}
                  className="flex flex-col gap-1.5 rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-[var(--surface-steel)] font-mono-num text-xs font-bold text-[var(--accent-aviation)]">
                      {idx + 1}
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
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
