'use client';

import { useRef, useState } from 'react';
import type { AirlineRule, GateTestResult } from '@/lib/types';

interface GateSizerSvgProps {
  airline: AirlineRule;
  result: GateTestResult;
  modelLabel: string;
  dropSeq: number;
  onRequestDrop: () => void;
}

export function GateSizerSvg({
  airline,
  result,
  modelLabel,
  dropSeq,
  onRequestDrop,
}: GateSizerSvgProps) {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartY = useRef<number | null>(null);

  const scale = 3.05;
  const baseLineY = 236;

  const frontCageW = airline.maxW * scale;
  const frontCageH = airline.maxH * scale;
  const frontBagW = result.effectiveW * scale;
  const frontBagH = result.effectiveH * scale;
  const frontCageX = 28;
  const frontCageY = baseLineY - frontCageH;
  const frontBagX = frontCageX + (frontCageW - frontBagW) / 2;
  const frontBagY = baseLineY - frontBagH;

  const sideCageW = airline.maxD * scale;
  const sideCageH = airline.maxH * scale;
  const sideBagW = result.effectiveD * scale;
  const sideBagH = result.effectiveH * scale;
  const sideCageX = 212;
  const sideCageY = baseLineY - sideCageH;
  const sideBagX = sideCageX;
  const sideBagY = baseLineY - sideBagH;

  const isSizeFail = result.sizeVerdict === 'FAIL_OVERSIZE';
  const isOverweight = result.weightVerdict === 'OVERWEIGHT';
  const isFail = isSizeFail || isOverweight;
  const isAdv = !isFail && result.sizeVerdict === 'PASS_WITH_ADVISORY';
  const bagFill = isFail ? '#FEECEB' : isAdv ? '#FEF3C7' : '#E7F6F0';
  const bagStroke = isFail ? '#C81E1E' : isAdv ? '#B45309' : '#047857';

  const stampText =
    isSizeFail && isOverweight
      ? '규격·무게 초과'
      : isSizeFail
        ? '공시 규격 초과'
        : isOverweight
          ? '무게 초과 (규격 충족)'
          : isAdv
            ? '합산 통과 · 주의'
            : '기내 반입 통과';
  const stampClass = isFail
    ? 'gate-stamp-fail'
    : isAdv
      ? 'gate-stamp-warn'
      : 'gate-stamp-pass';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartY.current = e.clientY;
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartY.current === null) return;
    const delta = Math.max(-18, Math.min(34, e.clientY - dragStartY.current));
    setDragOffsetY(delta);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    const movedDown = dragOffsetY > 10;
    dragStartY.current = null;
    setIsDragging(false);
    setDragOffsetY(0);
    if (movedDown) onRequestDrop();
  };

  const isSumOnly = airline.ruleMode === 'sum_only';
  const topOverflowFrontH = isSumOnly ? 0 : Math.max(0, frontBagH - frontCageH);
  const sideOverflowD = isSumOnly ? 0 : Math.max(0, sideBagW - sideCageW);

  return (
    <div
      className={`steel-cage-frame relative overflow-hidden p-3 sm:p-4 select-none ${
        isFail && dropSeq > 0 ? 'animate-cage-shake' : ''
      }`}
      key={`frame-${dropSeq}-${airline.code}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="region"
      aria-label={`${airline.nameKo} 탑승구 규격틀 시뮬레이터`}
    >
      {/* Dedicated non-overlapping verdict & rule header bar */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-boarding)] pb-2">
        <div className="flex items-center gap-2 font-mono-num text-xs font-bold text-[var(--surface-steel)]">
          <span className="rounded bg-[var(--surface-steel)] px-1.5 py-0.5 text-[var(--accent-aviation)]">
            {airline.iata}
          </span>
          <span>
            {isSumOnly
              ? `${airline.nameKo} · 세 변 합 ${airline.maxSumCm}cm`
              : `${airline.nameKo} · ${airline.maxH}×${airline.maxW}×${airline.maxD}cm`}
          </span>
        </div>

        <div
          key={`stamp-${dropSeq}-${result.sizeVerdict}-${airline.code}`}
          className={`gate-stamp ${stampClass} animate-stamp-slam text-xs`}
        >
          <span>{isFail ? '✖' : isAdv ? '▲' : '✔'}</span>
          <span>{stampText}</span>
        </div>
      </div>

      {/* Dual-View SVG Metal Sizer Cage */}
      <svg
        viewBox="0 0 340 272"
        className="mx-auto h-auto w-full max-w-[440px] touch-none"
        role="img"
        aria-label={`${modelLabel} 정면 ${result.effectiveH}x${result.effectiveW}cm, 측면 두께 ${result.effectiveD}cm`}
      >
        <defs>
          <pattern id="overflowHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#FEE2E2" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#C81E1E" strokeWidth="2.4" />
          </pattern>
        </defs>

        {/* Floor Steel Plate */}
        <rect x="12" y={baseLineY} width="316" height="10" rx="2" fill="#2A2F38" />
        <line x1="12" y1={baseLineY} x2="328" y2={baseLineY} stroke="#F2B705" strokeWidth="2" />

        {/* View Labels */}
        <text x={frontCageX + frontCageW / 2} y="16" textAnchor="middle" fill="#525965" fontSize="11" fontWeight="700">
          정면 (높이 × 가로)
        </text>
        <text x={sideCageX + sideCageW / 2} y="16" textAnchor="middle" fill="#525965" fontSize="11" fontWeight="700">
          측면 (높이 × 두께)
        </text>

        {/* Animated Suitcase Group */}
        <g
          key={`bag-${dropSeq}-${result.effectiveH}-${result.effectiveD}`}
          className={dropSeq > 0 ? 'animate-suitcase-drop' : undefined}
          style={{ transform: `translateY(${dragOffsetY}px)` }}
        >
          {/* FRONT SUITCASE */}
          <rect
            x={frontBagX}
            y={frontBagY + 6}
            width={frontBagW}
            height={Math.max(10, frontBagH - 12)}
            rx="8"
            fill={bagFill}
            stroke={bagStroke}
            strokeWidth="2.2"
          />
          <line x1={frontBagX + frontBagW * 0.28} y1={frontBagY + 18} x2={frontBagX + frontBagW * 0.28} y2={baseLineY - 14} stroke={bagStroke} strokeOpacity="0.25" strokeWidth="2" />
          <line x1={frontBagX + frontBagW * 0.5} y1={frontBagY + 18} x2={frontBagX + frontBagW * 0.5} y2={baseLineY - 14} stroke={bagStroke} strokeOpacity="0.25" strokeWidth="2" />
          <line x1={frontBagX + frontBagW * 0.72} y1={frontBagY + 18} x2={frontBagX + frontBagW * 0.72} y2={baseLineY - 14} stroke={bagStroke} strokeOpacity="0.25" strokeWidth="2" />
          <rect x={frontBagX + frontBagW / 2 - 16} y={frontBagY} width="32" height="7" rx="3" fill={bagStroke} />
          <circle cx={frontBagX + 16} cy={baseLineY - 3} r="5.5" fill="#181B20" />
          <circle cx={frontBagX + frontBagW - 16} cy={baseLineY - 3} r="5.5" fill="#181B20" />

          {topOverflowFrontH > 0 && (
            <rect
              x={frontBagX}
              y={frontBagY}
              width={frontBagW}
              height={topOverflowFrontH}
              rx="3"
              fill="url(#overflowHatch)"
              stroke="#C81E1E"
              strokeWidth="1.8"
            />
          )}

          <text
            x={frontBagX + frontBagW / 2}
            y={baseLineY - frontBagH / 2 + 2}
            textAnchor="middle"
            fill="#14171C"
            fontSize="11"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {result.effectiveH}×{result.effectiveW}
          </text>

          {/* SIDE SUITCASE */}
          <rect
            x={sideBagX}
            y={sideBagY + 6}
            width={sideBagW}
            height={Math.max(10, sideBagH - 12)}
            rx="6"
            fill={bagFill}
            stroke={bagStroke}
            strokeWidth="2.2"
          />
          <rect x={sideBagX + sideBagW / 2 - 10} y={sideBagY} width="20" height="7" rx="3" fill={bagStroke} />
          <circle cx={sideBagX + 11} cy={baseLineY - 3} r="5" fill="#181B20" />
          <circle cx={sideBagX + sideBagW - 11} cy={baseLineY - 3} r="5" fill="#181B20" />

          {sideOverflowD > 0 && (
            <rect
              x={sideCageX + sideCageW}
              y={sideBagY + 6}
              width={sideOverflowD}
              height={Math.max(10, sideBagH - 12)}
              rx="2"
              fill="url(#overflowHatch)"
              stroke="#C81E1E"
              strokeWidth="1.8"
            />
          )}

          <text
            x={sideBagX + Math.min(sideBagW, sideCageW) / 2}
            y={baseLineY - sideBagH / 2 + 2}
            textAnchor="middle"
            fill="#14171C"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {result.effectiveD}cm
          </text>
        </g>

        {/* Reference Cage (dashed lightly for sum_only airlines) */}
        <rect
          x={frontCageX}
          y={frontCageY}
          width={frontCageW}
          height={frontCageH}
          fill="none"
          stroke={isSumOnly ? '#6B7280' : '#181B20'}
          strokeWidth={isSumOnly ? '2.5' : '4.2'}
          strokeDasharray={isSumOnly ? '6 4' : 'none'}
          rx="2"
        />
        {!isSumOnly && (
          <rect
            x={frontCageX}
            y={frontCageY}
            width={frontCageW}
            height={frontCageH}
            fill="none"
            stroke="#F2B705"
            strokeWidth="1.4"
            strokeDasharray="7 5"
            rx="2"
          />
        )}

        <rect
          x={sideCageX}
          y={sideCageY}
          width={sideCageW}
          height={sideCageH}
          fill="none"
          stroke={isSumOnly ? '#6B7280' : '#181B20'}
          strokeWidth={isSumOnly ? '2.5' : '4.2'}
          strokeDasharray={isSumOnly ? '6 4' : 'none'}
          rx="2"
        />
        {!isSumOnly && (
          <rect
            x={sideCageX}
            y={sideCageY}
            width={sideCageW}
            height={sideCageH}
            fill="none"
            stroke="#F2B705"
            strokeWidth="1.4"
            strokeDasharray="7 5"
            rx="2"
          />
        )}

        {/* Caliper Callouts */}
        {!isSumOnly && result.overflowH > 0 && (
          <g>
            <rect
              x={frontCageX + frontCageW / 2 - 42}
              y={Math.max(26, frontBagY - 22)}
              width="84"
              height="18"
              rx="4"
              fill="#C81E1E"
            />
            <text
              x={frontCageX + frontCageW / 2}
              y={Math.max(38.5, frontBagY - 9.5)}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              높이 +{result.overflowH.toFixed(1)}cm
            </text>
          </g>
        )}

        {!isSumOnly && result.overflowD > 0 && (
          <g>
            <rect
              x={Math.min(254, sideCageX + sideCageW + 4)}
              y={Math.max(46, baseLineY - 120)}
              width="82"
              height="18"
              rx="4"
              fill={isFail ? '#C81E1E' : '#B45309'}
            />
            <text
              x={Math.min(295, sideCageX + sideCageW + 45)}
              y={Math.max(58.5, baseLineY - 107.5)}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              두께 +{result.overflowD.toFixed(1)}cm
            </text>
          </g>
        )}

        {/* Floor Axis Labels */}
        <text x={frontCageX + frontCageW / 2} y="262" textAnchor="middle" fill="#181B20" fontSize="10.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {isSumOnly ? '참고용 55×40' : `틀 ${airline.maxH}×${airline.maxW}cm`}
        </text>
        <text x={sideCageX + sideCageW / 2} y="262" textAnchor="middle" fill="#181B20" fontSize="10.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {isSumOnly ? '합 115cm 기준' : `틀 두께 ${airline.maxD}cm`}
        </text>
      </svg>

      {/* Bottom Verdict Reason Strip */}
      <div
        className={`mt-2 flex flex-col gap-1 rounded-lg border px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between ${
          isFail
            ? 'border-red-300 bg-[var(--status-fail-bg)] text-red-900'
            : isAdv
              ? 'border-amber-300 bg-[var(--status-warn-bg)] text-amber-950'
              : 'border-emerald-300 bg-[var(--status-pass-bg)] text-emerald-950'
        }`}
      >
        <div className="space-y-0.5 font-semibold">
          <div>{result.sizeReason}</div>
          {isOverweight && <div className="text-[var(--status-fail)]">{result.weightReason}</div>}
        </div>
        <span className="shrink-0 font-mono-num font-bold">
          합 {result.sumCm.toFixed(1)} / {airline.maxSumCm}cm
        </span>
      </div>
    </div>
  );
}
