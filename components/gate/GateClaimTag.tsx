'use client';

import Link from 'next/link';
import type { AirlineRule, GateTestResult, LuggageSpec } from '@/lib/types';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import { genrankEntityUrl, genrankQuestionUrl, PRIMARY_QUESTION_SLUG } from '@/lib/utils/urls';

export interface ActiveAiEvidence {
  surfaces: string[];
  excerpt: string;
  hasWheelHandleNote: boolean;
  hasAirlineCheckAdvice: boolean;
  hasSpecificAirlineLimit: boolean;
  measurementWeek: string;
}

interface GateClaimTagProps {
  airline: AirlineRule;
  result: GateTestResult;
  modelLabel: string;
  selectedSpec: LuggageSpec;
  customMode: boolean;
  expanded: boolean;
  bestAlt: LuggageSpec | null;
  aiEvidence: ActiveAiEvidence | null;
  tagPngUrl: string;
  returnDate: string;
  shareNotice: string | null;
  savedPassNotice: string | null;
  onChangeReturnDate: (date: string) => void;
  onToggleExpand: () => void;
  onSwapBestAlt: () => void;
  onReducePackedToPass: () => void;
  onShare: () => void;
  onSaveBoardingPass: () => void;
  onDownloadCalendarReminder: () => void;
  dropSeq: number;
}

const BAR_WIDTHS = [3, 1, 2, 1, 4, 2, 1, 3, 2, 1, 1, 3, 2, 4, 1, 2, 1, 3, 1, 2, 3, 1, 2, 1, 4, 2, 1, 3];

