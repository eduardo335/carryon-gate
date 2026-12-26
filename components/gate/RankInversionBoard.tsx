'use client';

import Link from 'next/link';
import type { AirlineRule, RankInversionRow } from '@/lib/types';

interface RankInversionBoardProps {
  rows: RankInversionRow[];
  airline: AirlineRule;
  onSelectModel: (modelKey: string) => void;
}

export function RankInversionBoard({
  rows,
  airline,
  onSelectModel,
}: RankInversionBoardProps) {
  if (rows.length === 0) return null;
  const topRows = rows.slice(0, 10);

  return (
    <section className="boarding-card p-4 sm:p-5" aria-labelledby="inversion-heading">
      <div className="mb-3">
        <h2 id="inversion-heading" className="text-lg font-extrabold tracking-tight sm:text-xl">
          8주 확정 SKU 언급 순위 vs {airline.nameKo} 통과·옷 무게 순위
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          GenRank 공식 브랜드 순위가 아닌, 제조사 공식 사양과 1:1 연결된 14개 SKU의 8주 언급 빈도 대비 실제 공시 통과·남은 옷 무게 순위입니다.
        </p>
      </div>

      <div className="space-y-2">
        {topRows.map((row) => {
          const isPass = row.test.sizeVerdict === 'PASS';
          const isAdv = row.test.sizeVerdict === 'PASS_WITH_ADVISORY';
          const deltaLabel =
            row.rankDelta > 0
              ? `▲ +${row.rankDelta}`
              : row.rankDelta < 0
                ? `▼ ${row.rankDelta}`
                : '—';
          const deltaColor =
            row.rankDelta > 0
              ? 'text-[var(--status-pass)]'
              : row.rankDelta < 0
                ? 'text-[var(--status-fail)]'
                : 'text-[var(--ink-muted)]';

          return (
            <div
              key={row.spec.key}
              className="flex flex-col gap-2 rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-steel)] font-mono-num text-xs font-bold text-[var(--accent-aviation)]">
                  {row.fitRank}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectModel(row.spec.key)}
                      className="min-h-[32px] truncate text-left text-sm font-bold text-[var(--ink-primary)] hover:underline"
                    >
                      {row.spec.nameKo}
                    </button>
                    <span className={`font-mono-num text-[11px] font-bold ${deltaColor}`}>
                      {deltaLabel}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    카탈로그 언급 #{row.mentionRank} ({row.mentions8w}회) · {row.spec.hCm}×{row.spec.wCm}×{row.spec.dCm}cm · 빈 {row.spec.weightKg}kg
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <span
                  className={`rounded px-2 py-1 font-mono-num text-[11px] font-bold ${
                    isPass
                      ? 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                      : isAdv
                        ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                        : 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                  }`}
                >
                  {isPass ? '규격 통과' : isAdv ? '합산 통과(주의)' : '규격 초과'}
                </span>
                <span className="rounded border border-[var(--line-boarding)] bg-white px-2 py-1 font-mono-num text-[11px] font-bold">
                  옷 {row.test.remainingClothesKg.toFixed(1)}kg
                </span>
                <Link
                  href={`/m/${row.spec.key}`}
                  className="inline-flex min-h-[32px] items-center px-1 text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-2 hover:text-[var(--ink-primary)]"
                >
                  상세
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
