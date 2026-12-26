import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AIRLINES, getAirlineByCode } from '@/lib/catalog/airlines';
import { LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import { evaluateLuggage } from '@/lib/engine/gate-sizer';
import { checkSharePath, ogImageUrl, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

type Params = Promise<{ code: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { code } = await params;
  if (code === 'tway' || code === 'asiana') {
    return { title: '항공사 규정 이동 중' };
  }
  const airline = getAirlineByCode(code);
  if (!airline) {
    return { title: '항공사를 찾을 수 없습니다', robots: { index: false, follow: false } };
  }
  const title = `${airline.nameKo} 기내 수하물 규정 & 사양 확인 캐리어 ${LUGGAGE_CATALOG.length}종 통과표`;
  return {
    title,
    alternates: { canonical: `${SITE_URL}/airlines/${airline.code}` },
    openGraph: {
      title,
      images: [
        {
          url: ogImageUrl({ type: 'airline', airline: airline.code }),
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
  };
}

export default async function AirlineDetailPage({ params }: { params: Params }) {
  const { code } = await params;
  if (code === 'tway') redirect('/airlines/trinity');
  if (code === 'asiana') redirect('/airlines/korean-air');

  const airline = getAirlineByCode(code);
  if (!airline) notFound();

  const evaluations = LUGGAGE_CATALOG.map((spec) => ({
    spec,
    test: evaluateLuggage(spec, airline, { personalItemKg: 2.0, packedKg: 0 }),
  })).sort((a, b) => {
    const score = (v: string) => (v === 'PASS' ? 3 : v === 'PASS_WITH_ADVISORY' ? 2 : 1);
    const diff = score(b.test.sizeVerdict) - score(a.test.sizeVerdict);
    if (diff !== 0) return diff;
    return b.test.remainingClothesGrams - a.test.remainingClothesGrams;
  });

  const passCount = evaluations.filter(
    (e) => e.test.sizeVerdict === 'PASS' || e.test.sizeVerdict === 'PASS_WITH_ADVISORY',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5">
        {AIRLINES.map((a) => (
          <Link
            key={a.code}
            href={`/airlines/${a.code}`}
            className={`touch-target inline-flex items-center rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
              a.code === airline.code
                ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-[var(--accent-aviation)]'
                : 'border-[var(--line-boarding)] bg-white hover:border-[var(--surface-steel)]'
            }`}
          >
            {a.nameKo}
          </Link>
        ))}
      </div>

      <section className="boarding-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-xs font-bold text-[var(--ink-muted)]">
              {airline.iata} · {airline.category} · 규정 확인일 {airline.ruleCheckedAt}
            </p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">
              {airline.nameKo} 기내 수하물 규정
            </h1>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-3xl font-extrabold">
              {passCount} / {evaluations.length}
            </div>
            <div className="text-xs font-bold text-[var(--ink-muted)]">공시 크기 기준 충족</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] font-bold text-[var(--ink-muted)]">크기 규격</div>
            <div className="mt-1 font-mono-num font-bold">
              {airline.ruleMode === 'sum_only'
                ? `세 변 합 ${airline.maxSumCm}cm 이내`
                : airline.ruleMode === 'each_side_or_sum'
                  ? `합 ${airline.maxSumCm}cm 또는 ${airline.maxH}×${airline.maxW}×${airline.maxD}cm`
                  : airline.ruleMode === 'each_side_only'
                    ? `각 변 ${airline.maxH}×${airline.maxW}×${airline.maxD}cm`
                    : `${airline.maxH}×${airline.maxW}×${airline.maxD}cm · 합 ${airline.maxSumCm}cm`}
            </div>
            <div className="mt-1 text-[var(--ink-muted)]">{airline.sizeNote}</div>
          </div>
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] font-bold text-[var(--ink-muted)]">무게 한도</div>
            <div className="mt-1 font-mono-num font-bold">
              {airline.maxWeightKg}kg (보수 합산 기준)
            </div>
            <div className="mt-1 text-[var(--ink-muted)]">{airline.personalItemNote}</div>
          </div>
          <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3">
            <div className="text-[10px] font-bold text-[var(--ink-muted)]">초과 시 안내</div>
            <div className="mt-1 font-semibold text-[var(--status-fail)]">{airline.gateCheckFeeNote}</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          <a
            href={airline.officialRuleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target inline-flex items-center rounded-lg border-2 border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-4 py-2 text-[var(--surface-steel)]"
          >
            {airline.nameKo} 공식 규정 페이지 ↗
          </a>
          <Link
            href={`/?airline=${airline.code}`}
            className="touch-target inline-flex items-center rounded-lg border border-[var(--surface-steel)] bg-white px-4 py-2"
          >
            이 항공사 철제틀 열기 →
          </Link>
        </div>
      </section>

      <section className="boarding-card p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-extrabold">
          제조사 사양 확인 캐리어 {evaluations.length}종 대조 (노트북 백팩 2.0kg 가정)
        </h2>
        <div className="space-y-2">
          {evaluations.map(({ spec, test }) => {
            const isPass = test.sizeVerdict === 'PASS';
            const isAdv = test.sizeVerdict === 'PASS_WITH_ADVISORY';
            return (
              <div
                key={spec.key}
                className="flex flex-col gap-2 rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/m/${spec.key}`} className="text-sm font-bold hover:underline">
                      {spec.nameKo}
                    </Link>
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {spec.hCm}×{spec.wCm}×{spec.dCm}cm · 빈 {spec.weightKg}kg
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{test.sizeReason}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 font-mono-num text-xs font-bold">
                  <span className="rounded border border-[var(--line-boarding)] bg-white px-2 py-1">
                    옷 {test.remainingClothesKg.toFixed(1)}kg
                  </span>
                  <span
                    className={`rounded px-2 py-1 ${
                      isPass
                        ? 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                        : isAdv
                          ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                          : 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                    }`}
                  >
                    {isPass ? '규격 통과' : isAdv ? '합산 통과(주의)' : '규격 초과'}
                  </span>
                  <Link
                    href={checkSharePath({ airline: airline.code, model: spec.key, personal: 2.0, packed: 0 })}
                    className="touch-target inline-flex items-center px-1 text-[11px] underline underline-offset-2"
                  >
                    시험
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
