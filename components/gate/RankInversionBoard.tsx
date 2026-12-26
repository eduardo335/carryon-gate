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
  const topRows = rows.slice(0, 10);

  return (
    <section className="boarding-card p-4 sm:p-5" aria-labelledby="inversion-heading">
      <div className="mb-3">
        <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          STAGE 04 · AI RANK vs AIRLINE FIT INVERSION
        </p>
        <h2 id="inversion-heading" className="text-lg font-extrabold tracking-tight sm:text-xl">
          AI 언급 순위 vs {airline.nameKo} 실제 통과·옷 무게 순위 역전
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          8주 동안 AI가 자주 권한 상위 캐리어와, 실제 철제틀 통과 및 빈 가방 무게 차감 후 남는 옷 무게 순위를 비교했습니다.
        </p>
      </div>

      <div className="space-y-2">
        {topRows.map((row) => {
          const isPass = row.test.sizeVerdict === 'PASS';
          const isWarn = row.test.sizeVerdict === 'WARN_SIDE_ONLY';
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
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-steel)] font-mono-num text-xs font-bold text-[var(--accent-aviation)]">
                  {row.fitRank}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectModel(row.spec.key)}
                      className="truncate text-left text-sm font-bold text-[var(--ink-primary)] hover:underline"
                    >
                      {row.spec.nameKo}
                    </button>
                    <span className={`font-mono-num text-[11px] font-bold ${deltaColor}`}>
                      {deltaLabel}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    AI 언급 #{row.mentionRank} ({row.mentions8w}회) · {row.spec.hCm}×{row.spec.wCm}×{row.spec.dCm}cm · 빈 {row.spec.weightKg}kg
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <span
                  className={`rounded px-2 py-1 font-mono-num text-[11px] font-bold ${
                    isPass
                      ? 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                      : isWarn
                        ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                        : 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                  }`}
                >
                  {isPass ? '규격 통과' : isWarn ? '두께 주의' : '위탁 전환'}
                </span>
                <span className="rounded border border-[var(--line-boarding)] bg-white px-2 py-1 font-mono-num text-[11px] font-bold">
                  옷 {row.test.remainingClothesKg.toFixed(1)}kg 가능
                </span>
                <Link
                  href={`/m/${row.spec.key}`}
                  className="text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-2 hover:text-[var(--ink-primary)]"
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
