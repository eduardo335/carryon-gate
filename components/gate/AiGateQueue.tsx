'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { DataStateNotice } from '@/components/ui/DataStateNotice';
import type { AiGateLineupItem, AirlineRule } from '@/lib/types';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import { genrankEntityUrl } from '@/lib/utils/urls';

interface AiGateQueueProps {
  items: AiGateLineupItem[];
  airline: AirlineRule;
  measurementWeek: string;
  onSelectModel: (modelKey: string) => void;
}

export function AiGateQueue({
  items,
  airline,
  measurementWeek,
  onSelectModel,
}: AiGateQueueProps) {
  const [query, setQuery] = useState('');
  const [onlyFail, setOnlyFail] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (onlyFail) {
        const hasFail = item.matchedModels.some((m) => m.test.sizeVerdict === 'FAIL_OVERSIZE');
        if (!hasFail) return false;
      }
      if (!q) return true;
      return (
        formatSurfaceLabel(item.surface).toLowerCase().includes(q) ||
        item.surface.toLowerCase().includes(q) ||
        item.rawExcerpt.toLowerCase().includes(q) ||
        item.matchedModels.some(
          (m) =>
            m.spec.nameKo.toLowerCase().includes(q) ||
            m.spec.brandKo.toLowerCase().includes(q),
        ) ||
        item.unresolvedEntities.some((u) => u.entityName.toLowerCase().includes(q))
      );
    });
  }, [items, query, onlyFail]);

  return (
    <section
      className="border-t-2 border-[var(--surface-steel)] pt-5"
      aria-labelledby="ai-queue-heading"
    >
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            INSPECTION LEDGER · {measurementWeek}
          </p>
          <h2 id="ai-queue-heading" className="text-lg font-black tracking-tight sm:text-xl">
            6개 AI 답변 원문별 {airline.nameKo} 검수 대장
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="AI명·캐리어 검색"
            aria-label="AI명 또는 캐리어 검색"
            className="touch-target w-44 rounded-lg border border-[var(--surface-steel)] bg-white px-3 text-xs font-medium"
          />
          <button
            type="button"
            onClick={() => setOnlyFail((v) => !v)}
            className={`touch-target rounded-lg border px-3 text-xs font-bold ${
              onlyFail
                ? 'border-[var(--status-fail)] bg-[var(--status-fail)] text-white'
                : 'border-[var(--surface-steel)] bg-white text-[var(--ink-primary)]'
            }`}
          >
            규격 초과만 보기
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <DataStateNotice
          variant="empty"
          compact
          title="조건에 맞는 AI 추천 기록이 없습니다"
          description="검색어를 지우거나 '규격 초과만 보기' 필터를 해제하면 전체 응답 대장이 다시 표시됩니다."
          actionLabel="필터 초기화"
          onRetry={() => {
            setQuery('');
            setOnlyFail(false);
          }}
        />
      ) : (
        <div className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] bg-[var(--surface-card)]">
          {filtered.map((item) => (
            <article
              key={`${item.modelId}-${item.weekStart}`}
              className="grid grid-cols-1 gap-3 px-4 py-4 md:grid-cols-[170px_1fr] md:gap-5"
            >
              {/* Left Column: AI Surface + Missing Flags */}
              <div className="space-y-1.5">
                <div className="text-sm font-black text-[var(--surface-steel)]">
                  {formatSurfaceLabel(item.surface)}
                </div>
                <div className="flex flex-wrap gap-1 font-mono-num text-[10px] font-bold">
                  {!item.hasWheelHandleNote && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-950">
                      외경 기준 누락
                    </span>
                  )}
                  {!item.hasSpecificAirlineLimit && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-900">
                      {item.hasAirlineCheckAdvice ? '항공사 수치 없음' : '규정 미언급'}
                    </span>
                  )}
                  {item.hasWheelHandleNote && item.hasSpecificAirlineLimit && (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900">
                      기준·수치 명시
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
                  <a
                    href={item.genrankQuestionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--surface-steel)] underline underline-offset-2"
                  >
                    GenRank 원문 ↗
                  </a>
                </div>
              </div>

              {/* Right Column: Verdicts + Excerpt */}
              <div className="space-y-2">
                {item.matchedModels.length > 0 && (
                  <ul className="space-y-1.5">
                    {item.matchedModels.map(({ spec, test, entitySlug }) => {
                      const badge =
                        test.sizeVerdict === 'FAIL_OVERSIZE'
                          ? { text: '규격 초과', cls: 'text-[var(--status-fail)]' }
                          : test.sizeVerdict === 'PASS_WITH_ADVISORY'
                            ? { text: '합산 통과(주의)', cls: 'text-[var(--status-warn)]' }
                            : { text: '규격 통과', cls: 'text-[var(--status-pass)]' };

                      return (
                        <li
                          key={spec.key}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectModel(spec.key)}
                              className="min-h-[32px] font-extrabold text-[var(--ink-primary)] underline decoration-zinc-400 underline-offset-2 hover:text-[var(--status-fail)]"
                            >
                              {spec.nameKo}
                            </button>
                            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                              {spec.hCm}×{spec.wCm}×{spec.dCm}cm · {spec.weightKg}kg
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono-num text-[11px] font-bold">
                            <span className={badge.cls}>{badge.text}</span>
                            <Link
                              href={`/m/${spec.key}`}
                              className="text-[var(--ink-muted)] underline underline-offset-2 hover:text-[var(--ink-primary)]"
                            >
                              표
                            </Link>
                            <a
                              href={genrankEntityUrl(entitySlug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[var(--ink-muted)]"
                              aria-label={`${spec.nameKo} GenRank 제품 페이지`}
                            >
                              ↗
                            </a>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {item.unresolvedEntities.length > 0 && (
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    <strong className="text-zinc-700">
                      {item.matchedModels.length === 0 ? '품번·사양 확인 필요: ' : '분리 보류: '}
                    </strong>
                    {item.unresolvedEntities.map((u) => u.entityName).join(', ')}
                  </p>
                )}

                {item.matchedModels.length === 0 && item.unresolvedEntities.length === 0 && (
                  <p className="text-xs text-[var(--ink-muted)]">
                    일반 가이드·카탈로그 외 언급 응답
                  </p>
                )}

                <p className="border-l-2 border-[var(--accent-aviation)] pl-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                  &ldquo;{item.rawExcerpt}&rdquo;
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
