'use client';

import { PACKING_ITEM_PRESETS, PERSONAL_ITEM_PRESETS } from '@/lib/catalog/luggage-catalog';
import type { AirlineRule, GateTestResult } from '@/lib/types';

interface LuggageScaleMeterProps {
  airline: AirlineRule;
  result: GateTestResult;
  personalKg: number;
  packedKg: number;
  onChangePersonalKg: (kg: number) => void;
  onChangePackedKg: (kg: number) => void;
  onSaveBoardingPass: () => void;
  onDownloadCalendarReminder: () => void;
  savedPassNotice: string | null;
}

export function LuggageScaleMeter({
  airline,
  result,
  personalKg,
  packedKg,
  onChangePersonalKg,
  onChangePackedKg,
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

  return (
    <section className="boarding-card p-4 sm:p-5" aria-labelledby="scale-heading">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="scale-heading" className="text-lg font-extrabold tracking-tight sm:text-xl">
            탑승구 저울 — 빈 캐리어 빼고 옷 몇 kg 남나?
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            {airline.personalItemNote}
          </p>
        </div>
        <span
          className={`rounded-md px-2.5 py-1 font-mono-num text-xs font-bold ${
            isOver
              ? 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
              : isTight
                ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                : 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
          }`}
        >
          {airline.nameKo} 한도 {airline.maxWeightKg}kg
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_1fr] md:items-center">
        {/* Mechanical Scale Gauge SVG */}
        <div className="flex flex-col items-center rounded-xl border-2 border-[var(--surface-steel)] bg-[var(--surface-steel)] p-3 text-white">
          <svg viewBox="0 0 240 132" className="h-auto w-full max-w-[240px]" aria-hidden="true">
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
            <text x={limitX} y={Math.max(14, limitY - 12)} textAnchor="middle" fill="#FCA5A5" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="700">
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

        {/* Exact Tare + Personal + Packed Breakdown */}
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-2.5">
              <div className="text-[11px] text-[var(--ink-muted)]">빈 캐리어</div>
              <div className="font-mono-num text-base font-bold">{result.emptyWeightKg.toFixed(2).replace(/0$/, '')}kg</div>
            </div>
            <div className="rounded-lg border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-2.5">
              <div className="text-[11px] text-[var(--ink-muted)]">보조가방(합산)</div>
              <div className="font-mono-num text-base font-bold">{result.personalItemCountedKg.toFixed(1)}kg</div>
            </div>
            <div
              className="rounded-lg border-2 p-2.5"
              style={{
                borderColor: statusColor,
                backgroundColor: isOver ? '#FEECEB' : isTight ? '#FEF3C7' : '#E7F6F0',
              }}
            >
              <div className="text-[11px] font-semibold" style={{ color: statusColor }}>
                옷 넣을 수 있는 무게
              </div>
              <div className="font-mono-num text-base font-extrabold" style={{ color: statusColor }}>
                {result.remainingClothesKg.toFixed(2).replace(/0$/, '')}kg
              </div>
            </div>
          </div>

          <p className="text-xs text-[var(--ink-muted)]">
            {result.remainingClothesGrams <= 0
              ? '빈 캐리어와 보조가방만 들어도 이미 한도를 초과했습니다. 옷을 넣기 어렵습니다.'
              : `빈 가방·보조가방만으로 ${Math.round((result.baseWeightKg / airline.maxWeightKg) * 100)}%를 씁니다. (반팔 티셔츠 약 ${tshirtsLeft}장 분량 남음)`}
          </p>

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

          {/* Exact Packed Weight Control (Lossless round-trip!) */}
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

          {/* Save Boarding Pass Return-Trip Hook + .ics Calendar Reminder */}
          <div className="boarding-perforation flex flex-wrap items-center justify-between gap-2 pt-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onSaveBoardingPass}
                className="touch-target inline-flex items-center gap-2 rounded-lg border-2 border-[var(--surface-steel)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--surface-steel)] hover:bg-[var(--accent-aviation)]"
              >
                <span>내 탑승권 수하물 카드 저장</span>
              </button>
              <button
                type="button"
                onClick={onDownloadCalendarReminder}
                className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-[var(--surface-steel)] bg-[var(--surface-boarding)] px-3 py-2 text-xs font-bold text-[var(--surface-steel)] hover:bg-[var(--accent-aviation)]"
              >
                <span>귀국 전날 재계산 알림 (.ics)</span>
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
