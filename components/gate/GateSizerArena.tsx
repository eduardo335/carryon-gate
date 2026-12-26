'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AIRLINES, getAirlineByCode, QUICK_AIRLINE_CODES } from '@/lib/catalog/airlines';
import {
  DEFAULT_AIRLINE_CODE,
  DEFAULT_MODEL_KEY,
  getLuggageByKey,
  LUGGAGE_CATALOG,
  PACKING_ITEM_PRESETS,
} from '@/lib/catalog/luggage-catalog';
import {
  buildRankInversionTable,
  evaluateGateTest,
  findBestPassingAlternative,
} from '@/lib/engine/gate-sizer';
import {
  extractCleanExcerpt,
  hasAirlineRuleNotice,
  hasWheelHandleNotice,
  matchCatalogModelsInResponse,
} from '@/lib/engine/luggage-analyzer';
import { playGateSound, triggerHaptic } from '@/lib/engine/sound-haptics';
import type { AiGateLineupItem, AirlineCode, EditionBundle, LuggageSpec } from '@/lib/types';
import { checkSharePath, genrankEntityUrl, genrankQuestionUrl, PRIMARY_QUESTION_SLUG } from '@/lib/utils/urls';
import { AiGateQueue } from './AiGateQueue';
import { GateSizerSvg } from './GateSizerSvg';
import { LuggageScaleMeter } from './LuggageScaleMeter';
import { RankInversionBoard } from './RankInversionBoard';

const BOARDING_PASS_STORAGE_KEY = 'carryon_gate_boarding_pass_v1';

interface SavedBoardingPass {
  airlineCode: AirlineCode;
  modelKey: string;
  expanded: boolean;
  personalKg: number;
  packedIds: string[];
  savedAt: string;
}

interface GateSizerArenaProps {
  bundle: EditionBundle | null;
  initialAirline?: string;
  initialModel?: string;
  initialExpanded?: boolean;
  initialPersonalKg?: number;
  initialPackedKg?: number;
  hasSharedParams?: boolean;
}

