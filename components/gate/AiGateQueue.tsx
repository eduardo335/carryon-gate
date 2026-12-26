'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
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
    <section className="boarding-card p-4 sm:p-5" aria-labelledby="ai-queue-heading">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="ai-queue-heading" className="text-lg font-extrabold tracking-tight sm:text-xl">
            6개 AI 답변 원문별 {airline.nameKo} 규격 대조 ({measurementWeek}주)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            제조사 사양이 확정된 SKU만 통과/초과 판정하며, 계열명·미확정 사양은 별도 표시합니다.
          </p>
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
                : 'border-[var(--line-boarding)] bg-white text-[var(--ink-primary)]'
            }`}
          >
            규격 초과만 보기
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--surface-steel)] bg-[var(--surface-boarding)] p-6 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            조건에 맞는 AI 추천 기록이 없습니다.
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            검색어를 지우거나 &lsquo;규격 초과만 보기&rsquo; 필터를 해제해 보세요.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOnlyFail(false);
            }}
            className="touch-target mt-3 rounded-lg bg-[var(--surface-steel)] px-4 py-2 text-xs font-bold text-[var(--accent-aviation)]"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={`${item.modelId}-${item.weekStart}`}
              className="flex flex-col justify-between rounded-xl border border-[var(--surface-steel)] bg-[var(--surface-boarding)] p-3.5"
            >
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-black text-[var(--surface-steel)]">
                    {formatSurfaceLabel(item.surface)}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {!item.hasWheelHandleNote && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                        외경 기준 누락
                      </span>
                    )}
                    {!item.hasSpecificAirlineLimit && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-900">
                        {item.hasAirlineCheckAdvice ? '구체 수치 없음' : '항공사 규정 누락'}
                      </span>
                    )}
                  </div>
                </div>

                {item.matchedModels.length > 0 && (
                  <ul className="mb-2 space-y-1.5">
                    {item.matchedModels.map(({ spec, test, entitySlug }) => {
                      const badge =
                        test.sizeVerdict === 'FAIL_OVERSIZE'
                          ? { text: '규격 초과', cls: 'bg-[var(--status-fail)] text-white' }
                          : test.sizeVerdict === 'PASS_WITH_ADVISORY'
                            ? { text: '합산 통과(주의)', cls: 'bg-[var(--status-warn)] text-white' }
                            : { text: '규격 통과', cls: 'bg-[var(--status-pass)] text-white' };

                      return (
                        <li
                          key={spec.key}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--line-boarding)] bg-white px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectModel(spec.key)}
                              className="min-h-[32px] text-left text-xs font-bold text-[var(--ink-primary)] underline decoration-zinc-300 underline-offset-2 hover:text-[var(--status-fail)]"
                            >
                              {spec.nameKo}
                            </button>
                            <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                              {spec.hCm}×{spec.wCm}×{spec.dCm}cm · {spec.weightKg}kg
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${badge.cls}`}>
                              {badge.text}
                            </span>
                            <a
                              href={genrankEntityUrl(entitySlug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded border border-[var(--line-boarding)] text-[10px] font-medium text-[var(--ink-muted)] hover:border-[var(--surface-steel)]"
                              aria-label={`${spec.nameKo} GenRank 페이지 열기`}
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
                  <div className="mb-2 rounded-lg border border-dashed border-zinc-300 bg-white px-2.5 py-2 text-[11px] text-[var(--ink-muted)]">
                    <span className="font-bold text-zinc-700">
                      {item.matchedModels.length === 0 ? '사양 확인·품번 미특정: ' : '별도 보류: '}
                    </span>
                    {item.unresolvedEntities.map((u) => u.entityName).join(', ')}
                  </div>
                )}

                {item.matchedModels.length === 0 && item.unresolvedEntities.length === 0 && (
                  <p className="mb-2 rounded-lg border border-dashed border-zinc-300 bg-white px-2.5 py-2 text-xs text-[var(--ink-muted)]">
                    일반 가이드·카탈로그 외 언급 응답
                  </p>
                )}

                <p className="line-clamp-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                  &ldquo;{item.rawExcerpt}&rdquo;
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--line-boarding)] pt-2 text-[11px]">
                <a
                  href={item.genrankQuestionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[32px] items-center font-semibold text-[var(--surface-steel)] underline underline-offset-2"
                >
                  GenRank 질문 원문 ↗
                </a>
                {item.matchedModels[0] && (
                  <Link
                    href={`/m/${item.matchedModels[0].spec.key}`}
                    className="inline-flex min-h-[32px] items-center font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    9개 항공사표 →
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
