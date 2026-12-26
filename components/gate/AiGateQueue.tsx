'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { AiGateLineupItem, AirlineRule } from '@/lib/types';
import { genrankEntityUrl } from '@/lib/utils/urls';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';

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
        item.surface.toLowerCase().includes(q) ||
        item.rawExcerpt.toLowerCase().includes(q) ||
        item.matchedModels.some(
          (m) =>
            m.spec.nameKo.toLowerCase().includes(q) ||
            m.spec.brandKo.toLowerCase().includes(q),
        )
      );
    });
  }, [items, query, onlyFail]);

  return (
    <section className="boarding-card p-4 sm:p-5" aria-labelledby="ai-queue-heading">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            STAGE 03 · 6-AI BOARDING GATE QUEUE · {measurementWeek}주 실측
          </p>
          <h2 id="ai-queue-heading" className="text-lg font-extrabold tracking-tight sm:text-xl">
            6개 AI가 추천한 캐리어, {airline.nameKo} 탑승구 줄 세우기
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
                : 'border-[var(--line-boarding)] bg-white text-[var(--ink-primary)]'
            }`}
          >
            위탁 전환만 보기
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--surface-steel)] bg-[var(--surface-boarding)] p-6 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            조건에 맞는 AI 추천 기록이 없습니다.
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            검색어를 지우거나 &lsquo;위탁 전환만 보기&rsquo; 필터를 해제해 보세요.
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
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[var(--surface-steel)]">
                    {formatSurfaceLabel(item.surface)}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {!item.hasWheelHandleNote && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                        바퀴·손잡이 미언급
                      </span>
                    )}
                    {!item.hasAirlineRuleNote && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-900">
                        항공사 규정 미언급
                      </span>
                    )}
                  </div>
                </div>

                {item.matchedModels.length > 0 ? (
                  <ul className="mb-2.5 space-y-1.5">
                    {item.matchedModels.map(({ spec, test, entitySlug }) => {
                      const badge =
                        test.sizeVerdict === 'FAIL_OVERSIZE'
                          ? { text: '위탁 전환', cls: 'bg-[var(--status-fail)] text-white' }
                          : test.sizeVerdict === 'WARN_SIDE_ONLY'
                            ? { text: '두께 주의', cls: 'bg-[var(--status-warn)] text-white' }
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
                              className="text-left text-xs font-bold text-[var(--ink-primary)] underline decoration-zinc-300 underline-offset-2 hover:text-[var(--status-fail)]"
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
                              className="rounded border border-[var(--line-boarding)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-muted)] hover:border-[var(--surface-steel)]"
                              aria-label={`${spec.nameKo} GenRank 페이지 열기`}
                            >
                              ↗
                            </a>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mb-2 rounded-lg border border-dashed border-zinc-300 bg-white px-2.5 py-2 text-xs text-[var(--ink-muted)]">
                    카탈로그 외 모델·브랜드 추천 응답 (원문 확인 필요)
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
                  className="font-semibold text-[var(--surface-steel)] underline underline-offset-2"
                >
                  GenRank 질문 원문 ↗
                </a>
                {item.matchedModels[0] && (
                  <Link
                    href={`/m/${item.matchedModels[0].spec.key}`}
                    className="font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    10개 항공사 성적표 →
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