export function GateSizerArena({
  bundle,
  initialAirline,
  initialModel,
  initialExpanded = false,
  initialPersonalKg = 2.0,
  initialPackedKg,
  hasSharedParams = false,
}: GateSizerArenaProps) {
  const validInitialAirline = getAirlineByCode(initialAirline)?.code ?? DEFAULT_AIRLINE_CODE;
  const validInitialModel = getLuggageByKey(initialModel)?.key ?? DEFAULT_MODEL_KEY;

  const [airlineCode, setAirlineCode] = useState<AirlineCode>(validInitialAirline);
  const [showAllAirlines, setShowAllAirlines] = useState(
    !QUICK_AIRLINE_CODES.includes(validInitialAirline),
  );
  const [modelKey, setModelKey] = useState<string>(validInitialModel);
  const [expanded, setExpanded] = useState<boolean>(initialExpanded);
  const [personalKg, setPersonalKg] = useState<number>(initialPersonalKg);
  const [selectedPackedIds, setSelectedPackedIds] = useState<string[]>(() => {
    if (typeof initialPackedKg === 'number' && initialPackedKg > 0) {
      return initialPackedKg >= 1.8 ? ['clothes-2n'] : ['clothes-1n'];
    }
    return ['clothes-1n'];
  });
  const [muted, setMuted] = useState<boolean>(false);
  const [dropSeq, setDropSeq] = useState<number>(1);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [savedPassNotice, setSavedPassNotice] = useState<string | null>(null);
  const [savedPass, setSavedPass] = useState<SavedBoardingPass | null>(null);

  // Custom measurement mode
  const [customMode, setCustomMode] = useState<boolean>(false);
  const [customH, setCustomH] = useState<string>('55');
  const [customW, setCustomW] = useState<string>('38');
  const [customD, setCustomD] = useState<string>('23');
  const [customKg, setCustomKg] = useState<string>('3.1');
  const [customError, setCustomError] = useState<string | null>(null);

  // Live API check verification state (shows slow/error states cleanly)
  const [apiCheckState, setApiCheckState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [apiCheckMessage, setApiCheckMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BOARDING_PASS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedBoardingPass;
      if (parsed?.airlineCode && parsed?.modelKey) {
        setSavedPass(parsed);
        // Only auto-restore if visitor did NOT open a shared URL
        if (!hasSharedParams) {
          if (getAirlineByCode(parsed.airlineCode)) setAirlineCode(parsed.airlineCode);
          if (getLuggageByKey(parsed.modelKey)) setModelKey(parsed.modelKey);
          setExpanded(Boolean(parsed.expanded));
          if (typeof parsed.personalKg === 'number') setPersonalKg(parsed.personalKg);
          if (Array.isArray(parsed.packedIds)) setSelectedPackedIds(parsed.packedIds);
        }
      }
    } catch {
      // ignore storage parse failure
    }
  }, [hasSharedParams]);

  const airline = useMemo(
    () => getAirlineByCode(airlineCode) ?? AIRLINES[0],
    [airlineCode],
  );
  const selectedSpec: LuggageSpec = useMemo(
    () => getLuggageByKey(modelKey) ?? LUGGAGE_CATALOG[0],
    [modelKey],
  );

  const packedKg = useMemo(
    () =>
      selectedPackedIds.reduce((sum, id) => {
        const hit = PACKING_ITEM_PRESETS.find((p) => p.id === id);
        return sum + (hit?.kg ?? 0);
      }, 0),
    [selectedPackedIds],
  );

  const activeInput = useMemo(() => {
    if (!customMode) {
      return {
        hCm: selectedSpec.hCm,
        wCm: selectedSpec.wCm,
        dCm: selectedSpec.dCm,
        expandedDCm: selectedSpec.expandedDCm,
        weightKg: selectedSpec.weightKg,
        label: selectedSpec.nameKo,
      };
    }
    const h = Number(customH);
    const w = Number(customW);
    const d = Number(customD);
    const kg = Number(customKg);
    return {
      hCm: Number.isFinite(h) && h > 0 ? h : 55,
      wCm: Number.isFinite(w) && w > 0 ? w : 38,
      dCm: Number.isFinite(d) && d > 0 ? d : 23,
      expandedDCm: null,
      weightKg: Number.isFinite(kg) && kg >= 0 ? kg : 3.0,
      label: '내 캐리어 직접 입력',
    };
  }, [customMode, selectedSpec, customH, customW, customD, customKg]);

  const gateResult = useMemo(
    () =>
      evaluateGateTest(activeInput, airline, {
        expanded: customMode ? false : expanded,
        personalItemKg: personalKg,
        packedKg,
      }),
    [activeInput, airline, customMode, expanded, personalKg, packedKg],
  );

  const bestAlt = useMemo(
    () => findBestPassingAlternative(airline, personalKg, customMode ? undefined : selectedSpec.key),
    [airline, personalKg, customMode, selectedSpec.key],
  );

  const triggerDropFeedback = (nextResult = gateResult) => {
    setDropSeq((s) => s + 1);
    const kind =
      nextResult.sizeVerdict === 'FAIL_OVERSIZE'
        ? 'clank'
        : nextResult.weightVerdict === 'OVERWEIGHT'
          ? 'overload'
          : nextResult.sizeVerdict === 'WARN_SIDE_ONLY'
            ? 'clank'
            : 'chime';
    playGateSound(kind, muted);
    triggerHaptic(kind);
  };

  const handleSelectModel = (key: string, nextExpanded = false) => {
    const spec = getLuggageByKey(key);
    if (!spec) return;
    setCustomMode(false);
    setCustomError(null);
    setModelKey(spec.key);
    setExpanded(nextExpanded);
    const nextRes = evaluateGateTest(
      {
        hCm: spec.hCm,
        wCm: spec.wCm,
        dCm: spec.dCm,
        expandedDCm: spec.expandedDCm,
        weightKg: spec.weightKg,
        label: spec.nameKo,
      },
      airline,
      { expanded: nextExpanded, personalItemKg: personalKg, packedKg },
    );
    triggerDropFeedback(nextRes);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAirline = (code: AirlineCode) => {
    const nextAirline = getAirlineByCode(code);
    if (!nextAirline) return;
    setAirlineCode(code);
    const nextRes = evaluateGateTest(activeInput, nextAirline, {
      expanded: customMode ? false : expanded,
      personalItemKg: personalKg,
      packedKg,
    });
    triggerDropFeedback(nextRes);
  };

  const handleToggleExpand = () => {
    if (!selectedSpec.expandedDCm) return;
    const next = !expanded;
    setExpanded(next);
    const nextRes = evaluateGateTest(activeInput, airline, {
      expanded: next,
      personalItemKg: personalKg,
      packedKg,
    });
    triggerDropFeedback(nextRes);
  };

  const handleTogglePackedId = (id: string) => {
    const exists = selectedPackedIds.includes(id);
    const nextIds = exists
      ? selectedPackedIds.filter((item) => item !== id)
      : [...selectedPackedIds, id];
    setSelectedPackedIds(nextIds);
    const nextPackedKg = nextIds.reduce((sum, pid) => {
      const hit = PACKING_ITEM_PRESETS.find((p) => p.id === pid);
      return sum + (hit?.kg ?? 0);
    }, 0);
    const nextRes = evaluateGateTest(activeInput, airline, {
      expanded: customMode ? false : expanded,
      personalItemKg: personalKg,
      packedKg: nextPackedKg,
    });
    if (nextRes.weightVerdict === 'OVERWEIGHT') {
      playGateSound('overload', muted);
      triggerHaptic('overload');
    }
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(customH);
    const w = Number(customW);
    const d = Number(customD);
    const kg = Number(customKg);
    if (
      !Number.isFinite(h) || h < 20 || h > 100 ||
      !Number.isFinite(w) || w < 15 || w > 80 ||
      !Number.isFinite(d) || d < 10 || d > 50 ||
      !Number.isFinite(kg) || kg < 0.5 || kg > 12
    ) {
      setCustomError('유효한 외경 치수(높이 20~100, 가로 15~80, 두께 10~50cm)와 무게(0.5~12kg)를 입력하세요.');
      return;
    }
    setCustomError(null);
    setCustomMode(true);
    const nextRes = evaluateGateTest(
      { hCm: h, wCm: w, dCm: d, weightKg: kg, label: '내 캐리어 직접 입력' },
      airline,
      { personalItemKg: personalKg, packedKg },
    );
    triggerDropFeedback(nextRes);
  };

  const handleSaveBoardingPass = () => {
    const payload: SavedBoardingPass = {
      airlineCode,
      modelKey,
      expanded,
      personalKg,
      packedIds: selectedPackedIds,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    try {
      window.localStorage.setItem(BOARDING_PASS_STORAGE_KEY, JSON.stringify(payload));
      setSavedPass(payload);
      setSavedPassNotice(`저장 완료 (${payload.savedAt}) · 귀국 전 이 기기에서 다시 확인하세요.`);
    } catch {
      setSavedPassNotice('브라우저 저장 공간을 사용할 수 없습니다.');
    }
  };

  const handleRestoreSavedPass = () => {
    if (!savedPass) return;
    setCustomMode(false);
    setAirlineCode(savedPass.airlineCode);
    setModelKey(savedPass.modelKey);
    setExpanded(savedPass.expanded);
    setPersonalKg(savedPass.personalKg);
    setSelectedPackedIds(savedPass.packedIds);
    setDropSeq((s) => s + 1);
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${checkSharePath({
      airline: airlineCode,
      model: modelKey,
      expanded,
      personal: personalKg,
      packed: packedKg,
    })}`;
    const summaryText = `[기내용이라며] ${selectedSpec.nameKo} → ${airline.nameKo} ${
      gateResult.sizeVerdict === 'PASS' ? '규격 통과' : gateResult.sizeVerdict === 'WARN_SIDE_ONLY' ? '두께 걸림 주의' : '위탁 전환'
    } (옷 가능 ${gateResult.remainingClothesKg.toFixed(1)}kg)`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: '기내용이라며', text: summaryText, url: shareUrl });
        setShareNotice('공유 창을 열었습니다.');
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareNotice('시험 결과 링크를 복사했습니다.');
    } catch {
      setShareNotice(shareUrl);
    }
  };

  const handleRunServerCheck = async () => {
    setApiCheckState('loading');
    setApiCheckMessage('서버에서 공식 규정 대조 결과를 다시 계산 중...');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const qs = new URLSearchParams({
        airline: airlineCode,
        model: modelKey,
        expanded: expanded ? '1' : '0',
        personal: personalKg.toFixed(1),
        packed: packedKg.toFixed(1),
      });
      const res = await fetch(`/api/check?${qs.toString()}`, { signal: controller.signal });
      if (!res.ok) {
        setApiCheckState('error');
        setApiCheckMessage(`검증 응답 오류 (HTTP ${res.status}). 잠시 후 다시 시도하세요.`);
        return;
      }
      const data = await res.json();
      setApiCheckState('ok');
      setApiCheckMessage(
        `서버 검증 완료 · ${data.measurementWeek ?? '최신'}주 기준 (${data.storageSource ?? 'verified'})`,
      );
    } catch {
      setApiCheckState('error');
      setApiCheckMessage('네트워크 지연 또는 연결 오류로 서버 재검증에 실패했습니다.');
    } finally {
      clearTimeout(timer);
    }
  };

  const aiLineup: AiGateLineupItem[] = useMemo(() => {
    const primary = bundle?.questions.find((q) => q.slug === PRIMARY_QUESTION_SLUG);
    if (!primary) return [];
    return primary.responses.map((resp) => {
      const matched = matchCatalogModelsInResponse(resp).map(({ spec, entitySlug }) => ({
        spec,
        entitySlug,
        excerpt: extractCleanExcerpt(resp.responseText, spec.aliases, 150),
        test: evaluateGateTest(
          {
            hCm: spec.hCm,
            wCm: spec.wCm,
            dCm: spec.dCm,
            expandedDCm: spec.expandedDCm,
            weightKg: spec.weightKg,
            label: spec.nameKo,
          },
          airline,
          { personalItemKg: personalKg, packedKg: 0 },
        ),
      }));
      return {
        modelId: resp.modelId,
        surface: resp.surface,
        weekStart: resp.weekStart,
        status: resp.status,
        matchedModels: matched,
        rawExcerpt: extractCleanExcerpt(resp.responseText, matched[0]?.spec.aliases ?? [], 190),
        hasWheelHandleNote: hasWheelHandleNotice(resp.responseText),
        hasAirlineRuleNote: hasAirlineRuleNotice(resp.responseText),
        genrankQuestionUrl: genrankQuestionUrl(PRIMARY_QUESTION_SLUG),
      };
    });
  }, [bundle, airline, personalKg]);

  const inversionRows = useMemo(
    () => buildRankInversionTable(bundle, airline, personalKg),
    [bundle, airline, personalKg],
  );

  const visibleAirlines = showAllAirlines
    ? AIRLINES
    : AIRLINES.filter((a) => QUICK_AIRLINE_CODES.includes(a.code));

  return (
    <div className="space-y-6">
      {/* Shared Link vs Saved Boarding Pass Banner */}
      {hasSharedParams && savedPass && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
          <span>
            공유된 시험 링크를 보고 있습니다. 기기에 저장된 내 탑승권 카드({savedPass.savedAt})는 덮어쓰지 않았습니다.
          </span>
          <button
            type="button"
            onClick={handleRestoreSavedPass}
            className="touch-target rounded-md bg-[var(--surface-steel)] px-3 py-1 font-bold text-[var(--accent-aviation)]"
          >
            내 저장 카드로 돌아가기
          </button>
        </div>
      )}

      {/* Hero Section with Exact 10-second Trigger Moment */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-3 py-1 font-mono-num text-[11px] font-bold text-[var(--surface-steel)]">
            {bundle ? `GenRank ${bundle.weeksIncluded.length}주 실측 · ${bundle.measurementWeek}주` : '공식 규정 검증 모드'}
          </span>
          {bundle && (() => {
            const keStat = bundle.discovery.airlinePassStats.find((s) => s.airlineCode === 'korean-air');
            return (
              <span className="rounded-full border border-red-300 bg-[var(--status-fail-bg)] px-3 py-1 font-mono-num text-[11px] font-bold text-[var(--status-fail)]">
                대한항공 규격 통과 {keStat ? `${keStat.passCount}/${keStat.totalCatalogMentions} (${keStat.passRate}%)` : '-'} · 바퀴·손잡이 누락 {bundle.discovery.wheelHandleOmissionRate}%
              </span>
            );
          })()}
        </div>

        <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-4xl">
          AI가 &lsquo;기내용 1위&rsquo;라 권한 캐리어,
          <br className="hidden sm:inline" /> 내 항공사 철제틀에 들어갈까?
        </h1>

        <p className="max-w-3xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
          일본·동남아 출국 3일 전 밤, AI가 &lsquo;기내용 1위&rsquo;라 권한 30만 원짜리 캐리어를 결제하기 직전 —
          내가 탈 항공사(대한항공·제주항공·피치항공) 탑승구 철제틀과 저울을 통과할지 10초 만에 시험합니다.
        </p>
      </section>

      {/* Main Stage 01: Gate Sizer Arena */}
      <section className="boarding-card p-4 sm:p-5" aria-labelledby="sizer-heading">
        {/* Airline Selector */}
        <div className="mb-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              STAGE 01 · BOARDING GATE METAL SIZER
            </p>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="touch-target rounded-lg border border-[var(--line-boarding)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]"
              aria-pressed={muted}
            >
              {muted ? '효과음 꺼짐' : '효과음 켜짐 (철제음)'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="항공사 선택">
            {visibleAirlines.map((item) => {
              const active = item.code === airline.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectAirline(item.code)}
                  className={`touch-target rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-[var(--accent-aviation)]'
                      : 'border-[var(--line-boarding)] bg-white text-[var(--ink-primary)] hover:border-[var(--surface-steel)]'
                  }`}
                >
                  {item.nameKo}{' '}
                  <span className="font-mono-num font-medium opacity-80">
                    {item.maxWeightKg}kg
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowAllAirlines((v) => !v)}
              className="touch-target rounded-lg border border-dashed border-[var(--surface-steel)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              {showAllAirlines ? '접기' : '+ 6개 항공사 더 보기'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          {/* Interactive Dual-View Cage */}
          <GateSizerSvg
            airline={airline}
            result={gateResult}
            modelLabel={activeInput.label}
            dropSeq={dropSeq}
            onRequestDrop={() => triggerDropFeedback()}
          />

          {/* Control Ticket Panel */}
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--line-boarding)] bg-[var(--surface-boarding)] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-num text-[11px] font-bold text-[var(--ink-muted)]">
                    현재 시험 캐리어
                  </span>
                  <h2 id="sizer-heading" className="text-lg font-extrabold leading-snug">
                    {activeInput.label}
                  </h2>
                </div>
                {!customMode && (
                  <Link
                    href={`/m/${selectedSpec.key}`}
                    className="shrink-0 rounded-md border border-[var(--surface-steel)] bg-white px-2.5 py-1 text-[11px] font-bold hover:bg-[var(--accent-aviation)]"
                  >
                    10개 항공사표
                  </Link>
                )}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 font-mono-num text-xs">
                <div className="rounded-lg bg-white px-2.5 py-2 border border-[var(--line-boarding)]">
                  <div className="text-[10px] text-[var(--ink-muted)]">외경 (높이×가로×두께)</div>
                  <div className="font-bold">
                    {gateResult.effectiveH}×{gateResult.effectiveW}×{gateResult.effectiveD}cm
                  </div>
                </div>
                <div className="rounded-lg bg-white px-2.5 py-2 border border-[var(--line-boarding)]">
                  <div className="text-[10px] text-[var(--ink-muted)]">빈 캐리어 무게</div>
                  <div className="font-bold">{gateResult.emptyWeightKg.toFixed(2)}kg</div>
                </div>
              </div>

              {!customMode && (
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                  {selectedSpec.specNote}{' '}
                  <a
                    href={genrankEntityUrl(selectedSpec.genrankPrimarySlug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--surface-steel)] underline underline-offset-2"
                  >
                    GenRank ↗
                  </a>
                </p>
              )}

              {/* Primary Action Buttons */}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => triggerDropFeedback()}
                  className="touch-target flex-1 rounded-lg border-2 border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-3 py-2 text-xs font-extrabold text-[var(--surface-steel)] shadow-[0_2px_0_#181b20] hover:brightness-95"
                >
                  철제틀에 다시 넣어 보기
                </button>

                {!customMode && selectedSpec.expandedDCm && (
                  <button
                    type="button"
                    onClick={handleToggleExpand}
                    className={`touch-target rounded-lg border-2 px-3 py-2 text-xs font-bold ${
                      expanded
                        ? 'border-[var(--status-fail)] bg-[var(--status-fail)] text-white'
                        : 'border-[var(--surface-steel)] bg-white text-[var(--surface-steel)]'
                    }`}
                  >
                    {expanded
                      ? `확장 닫기 (${selectedSpec.dCm}cm)`
                      : `확장 지퍼 열기 (${selectedSpec.expandedDCm}cm)`}
                  </button>
                )}
              </div>

              {gateResult.sizeVerdict !== 'PASS' && (
                <button
                  type="button"
                  onClick={() => handleSelectModel(bestAlt.key, false)}
                  className="touch-target mt-2 w-full rounded-lg border border-[var(--status-pass)] bg-[var(--status-pass-bg)] px-3 py-2 text-xs font-bold text-[var(--status-pass)] hover:bg-emerald-100"
                >
                  통과 대안으로 바꿔 넣기: {bestAlt.nameKo} ({bestAlt.hCm}×{bestAlt.wCm}×{bestAlt.dCm}cm · {bestAlt.weightKg}kg) →
                </button>
              )}
            </div>

            {/* Quick Featured Models */}
            <div>
              <p className="mb-1.5 text-xs font-bold text-[var(--ink-primary)]">
                AI 추천 상위 캐리어 바로 넣어 보기
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'travelpro-platinum-elite',
                  'briggs-riley-baseline',
                  'leadvolt-monttak',
                  'rimowa-essential-cabin',
                  'samsonite-c-lite-55-20',
                ].map((key) => {
                  const spec = getLuggageByKey(key);
                  if (!spec) return null;
                  const active = !customMode && modelKey === spec.key;
                  return (
                    <button
                      key={spec.key}
                      type="button"
                      onClick={() => handleSelectModel(spec.key, false)}
                      className={`touch-target rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                        active
                          ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-white'
                          : 'border-[var(--line-boarding)] bg-white text-[var(--ink-primary)] hover:border-[var(--surface-steel)]'
                      }`}
                    >
                      {spec.nameKo}
                    </button>
                  );
                })}
              </div>
              <label className="mt-2 block text-[11px] font-semibold text-[var(--ink-muted)]">
                전체 {LUGGAGE_CATALOG.length}개 실측 모델 선택
                <select
                  value={customMode ? '' : modelKey}
                  onChange={(e) => {
                    if (e.target.value) handleSelectModel(e.target.value, false);
                  }}
                  className="touch-target mt-1 w-full rounded-lg border border-[var(--surface-steel)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)]"
                >
                  {LUGGAGE_CATALOG.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.nameKo} — {item.hCm}×{item.wCm}×{item.dCm}cm / {item.weightKg}kg
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Inline Custom Suitcase Entry */}
            <details className="rounded-xl border border-[var(--line-boarding)] bg-white p-3">
              <summary className="cursor-pointer text-xs font-bold text-[var(--surface-steel)]">
                내 캐리어 치수·무게 직접 재서 시험하기
              </summary>
              <form onSubmit={handleApplyCustom} className="mt-3 space-y-2">
                <div className="grid grid-cols-4 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[var(--ink-muted)]">높이(cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={customH}
                      onChange={(e) => setCustomH(e.target.value)}
                      className="touch-target w-full rounded border border-zinc-300 px-2 font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[var(--ink-muted)]">가로(cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={customW}
                      onChange={(e) => setCustomW(e.target.value)}
                      className="touch-target w-full rounded border border-zinc-300 px-2 font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[var(--ink-muted)]">두께(cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={customD}
                      onChange={(e) => setCustomD(e.target.value)}
                      className="touch-target w-full rounded border border-zinc-300 px-2 font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-[var(--ink-muted)]">무게(kg)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={customKg}
                      onChange={(e) => setCustomKg(e.target.value)}
                      className="touch-target w-full rounded border border-zinc-300 px-2 font-mono-num"
                    />
                  </label>
                </div>
                {customError && <p className="text-xs font-semibold text-[var(--status-fail)]">{customError}</p>}
                <button
                  type="submit"
                  className="touch-target w-full rounded-lg bg-[var(--surface-steel)] px-3 py-2 text-xs font-bold text-[var(--accent-aviation)]"
                >
                  내 캐리어 철제틀에 넣어 보기
                </button>
              </form>
            </details>

            {/* Share + Server Verify Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="touch-target rounded-lg border border-[var(--surface-steel)] bg-white px-3 py-2 text-xs font-bold text-[var(--surface-steel)] hover:bg-zinc-100"
              >
                시험 결과 링크 복사
              </button>
              <button
                type="button"
                onClick={handleRunServerCheck}
                disabled={apiCheckState === 'loading'}
                className="touch-target rounded-lg border border-[var(--line-boarding)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:border-[var(--surface-steel)] disabled:opacity-60"
              >
                {apiCheckState === 'loading' ? '검증 중...' : 'API 규정 재검증'}
              </button>
              <Link
                href={`/airlines/${airline.code}`}
                className="touch-target inline-flex items-center px-2 text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-2"
              >
                {airline.nameKo} 공식 규정 →
              </Link>
            </div>
            {shareNotice && (
              <p className="text-xs font-semibold text-[var(--status-pass)]">{shareNotice}</p>
            )}
            {apiCheckMessage && (
              <p
                className={`text-xs font-semibold ${
                  apiCheckState === 'error'
                    ? 'text-[var(--status-fail)]'
                    : apiCheckState === 'loading'
                      ? 'text-[var(--status-warn)]'
                      : 'text-[var(--status-pass)]'
                }`}
              >
                {apiCheckMessage}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Stage 02: Hanging Luggage Scale */}
      <LuggageScaleMeter
        airline={airline}
        result={gateResult}
        personalKg={personalKg}
        selectedPackedIds={selectedPackedIds}
        onChangePersonalKg={(kg) => {
          setPersonalKg(kg);
          const nextRes = evaluateGateTest(activeInput, airline, {
            expanded: customMode ? false : expanded,
            personalItemKg: kg,
            packedKg,
          });
          if (nextRes.weightVerdict === 'OVERWEIGHT') {
            playGateSound('overload', muted);
            triggerHaptic('overload');
          }
        }}
        onTogglePackedId={handleTogglePackedId}
        onSaveBoardingPass={handleSaveBoardingPass}
        savedPassNotice={savedPassNotice}
      />

      {/* Stage 03: 6-AI Boarding Gate Queue */}
      {bundle ? (
        <AiGateQueue
          items={aiLineup}
          airline={airline}
          measurementWeek={bundle.measurementWeek}
          onSelectModel={(key) => handleSelectModel(key, false)}
        />
      ) : (
        <section className="boarding-card p-5 text-center">
          <p className="text-sm font-bold text-[var(--status-fail)]">
            최신 GenRank 측정 번들을 불러오지 못했습니다.
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            항공사 철제틀·저울 계산기는 공식 규정 기준으로 정상 작동합니다. 잠시 후 다시 시도해 주세요.
          </p>
        </section>
      )}

      {/* Stage 04: Rank Inversion Board */}
      <RankInversionBoard
        rows={inversionRows}
        airline={airline}
        onSelectModel={(key) => handleSelectModel(key, false)}
      />
    </div>
  );
}
