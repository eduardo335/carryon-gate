import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import { evaluateAllAirlinesForModel } from '@/lib/engine/gate-sizer';
import { checkSharePath, genrankEntityUrl, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type Params = Promise<{ key: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { key } = await params;
  const spec = getLuggageByKey(key);
  if (!spec) {
    return { title: '캐리어를 찾을 수 없습니다', robots: { index: false, follow: false } };
  }
  const title = `${spec.nameKo} — 9개 항공사 공식 규정 성적표`;
  return {
    title,
    alternates: { canonical: `${SITE_URL}/m/${spec.key}` },
    openGraph: {
      title,
      images: [
        {
          url: ogImageUrl({ type: 'model', model: spec.key }),
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
  };
}

export default async function ModelDetailPage({ params }: { params: Params }) {
  const { key } = await params;
  const spec = getLuggageByKey(key);
  if (!spec) notFound();

  const summary = evaluateAllAirlinesForModel(spec, { personalItemKg: 2.0, packedKg: 0 });
  const expandedSummary = spec.expandedDCm
    ? evaluateAllAirlinesForModel(spec, { expanded: true, personalItemKg: 2.0, packedKg: 0 })
    : null;

  return (
    <div className="space-y-6">
      <div className="boarding-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-xs font-bold text-[var(--ink-muted)]">
              {spec.brandKo} · 제조사 공개 사양 확인일 {spec.specCheckedAt}
            </p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">{spec.nameKo}</h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">{spec.nameEn}</p>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-3xl font-extrabold text-[var(--surface-steel)]">
              {summary.passCount} / {summary.total}
            </div>
            <div className="text-xs font-bold text-[var(--ink-muted)]">공시 크기 기준 충족</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono-num text-xs">
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] text-[var(--ink-muted)]">외경(H×W×D)</div>
            <div className="mt-0.5 font-bold">
              {spec.hCm}×{spec.wCm}×{spec.dCm}cm
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] text-[var(--ink-muted)]">세 변 합</div>
            <div className="mt-0.5 font-bold">
              {(spec.hCm + spec.wCm + spec.dCm).toFixed(1)}cm
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] text-[var(--ink-muted)]">빈 가방 무게</div>
            <div className="mt-0.5 font-bold">{spec.weightKg.toFixed(2)}kg</div>
          </div>
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] text-[var(--ink-muted)]">확장 시 두께</div>
            <div className="mt-0.5 font-bold">
              {spec.expandedDCm
                ? `${spec.expandedIsApprox ? '약 ' : ''}${spec.expandedDCm}cm (${expandedSummary?.passCount}/${expandedSummary?.total})`
                : '비확장'}
            </div>
          </div>
        </div>

        <p className="mt-4 text-sm text-[var(--ink-primary)]">{spec.specNote}</p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          <Link
            href={checkSharePath({ airline: 'korean-air', model: spec.key, personal: 2.0, packed: 0 })}
            className="touch-target inline-flex items-center rounded-lg border-2 border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-4 py-2 text-[var(--surface-steel)]"
          >
            탑승구 철제틀에서 직접 시험하기 →
          </Link>
          <a
            href={spec.officialSpecUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target inline-flex items-center rounded-lg border border-[var(--surface-steel)] bg-white px-4 py-2"
          >
            제조사 공식 사양 ↗
          </a>
          <a
            href={genrankEntityUrl(spec.genrankPrimarySlug)}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target inline-flex items-center rounded-lg border border-[var(--line-boarding)] bg-white px-4 py-2 text-[var(--ink-muted)]"
          >
            GenRank 제품 페이지 ↗
          </a>
        </div>
      </div>

      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-extrabold">
          9개 항공사별 공시 규정 성적표 (노트북 백팩 2.0kg 합산 가정)
        </h2>
        <div className="space-y-2">
          {summary.results.map(({ airline, test }) => {
            const isPass = test.sizeVerdict === 'PASS';
            const isAdv = test.sizeVerdict === 'PASS_WITH_ADVISORY';
            return (
              <div
                key={airline.code}
                className="flex flex-col gap-2 rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[var(--surface-steel)] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[var(--accent-aviation)]">
                      {airline.iata}
                    </span>
                    <Link href={`/airlines/${airline.code}`} className="text-sm font-bold hover:underline">
                      {airline.nameKo}
                    </Link>
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {airline.ruleMode === 'sum_only'
                        ? `합 ${airline.maxSumCm}cm · ${airline.maxWeightKg}kg`
                        : `${airline.maxH}×${airline.maxW}×${airline.maxD}cm · ${airline.maxWeightKg}kg`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{test.sizeReason}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2 font-mono-num text-xs font-bold">
                  <span className="rounded border border-[var(--line-boarding)] bg-white px-2.5 py-1">
                    옷 {test.remainingClothesKg.toFixed(1)}kg
                  </span>
                  <span
                    className={`rounded px-2.5 py-1 ${
                      isPass
                        ? 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                        : isAdv
                          ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                          : 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                    }`}
                  >
                    {isPass ? '규격 통과' : isAdv ? '합산 통과(주의)' : '규격 초과'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