export function GateClaimTag({
  airline,
  result,
  modelLabel,
  selectedSpec,
  customMode,
  expanded,
  bestAlt,
  aiEvidence,
  tagPngUrl,
  returnDate,
  shareNotice,
  savedPassNotice,
  onChangeReturnDate,
  onToggleExpand,
  onSwapBestAlt,
  onReducePackedToPass,
  onShare,
  onSaveBoardingPass,
  onDownloadCalendarReminder,
  dropSeq,
}: GateClaimTagProps) {
  const isSizeFail = result.sizeVerdict === 'FAIL_OVERSIZE';
  const isOverweight = result.weightVerdict === 'OVERWEIGHT';
  const isFail = isSizeFail || isOverweight;
  const isAdv = !isFail && result.sizeVerdict === 'PASS_WITH_ADVISORY';

  const headerBg = isFail
    ? 'bg-[var(--status-fail)] text-white'
    : isAdv
      ? 'bg-[var(--status-warn)] text-white'
      : 'bg-[var(--status-pass)] text-white';

  const tagCode =
    isSizeFail && isOverweight
      ? 'GATE CHECK · OVER'
      : isSizeFail
        ? 'GATE CHECK REQUIRED'
        : isOverweight
          ? 'OVERWEIGHT ALERT'
          : isAdv
            ? 'CABIN · SUM ADVISORY'
            : 'CABIN APPROVED';

  const tagKorean =
    isSizeFail && isOverweight
      ? '규격·무게 초과'
      : isSizeFail
        ? '탑승구 규격 초과'
        : isOverweight
          ? '무게 초과 (규격 충족)'
          : isAdv
            ? '합산 통과 · 선반 주의'
            : '기내 반입 통과';

  const tshirtsLeft = Math.max(0, Math.floor(result.remainingClothesGrams / 180));
  const excessGrams = Math.max(0, -result.remainingAfterPackedGrams);
  const excessKgLabel = (excessGrams / 1000).toFixed(2).replace(/0$/, '');
  const canReducePackedToPass =
    isOverweight && !isSizeFail && result.packedKg > 0 && result.baseWeightKg <= result.maxWeightKg;
  const serialCode = `${airline.iata}-${Math.round(result.sumCm * 10)}-${result.totalWeightGrams}`;

  return (
    <aside
      className="baggage-tag flex flex-col overflow-hidden"
      aria-label={`${modelLabel} ${airline.nameKo} 수하물 판정 태그`}
    >
      {/* Top Airport Strap Hole */}
      <div className="flex flex-col items-center bg-[#f3efe4] px-4 pt-3 pb-2">
        <div className="baggage-hole" aria-hidden="true" />
        <div className="mt-1.5 flex w-full items-center justify-between font-mono-num text-[10px] font-bold tracking-wider text-[var(--ink-muted)]">
          <span>BAGGAGE CLAIM TAG</span>
          <span>{serialCode}</span>
        </div>
      </div>

      {/* Color-Coded Verdict Band */}
      <div
        key={`tag-head-${dropSeq}-${airline.code}-${result.sizeVerdict}-${result.weightVerdict}`}
        className={`flex items-center justify-between gap-2 px-4 py-2.5 ${headerBg}`}
      >
        <div>
          <div className="font-mono-num text-[10px] font-bold tracking-widest opacity-90">
            {tagCode}
          </div>
          <div className="text-lg font-black leading-tight tracking-tight">{tagKorean}</div>
        </div>
        <div className="text-right font-mono-num">
          <div className="text-2xl font-black leading-none">{airline.iata}</div>
          <div className="text-[10px] font-semibold opacity-90">
            {airline.nameKo.replace('(구 티웨이)', '')}
          </div>
        </div>
      </div>

      {/* Tag Body */}
      <div className="flex-1 space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
              시험 대상 캐리어
            </div>
            <h2 className="text-lg font-black leading-snug text-[var(--ink-primary)]">
              {modelLabel}
              {!customMode && expanded ? ' (확장)' : ''}
            </h2>
          </div>
          {!customMode && (
            <Link
              href={`/m/${selectedSpec.key}`}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded-md border border-[var(--surface-steel)] bg-white px-2.5 text-[11px] font-bold hover:bg-[var(--accent-aviation)]"
            >
              9개 항공사표
            </Link>
          )}
        </div>

        {/* Single Horizontal Spec Ledger (no 3-box grid!) */}
        <dl className="divide-y divide-dashed divide-[var(--line-boarding)] border-y border-[var(--surface-steel)] text-xs">
          <div className="flex items-center justify-between py-1.5">
            <dt className="text-[var(--ink-muted)]">외경 / 세 변 합</dt>
            <dd className="font-mono-num font-bold">
              {result.effectiveH}×{result.effectiveW}×{result.effectiveD}cm (합 {result.sumCm.toFixed(1)}/{airline.maxSumCm})
            </dd>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <dt className="text-[var(--ink-muted)]">빈 가방 · 보조가방</dt>
            <dd className="font-mono-num font-bold">
              {result.emptyWeightKg.toFixed(2).replace(/0$/, '')}kg + {result.personalItemCountedKg.toFixed(1)}kg
            </dd>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <dt className="text-[var(--ink-muted)]">
              {isOverweight
                ? '초과 무게 (감량 필요)'
                : result.packedKg > 0
                  ? '더 담을 수 있는 무게'
                  : '옷 넣을 수 있는 무게'}
            </dt>
            <dd
              className={`font-mono-num font-black ${
                isOverweight || result.remainingClothesGrams <= 0
                  ? 'text-[var(--status-fail)]'
                  : 'text-[var(--status-pass)]'
              }`}
            >
              {isOverweight
                ? `+${excessKgLabel}kg (${excessGrams.toLocaleString()}g 빼야 통과)`
                : result.packedKg > 0
                  ? `+${(result.remainingAfterPackedGrams / 1000).toFixed(2).replace(/0$/, '')}kg (짐 ${result.packedKg.toFixed(2).replace(/0$/, '')}kg 포함)`
                  : result.remainingClothesGrams <= 0
                    ? '0kg (한도 초과)'
                    : `${result.remainingClothesKg.toFixed(2).replace(/0$/, '')}kg (티셔츠 약 ${tshirtsLeft}장)`}
            </dd>
          </div>
        </dl>

        {/* Verbatim GenRank AI Evidence inside the Tag */}
        {!customMode && aiEvidence ? (
          <div className="space-y-1.5 rounded-lg bg-[var(--surface-boarding)] p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-bold text-[var(--surface-steel)]">
                {aiEvidence.measurementWeek}주 {aiEvidence.surfaces.map(formatSurfaceLabel).join(' · ')} 추천
              </span>
              <span className="font-mono-num text-[10px] font-bold text-[var(--status-fail)]">
                {!aiEvidence.hasWheelHandleNote
                  ? '외경 기준(바퀴 포함) 미안내'
                  : !aiEvidence.hasSpecificAirlineLimit
                    ? '항공사 수치 미안내'
                    : '기준·수치 확인됨'}
              </span>
            </div>
            <p className="line-clamp-2 leading-relaxed text-[var(--ink-muted)]">
              &ldquo;{aiEvidence.excerpt}&rdquo;
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] font-semibold">
              <a
                href={genrankQuestionUrl(PRIMARY_QUESTION_SLUG)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--surface-steel)] underline underline-offset-2"
              >
                GenRank 질문 원문 ↗
              </a>
              <a
                href={genrankEntityUrl(selectedSpec.genrankPrimarySlug)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--surface-steel)] underline underline-offset-2"
              >
                GenRank 제품 ↗
              </a>
              <a
                href={selectedSpec.officialSpecUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--ink-muted)] underline underline-offset-2"
              >
                제조사 사양 ↗
              </a>
            </div>
          </div>
        ) : !customMode ? (
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            {selectedSpec.specNote}{' '}
            <a
              href={selectedSpec.officialSpecUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--surface-steel)] underline underline-offset-2"
            >
              제조사 사양 ↗
            </a>{' '}
            <a
              href={genrankEntityUrl(selectedSpec.genrankPrimarySlug)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--surface-steel)] underline underline-offset-2"
            >
              GenRank ↗
            </a>
          </p>
        ) : null}

        {isFail && (
          <p className="text-[11px] font-semibold leading-relaxed text-[var(--status-fail)]">
            {airline.gateCheckFeeNote}
          </p>
        )}

        {/* Primary Next Action Buttons */}
        <div className="space-y-2 pt-0.5">
          {isFail && bestAlt && (
            <button
              type="button"
              onClick={onSwapBestAlt}
              className="touch-target w-full rounded-lg border-2 border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-3 py-2.5 text-xs font-extrabold text-[var(--surface-steel)] shadow-[0_2px_0_#181b20] hover:brightness-95"
            >
              통과 대안으로 바로 교체: {bestAlt.nameKo} ({bestAlt.weightKg}kg) →
            </button>
          )}
          {isFail && !bestAlt && isOverweight && canReducePackedToPass && (
            <button
              type="button"
              onClick={onReducePackedToPass}
              className="touch-target w-full rounded-lg border-2 border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-3 py-2.5 text-xs font-extrabold text-[var(--surface-steel)] shadow-[0_2px_0_#181b20] hover:brightness-95"
            >
              현재 짐에서 {excessKgLabel}kg ({excessGrams.toLocaleString()}g) 줄여 통과하기 →
            </button>
          )}
          {isFail && !bestAlt && isOverweight && !canReducePackedToPass && (
            <p className="rounded-lg border border-red-300 bg-[var(--status-fail-bg)] px-3 py-2 text-[11px] font-semibold text-red-900">
              {result.packedKg > 0
                ? `현재 짐으로는 통과하는 카탈로그 모델이 없습니다. 최소 ${excessKgLabel}kg (${excessGrams.toLocaleString()}g) 이상 줄여 주세요.`
                : `보조가방·빈 가방만으로 ${excessGrams.toLocaleString()}g 초과합니다. 보조가방을 줄이거나 위탁 수하물을 확인하세요.`}
            </p>
          )}

          {!customMode && selectedSpec.expandedDCm && (
            <button
              type="button"
              onClick={onToggleExpand}
              className={`touch-target w-full rounded-lg border-2 px-3 py-2 text-xs font-bold ${
                expanded
                  ? 'border-[var(--status-fail)] bg-[var(--status-fail)] text-white'
                  : 'border-[var(--surface-steel)] bg-white text-[var(--surface-steel)] hover:bg-[var(--surface-boarding)]'
              }`}
            >
              {expanded
                ? `확장 지퍼 닫기 (${selectedSpec.dCm}cm)`
                : `확장 지퍼 열어 보기 (${selectedSpec.expandedIsApprox ? '약 ' : ''}${selectedSpec.expandedDCm}cm)`}
            </button>
          )}
        </div>
      </div>

      {/* Perforated Stub with Barcode & Share/Save Actions */}
      <div className="boarding-perforation bg-[#f7f4eb] px-4 py-3">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <svg
            viewBox="0 0 180 28"
            className="h-6 w-36 shrink-0"
            aria-hidden="true"
          >
            {(() => {
              let x = 2;
              return BAR_WIDTHS.map((w, idx) => {
                const draw = idx % 2 === 0;
                const el = draw ? (
                  <rect key={idx} x={x} y={1} width={w * 1.9} height={26} fill="#181b20" />
                ) : null;
                x += w * 1.9 + 2;
                return el;
              });
            })()}
          </svg>
          <span className="truncate font-mono-num text-[10px] font-bold text-[var(--ink-muted)]">
            {airline.iata} · {result.overallPass ? 'OK' : 'CHK'}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
          <a
            href={tagPngUrl}
            download={`carryon-gate-${airline.code}.png`}
            className="touch-target inline-flex flex-1 items-center justify-center rounded-md border border-[var(--surface-steel)] bg-[var(--surface-steel)] px-2.5 text-[var(--accent-aviation)] hover:opacity-95"
          >
            수하물 태그 PNG
          </a>
          <button
            type="button"
            onClick={onShare}
            className="touch-target flex-1 rounded-md border border-[var(--surface-steel)] bg-white px-2.5 text-[var(--surface-steel)] hover:bg-zinc-100"
          >
            링크 복사
          </button>
        </div>

        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={onSaveBoardingPass}
            className="touch-target flex-1 rounded-md border border-[var(--line-boarding)] bg-white px-2 text-[var(--ink-primary)] hover:border-[var(--surface-steel)]"
          >
            탑승권 카드 저장
          </button>
          <button
            type="button"
            onClick={onDownloadCalendarReminder}
            className="touch-target flex-1 rounded-md border border-[var(--line-boarding)] bg-white px-2 text-[var(--ink-primary)] hover:border-[var(--surface-steel)]"
          >
            {returnDate ? '귀국 전날 알림 (.ics)' : '3일 후 알림 (.ics)'}
          </button>
        </div>
        <label className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-[var(--ink-muted)]">
          <span>귀국일 선택 (전날 21시 알림)</span>
          <input
            type="date"
            value={returnDate}
            onChange={(e) => onChangeReturnDate(e.target.value)}
            aria-label="귀국일 선택"
            className="min-h-[34px] rounded border border-[var(--line-boarding)] bg-white px-2 font-mono-num text-[11px] text-[var(--ink-primary)]"
          />
        </label>

        {shareNotice && (
          <p className="mt-1.5 text-[11px] font-semibold text-[var(--status-pass)]">{shareNotice}</p>
        )}
        {savedPassNotice && (
          <p className="mt-1 text-[11px] font-semibold text-[var(--status-pass)]">{savedPassNotice}</p>
        )}
      </div>
    </aside>
  );
}
