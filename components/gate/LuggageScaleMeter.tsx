'use client';

import { PACKING_ITEM_PRESETS, PERSONAL_ITEM_PRESETS } from '@/lib/catalog/luggage-catalog';
import type { AirlineRule, GateTestResult } from '@/lib/types';

interface LuggageScaleMeterProps {
  airline: AirlineRule;
  result: GateTestResult;
  personalKg: number;
  packedKg: number;
  returnDate: string;
  onChangePersonalKg: (kg: number) => void;
  onChangePackedKg: (kg: number) => void;
  onChangeReturnDate: (date: string) => void;
  onSaveBoardingPass: () => void;
  onDownloadCalendarReminder: () => void;
  savedPassNotice: string | null;
}

export function LuggageScaleMeter({
  airline,
  result,
  personalKg,
  packedKg,
  returnDate,
  onChangePersonalKg,
  onChangePackedKg,
  onChangeReturnDate,
  onSaveBoardingPass,
  onDownloadCalendarReminder,
  savedPassNotice,
}: LuggageScaleMeterProps) {
  const maxGauge = Math.max(12, airline.maxWeightKg + 4);
  const clampedKg = Math.min(maxGauge, Math.max(0, result.totalWeightKg));
  const angleDeg = -90 + (clampedKg / maxGauge) * 180;
  const limitAngleDeg = -90 + (airline.maxWeightKg / maxGauge) * 180;
  const limitRad = (limitAngleDeg * Math.PI) / 180;
  const limitX = 120 + Math.sin(limitRad) * 80;
  const limitY = 112 - Math.cos(limitRad) * 80;

  const isOver = result.weightVerdict === 'OVERWEIGHT';
  const isTight = result.weightVerdict === 'TIGHT';
  const statusColor = isOver ? '#C81E1E' : isTight ? '#B45309' : '#047857';

  const tshirtsLeft = Math.max(0, Math.floor(result.remainingClothesGrams / 180));
  const excessGrams = Math.max(0, -result.remainingAfterPackedGrams);
  const excessKgLabel = (excessGrams / 1000).toFixed(2).replace(/0$/, '');
  const denom = Math.max(result.maxWeightGrams, result.totalWeightGrams, 1);
  const emptyPct = (Math.round(result.emptyWeightKg * 1000) / denom) * 100;
  const personalPct = (Math.round(result.personalItemCountedKg * 1000) / denom) * 100;
  const packedPct = (Math.round(result.packedKg * 1000) / denom) * 100;
  const limitMarkerPct = (result.maxWeightGrams / denom) * 100;

  return (
    <section
      className="border-y-2 border-[var(--surface-steel)] bg-[var(--surface-card)] px-4 py-5 sm:rounded-2xl sm:border-2 sm:px-6"
      aria-labelledby="scale-heading"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-[var(--line-boarding)] pb-3">
        <div>
          <h2 id="scale-heading" className="text-lg font-black tracking-tight sm:text-xl">
            탑승구 저울 — 빈 가방 빼고 옷 몇 kg 남나?
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{airline.personalItemNote}</p>
        </div>
        <span className="font-mono-num text-xs font-extrabold text-[var(--surface-steel)]">
          한도 {airline.maxWeightKg}kg (보수 합산)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[248px_1fr] md:items-center">
        {/* Mechanical Scale Gauge */}
        <div className="flex flex-col items-center rounded-xl border-2 border-[var(--surface-steel)] bg-[var(--surface-steel)] p-3 text-white">
          <svg viewBox="0 0 240 132" className="h-auto w-full max-w-[230px]" aria-hidden="true">
            <path
              d="M 40 112 A 80 80 0 0 1 200 112"
              fill="none"
              stroke="#3B424D"
              strokeWidth="16"
              strokeLinecap="round"
            />
            <path
              d={`M ${limitX.toFixed(1)} ${limitY.toFixed(1)} A 80 80 0 0 1 200 112`}
              fill="none"
              stroke="#EF4444"
              strokeWidth="16"
              strokeLinecap="butt"
              opacity="0.72"
            />
            <circle cx="120" cy="112" r="7" fill="#F2B705" />
            <g
              style={{
                transform: `rotate(${angleDeg}deg)`,
                transformOrigin: '120px 112px',
                transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <line x1="120" y1="112" x2="120" y2="38" stroke="#F2B705" strokeWidth="4" strokeLinecap="round" />
            </g>
            <text
              x={limitX}
              y={Math.max(14, limitY - 12)}
              textAnchor="middle"
              fill="#FCA5A5"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {airline.maxWeightKg}kg
            </text>
            <text x="34" y="127" textAnchor="middle" fill="#9CA3AF" fontSize="10" fontFamily="JetBrains Mono, monospace">
              0
            </text>
            <text x="206" y="127" textAnchor="middle" fill="#9CA3AF" fontSize="10" fontFamily="JetBrains Mono, monospace">
              {maxGauge}
            </text>
          </svg>
          <div className="mt-1 flex w-full items-baseline justify-between border-t border-zinc-700 pt-2">
            <span className="text-xs text-zinc-300">현재 총 무게</span>
            <span className="font-mono-num text-2xl font-bold" style={{ color: isOver ? '#FCA5A5' : '#F2B705' }}>
              {result.totalWeightKg.toFixed(2).replace(/0$/, '')} kg
            </span>
          </div>
          <p className="mt-1 w-full text-right font-mono-num text-xs text-zinc-300">
            남은 짐 여유:{' '}
            <strong style={{ color: result.remainingAfterPackedGrams < 0 ? '#FCA5A5' : '#6EE7B7' }}>
              {result.remainingAfterPackedGrams >= 0 ? '+' : ''}
              {(result.remainingAfterPackedGrams / 1000).toFixed(2).replace(/0$/, '')} kg
            </strong>
          </p>
        </div>

        {/* Proportional Stacked Weight Bar + Monospace Formula Strip (NO 3-box grid!) */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="relative h-5 w-full overflow-hidden rounded-full border border-[var(--surface-steel)] bg-[#e8e3d5]">
              <div
                className="absolute inset-y-0 left-0 bg-[#181b20]"
                style={{ width: `${Math.min(100, emptyPct)}%` }}
                title={`빈 캐리어 ${result.emptyWeightKg}kg`}
              />
              <div
                className="absolute inset-y-0 bg-[#64748b]"
                style={{
                  left: `${Math.min(100, emptyPct)}%`,
                  width: `${Math.min(100 - emptyPct, personalPct)}%`,
                }}
                title={`보조가방 ${result.personalItemCountedKg}kg`}
              />
              <div
                className="absolute inset-y-0"
                style={{
                  left: `${Math.min(100, emptyPct + personalPct)}%`,
                  width: `${Math.min(100 - emptyPct - personalPct, packedPct)}%`,
                  backgroundColor: isOver ? '#c81e1e' : '#f2b705',
                }}
                title={`내용물 ${result.packedKg}kg`}
              />
              {isOver && (
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-white"
                  style={{ left: `${Math.min(99, limitMarkerPct)}%` }}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-xs">
              <span className="text-[var(--ink-muted)]">
                한도 <strong>{airline.maxWeightKg}</strong> − 빈 가방{' '}
                <strong>{result.emptyWeightKg.toFixed(2).replace(/0$/, '')}</strong> − 보조가방{' '}
                <strong>{result.personalItemCountedKg.toFixed(1)}</strong>
                {packedKg > 0 && (
                  <>
                    {' '}− 담은 짐 <strong>{packedKg.toFixed(2).replace(/0$/, '')}</strong>
                  </>
                )}
              </span>
              <span className="font-extrabold" style={{ color: statusColor }}>
                {isOver
                  ? `= +${excessKgLabel}kg 초과 (${excessGrams.toLocaleString()}g 빼야 통과)`
                  : packedKg > 0
                    ? `= +${(result.remainingAfterPackedGrams / 1000).toFixed(2).replace(/0$/, '')}kg 추가 가능`
                    : `= 옷 여유 ${result.remainingClothesKg.toFixed(2).replace(/0$/, '')}kg (티셔츠 약 ${tshirtsLeft}장)`}
              </span>
            </div>

            <div className="flex flex-wrap gap-3 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#181b20]" /> 빈 캐리어
              </span>
              <span className="inline-flex items-center gap-1">
                <i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#64748b]" /> 보조가방
              </span>
              <span className="inline-flex items-center gap-1">
                <i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#f2b705]" /> 담은 짐
              </span>
              <span className="inline-flex items-center gap-1">
                <i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#e8e3d5] border border-zinc-400" /> 남은 한도
              </span>
            </div>
          </div>

          {/* Personal Item Selector */}
          <div>
            <p className="mb-1.5 text-xs font-bold text-[var(--ink-primary)]">1. 같이 들고 탈 보조가방 무게</p>
            <div className="flex flex-wrap gap-1.5">
              {PERSONAL_ITEM_PRESETS.map((preset) => {
                const active = Math.abs(personalKg - preset.kg) < 0.01;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangePersonalKg(preset.kg)}
                    className={`touch-target rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-[var(--accent-aviation)]'
                        : 'border-[var(--line-boarding)] bg-white text-[var(--ink-primary)] hover:border-[var(--surface-steel)]'
                    }`}
                  >
                    {preset.label} <span className="font-mono-num opacity-80">{preset.kg.toFixed(1)}kg</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exact Packed Weight Control */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--ink-primary)]">
                2. 캐리어 내용물 무게:{' '}
                <span className="font-mono-num text-[var(--status-fail)]">
                  {packedKg.toFixed(2).replace(/0$/, '')}kg
                </span>
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangePackedKg(Math.max(0, Math.round((packedKg - 0.5) * 100) / 100))}
                  className="touch-target rounded border border-[var(--line-boarding)] bg-white px-2.5 text-xs font-bold"
                >
                  −0.5
                </button>
                <button
                  type="button"
                  onClick={() => onChangePackedKg(Math.min(30, Math.round((packedKg + 0.5) * 100) / 100))}
                  className="touch-target rounded border border-[var(--line-boarding)] bg-white px-2.5 text-xs font-bold"
                >
                  +0.5
                </button>
                <button
                  type="button"
                  onClick={() => onChangePackedKg(0)}
                  className="touch-target rounded border border-[var(--line-boarding)] bg-white px-2.5 text-xs font-semibold text-[var(--ink-muted)]"
                >
                  0kg
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PACKING_ITEM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChangePackedKg(Math.min(30, Math.round((packedKg + preset.kg) * 100) / 100))
                  }
                  className="touch-target rounded-lg border border-[var(--line-boarding)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--surface-steel)] hover:bg-[var(--accent-aviation)]"
                >
                  + {preset.label} <span className="font-mono-num opacity-80">{preset.kg.toFixed(1)}kg</span>
                </button>
              ))}
            </div>
          </div>

          <div className="boarding-perforation flex flex-wrap items-center justify-between gap-2 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSaveBoardingPass}
                className="touch-target rounded-lg border-2 border-[var(--surface-steel)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--surface-steel)] hover:bg-[var(--accent-aviation)]"
              >
                내 탑승권 수하물 카드 저장
              </button>
              <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] px-2.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                <span>귀국일</span>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => onChangeReturnDate(e.target.value)}
                  aria-label="저울 귀국일 선택"
                  className="rounded border border-zinc-300 bg-white px-1.5 py-1 font-mono-num text-[11px] text-[var(--ink-primary)]"
                />
              </label>
              <button
                type="button"
                onClick={onDownloadCalendarReminder}
                className="touch-target rounded-lg border border-[var(--surface-steel)] bg-[var(--surface-boarding)] px-3 py-2 text-xs font-bold text-[var(--surface-steel)] hover:bg-[var(--accent-aviation)]"
              >
                {returnDate ? '귀국 전날 알림 (.ics)' : '3일 후 알림 (.ics)'}
              </button>
            </div>
            {savedPassNotice && (
              <span className="text-xs font-semibold text-[var(--status-pass)]">{savedPassNotice}</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
