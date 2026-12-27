'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AIRLINES, getAirlineByCode, QUICK_AIRLINE_CODES } from '@/lib/catalog/airlines';
import { getLuggageByKey, LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import {
  buildRankInversionTable,
  evaluateGateTest,
  findBestPassingAlternative,
} from '@/lib/engine/gate-sizer';
import { playGateSound, triggerHaptic } from '@/lib/engine/sound-haptics';
import type { AiGateLineupItem, AirlineCode, ClientArenaPayload, LuggageSpec } from '@/lib/types';
import { buildReturnReminderIcs } from '@/lib/utils/calendar-ics';
import { serializeCheckParams, type CheckState } from '@/lib/utils/check-state';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';
import { genrankQuestionUrl, PRIMARY_QUESTION_SLUG } from '@/lib/utils/urls';
import { DataStateNotice } from '@/components/ui/DataStateNotice';
import { AiGateQueue } from './AiGateQueue';
import { GateClaimTag, type ActiveAiEvidence } from './GateClaimTag';
import { GateSizerSvg } from './GateSizerSvg';
import { LuggageScaleMeter } from './LuggageScaleMeter';
import { RankInversionBoard } from './RankInversionBoard';

const BOARDING_PASS_STORAGE_KEY = 'carryon_gate_boarding_pass_v2';

const ROUTE_PRESETS: Record<string, string> = {
  peach: '서울→오사카 · 피치',
  'jeju-air': '김포→제주 · 제주항공',
  airasia: '인천→방콕 · 에어아시아',
  'korean-air': '미주/유럽 · 대한항공',
};

interface SavedBoardingPass extends CheckState {
  savedAt: string;
}

interface GateSizerArenaProps {
  payload: ClientArenaPayload | null;
  loadStatus: 'ok' | 'empty' | 'error';
  loadReason?: string;
  initialState: CheckState;
  hasSharedParams: boolean;
}

function parseNumOrFallback(raw: string, fallback: number): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : fallback;
}

export function GateSizerArena({
  payload,
  loadStatus,
  loadReason,
  initialState,
  hasSharedParams,
}: GateSizerArenaProps) {
  const [airlineCode, setAirlineCode] = useState<AirlineCode>(initialState.airline);
  const [showAllAirlines, setShowAllAirlines] = useState(
    !QUICK_AIRLINE_CODES.includes(initialState.airline),
  );
  const [customMode, setCustomMode] = useState<boolean>(initialState.mode === 'custom');
  const [modelKey, setModelKey] = useState<string>(initialState.model);
  const [expanded, setExpanded] = useState<boolean>(initialState.expanded);
  const [customH, setCustomH] = useState<string>(String(initialState.h));
  const [customW, setCustomW] = useState<string>(String(initialState.w));
  const [customD, setCustomD] = useState<string>(String(initialState.d));
  const [customKg, setCustomKg] = useState<string>(String(initialState.kg));
  const [personalKg, setPersonalKg] = useState<number>(initialState.personal);
  const [packedKg, setPackedKg] = useState<number>(initialState.packed);

  const [muted, setMuted] = useState<boolean>(false);
  const [dropSeq, setDropSeq] = useState<number>(1);
  const [customError, setCustomError] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [savedPassNotice, setSavedPassNotice] = useState<string | null>(null);
  const [savedPass, setSavedPass] = useState<SavedBoardingPass | null>(null);
  const [viewingShared, setViewingShared] = useState<boolean>(hasSharedParams);

  const [apiCheckState, setApiCheckState] = useState<'idle' | 'loading' | 'slow' | 'ok' | 'error'>('idle');
  const [apiCheckMessage, setApiCheckMessage] = useState<string | null>(null);
  const [returnDate, setReturnDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });

  const [conveyorRunning, setConveyorRunning] = useState<boolean>(false);
  const [conveyorIdx, setConveyorIdx] = useState<number>(-1);
  const conveyorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (conveyorTimerRef.current) clearTimeout(conveyorTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BOARDING_PASS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedBoardingPass;
      if (parsed?.airline && parsed?.mode) {
        setSavedPass(parsed);
        if (!hasSharedParams) {
          if (getAirlineByCode(parsed.airline)) setAirlineCode(parsed.airline);
          setCustomMode(parsed.mode === 'custom');
          if (getLuggageByKey(parsed.model)) setModelKey(parsed.model);
          setExpanded(Boolean(parsed.expanded));
          setCustomH(String(parsed.h ?? 55));
          setCustomW(String(parsed.w ?? 38));
          setCustomD(String(parsed.d ?? 23));
          setCustomKg(String(parsed.kg ?? 3.1));
          if (typeof parsed.personal === 'number') setPersonalKg(parsed.personal);
          if (typeof parsed.packed === 'number') setPackedKg(parsed.packed);
        }
      }
    } catch {
      // ignore storage failure
    }
  }, [hasSharedParams]);

  const stopConveyor = () => {
    if (conveyorTimerRef.current) {
      clearTimeout(conveyorTimerRef.current);
      conveyorTimerRef.current = null;
    }
    setConveyorRunning(false);
  };

  const airline = useMemo(
    () => getAirlineByCode(airlineCode) ?? AIRLINES[0],
    [airlineCode],
  );
  const selectedSpec: LuggageSpec = useMemo(
    () => getLuggageByKey(modelKey) ?? LUGGAGE_CATALOG[0],
    [modelKey],
  );

  const currentCheckState: CheckState = useMemo(
    () => ({
      airline: airlineCode,
      mode: customMode ? 'custom' : 'catalog',
      model: modelKey,
      expanded: customMode ? false : expanded,
      h: parseNumOrFallback(customH, 55),
      w: parseNumOrFallback(customW, 38),
      d: parseNumOrFallback(customD, 23),
      kg: parseNumOrFallback(customKg, 3.1),
      personal: personalKg,
      packed: packedKg,
    }),
    [airlineCode, customMode, modelKey, expanded, customH, customW, customD, customKg, personalKg, packedKg],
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
    () =>
      findBestPassingAlternative(
        airline,
        personalKg,
        customMode ? undefined : selectedSpec.key,
        packedKg,
      ),
    [airline, personalKg, customMode, selectedSpec.key, packedKg],
  );

  const aiLineup: AiGateLineupItem[] = useMemo(() => {
    if (!payload) return [];
    return payload.latestResponses.map((resp) => {
      const matched = resp.matchedEntities
        .map((me) => {
          const spec = getLuggageByKey(me.modelKey);
          if (!spec) return null;
          return {
            spec,
            entitySlug: me.entitySlug,
            excerpt: me.excerpt,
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
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return {
        modelId: resp.modelId,
        surface: resp.surface,
        weekStart: resp.weekStart,
        status: resp.status,
        matchedModels: matched,
        unresolvedEntities: resp.unresolvedEntities,
        rawExcerpt: resp.rawExcerpt,
        hasWheelHandleNote: resp.hasWheelHandleNote,
        hasAirlineCheckAdvice: resp.hasAirlineCheckAdvice,
        hasSpecificAirlineLimit: resp.hasSpecificAirlineLimit,
        genrankQuestionUrl: genrankQuestionUrl(PRIMARY_QUESTION_SLUG),
      };
    });
  }, [payload, airline, personalKg]);

  // Unique latest-week GenRank batch queue
  const batchTrialSummary = useMemo(() => {
    const models: Array<{
      spec: LuggageSpec;
      surfaces: string[];
      verdict: 'PASS' | 'PASS_WITH_ADVISORY' | 'FAIL_OVERSIZE';
      excerpt: string;
      hasWheelHandleNote: boolean;
      hasAirlineCheckAdvice: boolean;
      hasSpecificAirlineLimit: boolean;
    }> = [];
    let unresolvedCount = 0;

    for (const item of aiLineup) {
      unresolvedCount += item.unresolvedEntities.length;
      for (const m of item.matchedModels) {
        const existing = models.find((x) => x.spec.key === m.spec.key);
        if (existing) {
          if (!existing.surfaces.includes(item.surface)) existing.surfaces.push(item.surface);
        } else {
          models.push({
            spec: m.spec,
            surfaces: [item.surface],
            verdict: m.test.sizeVerdict,
            excerpt: m.excerpt || item.rawExcerpt,
            hasWheelHandleNote: item.hasWheelHandleNote,
            hasAirlineCheckAdvice: item.hasAirlineCheckAdvice,
            hasSpecificAirlineLimit: item.hasSpecificAirlineLimit,
          });
        }
      }
    }

    const passCount = models.filter((m) => m.verdict === 'PASS').length;
    const advCount = models.filter((m) => m.verdict === 'PASS_WITH_ADVISORY').length;
    const failCount = models.filter((m) => m.verdict === 'FAIL_OVERSIZE').length;
    return { models, passCount, advCount, failCount, unresolvedCount };
  }, [aiLineup]);

  const activeAiEvidence: ActiveAiEvidence | null = useMemo(() => {
    if (!payload || customMode) return null;
    const entry = batchTrialSummary.models.find((m) => m.spec.key === selectedSpec.key);
    if (!entry) return null;
    return {
      surfaces: entry.surfaces,
      excerpt: entry.excerpt,
      hasWheelHandleNote: entry.hasWheelHandleNote,
      hasAirlineCheckAdvice: entry.hasAirlineCheckAdvice,
      hasSpecificAirlineLimit: entry.hasSpecificAirlineLimit,
      measurementWeek: payload.measurementWeek,
    };
  }, [payload, customMode, batchTrialSummary.models, selectedSpec.key]);

  const triggerDropFeedback = (nextResult = gateResult) => {
    setDropSeq((s) => s + 1);
    const kind =
      nextResult.sizeVerdict === 'FAIL_OVERSIZE'
        ? 'clank'
        : nextResult.weightVerdict === 'OVERWEIGHT'
          ? 'overload'
          : nextResult.sizeVerdict === 'PASS_WITH_ADVISORY'
            ? 'clank'
            : 'chime';
    playGateSound(kind, muted);
    triggerHaptic(kind);
  };

  const handleSelectModel = (key: string, nextExpanded = false, scrollTop = false) => {
    stopConveyor();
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
    if (scrollTop) {
      document.getElementById('sizer-arena')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectAirline = (code: AirlineCode) => {
    stopConveyor();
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

  const handleRunConveyor = () => {
    if (conveyorRunning) {
      stopConveyor();
      return;
    }
    const queue = batchTrialSummary.models;
    if (queue.length === 0) {
      triggerDropFeedback();
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const target = queue.find((m) => m.verdict === 'FAIL_OVERSIZE') ?? queue[0];
      handleSelectModel(target.spec.key, false, false);
      return;
    }

    setConveyorRunning(true);
    setCustomMode(false);
    setCustomError(null);
    setExpanded(false);

    const step = (idx: number) => {
      if (idx >= queue.length) {
        setConveyorRunning(false);
        return;
      }
      const entry = queue[idx];
      setConveyorIdx(idx);
      setModelKey(entry.spec.key);
      const nextRes = evaluateGateTest(
        {
          hCm: entry.spec.hCm,
          wCm: entry.spec.wCm,
          dCm: entry.spec.dCm,
          expandedDCm: entry.spec.expandedDCm,
          weightKg: entry.spec.weightKg,
          label: entry.spec.nameKo,
        },
        airline,
        { expanded: false, personalItemKg: personalKg, packedKg },
      );
      triggerDropFeedback(nextRes);
      conveyorTimerRef.current = setTimeout(() => step(idx + 1), 1100);
    };

    step(0);
  };

  const handleToggleExpand = () => {
    stopConveyor();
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

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    stopConveyor();
    const h = Number(customH);
    const w = Number(customW);
    const d = Number(customD);
    const kg = Number(customKg);
    if (
      !Number.isFinite(h) || h < 20 || h > 120 ||
      !Number.isFinite(w) || w < 10 || w > 90 ||
      !Number.isFinite(d) || d < 5 || d > 60 ||
      !Number.isFinite(kg) || kg < 0 || kg > 15
    ) {
      setCustomError('유효한 외경 치수(높이 20~120, 가로 10~90, 두께 5~60cm)와 무게(0~15kg)를 입력하세요.');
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
    const saved: SavedBoardingPass = {
      ...currentCheckState,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    try {
      window.localStorage.setItem(BOARDING_PASS_STORAGE_KEY, JSON.stringify(saved));
      setSavedPass(saved);
      setViewingShared(false);
      setSavedPassNotice(`저장 완료 (${saved.savedAt}) · 귀국 전 이 기기에서 다시 확인하세요.`);
    } catch {
      setSavedPassNotice('브라우저 저장 공간을 사용할 수 없습니다.');
    }
  };

  const handleRestoreSavedPass = () => {
    stopConveyor();
    if (!savedPass) return;
    setAirlineCode(savedPass.airline);
    setCustomMode(savedPass.mode === 'custom');
    setModelKey(savedPass.model);
    setExpanded(savedPass.expanded);
    setCustomH(String(savedPass.h));
    setCustomW(String(savedPass.w));
    setCustomD(String(savedPass.d));
    setCustomKg(String(savedPass.kg));
    setPersonalKg(savedPass.personal);
    setPackedKg(savedPass.packed);
    setViewingShared(false);
    setDropSeq((s) => s + 1);
    window.history.replaceState(null, '', '/');
  };

  const shareQueryString = useMemo(() => serializeCheckParams(currentCheckState).toString(), [currentCheckState]);
  const tagPngUrl = useMemo(
    () => `/api/og?type=check&${shareQueryString}&download=1`,
    [shareQueryString],
  );

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?${shareQueryString}`;
    const label = customMode ? '내 캐리어' : selectedSpec.nameKo;
    const summaryText = `[기내용이라며] ${label} → ${airline.nameKo} ${
      gateResult.weightVerdict === 'OVERWEIGHT'
        ? '무게 초과'
        : gateResult.sizeVerdict === 'PASS'
          ? '기내 반입 통과'
          : gateResult.sizeVerdict === 'PASS_WITH_ADVISORY'
            ? '합산 통과(주의)'
            : '규격 초과'
    } (총 ${gateResult.totalWeightKg}kg / ${airline.maxWeightKg}kg)`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: '기내용이라며', text: summaryText, url: shareUrl });
        setShareNotice('공유 창을 열었습니다.');
        return;
      } catch {
        // fallback
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareNotice('현재 치수·무게·판정 태그 링크를 복사했습니다.');
    } catch {
      setShareNotice(shareUrl);
    }
  };

  const handleReducePackedToPass = () => {
    stopConveyor();
    const maxPackedGrams = Math.max(
      0,
      gateResult.maxWeightGrams - Math.round(gateResult.baseWeightKg * 1000),
    );
    const safePackedKg = Math.floor(maxPackedGrams / 10) / 100;
    setPackedKg(safePackedKg);
    const nextRes = evaluateGateTest(activeInput, airline, {
      expanded: customMode ? false : expanded,
      personalItemKg: personalKg,
      packedKg: safePackedKg,
    });
    triggerDropFeedback(nextRes);
  };

  const handleDownloadCalendarReminder = () => {
    const shareUrl = `${window.location.origin}/?${shareQueryString}`;
    const ics = buildReturnReminderIcs({
      airlineNameKo: airline.nameKo,
      modelLabel: activeInput.label,
      shareUrl,
      remainingAfterPackedKg: gateResult.remainingAfterPackedKg,
      returnDate: returnDate || undefined,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carryon-gate-${airline.code}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setSavedPassNotice(
      returnDate
        ? `귀국 전날(${returnDate} 출국 기준 21:00) 캘린더 알림(.ics)을 내려받았습니다.`
        : '3일 후 수하물 재확인 캘린더 알림(.ics)을 내려받았습니다.',
    );
  };

  const handleRunServerCheck = async () => {
    setApiCheckState('loading');
    setApiCheckMessage('서버에서 동일 계산식으로 다시 계산 중...');
    const controller = new AbortController();
    const slowTimer = setTimeout(() => {
      setApiCheckState('slow');
      setApiCheckMessage('응답이 평소보다 느립니다 (1.2초 초과). 서버 재검산 결과를 기다리는 중입니다...');
    }, 1200);
    const abortTimer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(`/api/check?${shareQueryString}`, { signal: controller.signal });
      clearTimeout(slowTimer);
      if (!res.ok) {
        setApiCheckState('error');
        setApiCheckMessage(`재검산 API 오류 (HTTP ${res.status}). 입력값을 확인하고 잠시 후 다시 시도하세요.`);
        return;
      }
      const data = await res.json();
      const sRes = data.result;
      const matches =
        Boolean(sRes) &&
        sRes.totalWeightGrams === gateResult.totalWeightGrams &&
        sRes.sizeVerdict === gateResult.sizeVerdict &&
        sRes.weightVerdict === gateResult.weightVerdict &&
        sRes.overallPass === gateResult.overallPass;

      if (matches) {
        setApiCheckState('ok');
        setApiCheckMessage(
          `서버 재검산 일치 · 총 ${sRes.totalWeightKg}kg / ${data.airline?.maxWeightKg}kg (${data.measurementWeek ?? '최신'}주 · ${data.storageSource ?? 'local'})`,
        );
      } else {
        setApiCheckState('error');
        setApiCheckMessage(
          `서버 재검산 불일치 · 화면 ${gateResult.totalWeightKg}kg(${gateResult.overallPass ? '통과' : '초과'}) vs 서버 ${sRes?.totalWeightKg ?? '?'}kg(${sRes?.overallPass ? '통과' : '초과'})`,
        );
      }
    } catch {
      clearTimeout(slowTimer);
      setApiCheckState('error');
      setApiCheckMessage('네트워크 지연 또는 연결 오류로 재검산 요청이 중단되었습니다.');
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(abortTimer);
    }
  };

  const inversionRows = useMemo(
    () => (payload ? buildRankInversionTable(payload.discovery, airline, personalKg) : []),
    [payload, airline, personalKg],
  );

  const visibleAirlines = showAllAirlines
    ? AIRLINES
    : AIRLINES.filter((a) => QUICK_AIRLINE_CODES.includes(a.code));

  return (
    <div className="space-y-7">
      {viewingShared && savedPass && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
          <span>
            공유된 수하물 태그를 보고 있습니다. 기기에 저장된 내 탑승권 카드({savedPass.savedAt})는 유지됩니다.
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

      {/* Ultra-Clean Above-the-Fold Route Selector */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-4xl">
            내가 탈 비행기, AI가 권한 캐리어 몇 개나 들어갈까?
          </h1>
          {payload && (
            <span className="font-mono-num text-[11px] font-bold text-[var(--ink-muted)]">
              {payload.measurementWeek}주 실측 기준
            </span>
          )}
        </div>

        <p className="max-w-3xl text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
          출국 사흘 전 결제 직전 — 노선만 고르면 이번 주 AI 6곳의 추천 캐리어가 탑승구 철제틀과 저울을 통과하는지 바로 판정하고 수하물 태그를 발급합니다.
        </p>

        {/* 1-Tap Route Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5" role="tablist" aria-label="탑승 노선 및 항공사 선택">
          {visibleAirlines.map((item) => {
            const active = item.code === airline.code;
            const presetLabel = ROUTE_PRESETS[item.code] ?? item.nameKo.replace('(구 티웨이)', '');
            return (
              <button
                key={item.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectAirline(item.code)}
                className={`touch-target rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-[var(--accent-aviation)]'
                    : 'border-[var(--line-boarding)] bg-white text-[var(--ink-primary)] hover:border-[var(--surface-steel)]'
                }`}
              >
                {presetLabel}{' '}
                <span className="font-mono-num font-medium opacity-80">{item.maxWeightKg}kg</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAllAirlines((v) => !v)}
            className="touch-target rounded-lg border border-dashed border-[var(--surface-steel)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
          >
            {showAllAirlines ? '노선 접기' : '+ 5개 항공사'}
          </button>
        </div>
        {/* Above-the-fold Primary Conveyor Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleRunConveyor}
            className={`touch-target flex-1 rounded-lg border-2 border-[var(--surface-steel)] px-3.5 py-2 text-xs font-extrabold shadow-[0_2px_0_#181b20] transition sm:flex-none sm:text-sm ${
              conveyorRunning
                ? 'bg-[var(--status-fail)] text-white'
                : 'bg-[var(--accent-aviation)] text-[var(--surface-steel)] hover:brightness-95'
            }`}
          >
            {conveyorRunning
              ? `철제틀 순차 투입 중 (${conveyorIdx + 1}/${batchTrialSummary.models.length}) · 정지`
              : '이번 주 AI 추천 차례로 철제틀 투입 ▶'}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="touch-target rounded-lg border border-[var(--line-boarding)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]"
            aria-pressed={muted}
          >
            {muted ? '음소거' : '효과음'}
          </button>
          {payload && batchTrialSummary.models.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] font-bold">
              <span className="text-[var(--status-pass)]">통과 {batchTrialSummary.passCount}</span>
              {batchTrialSummary.advCount > 0 && (
                <span className="text-[var(--status-warn)]">· 합산주의 {batchTrialSummary.advCount}</span>
              )}
              <span className="text-[var(--status-fail)]">· 초과 {batchTrialSummary.failCount}</span>
              <span className="text-zinc-600">· 확인필요 {batchTrialSummary.unresolvedCount}</span>
            </div>
          )}
        </div>
      </section>

      {/* Main Stage: Metal Sizer Cage + Live Airport Baggage Claim Tag */}
      <section
        id="sizer-arena"
        className="grid grid-cols-1 gap-5 lg:grid-cols-[1.12fr_0.88fr] lg:items-start"
        aria-label="탑승구 철제틀과 수하물 판정 태그"
      >
        <div className="space-y-3">
          <GateSizerSvg
            airline={airline}
            result={gateResult}
            modelLabel={activeInput.label}
            dropSeq={dropSeq}
            onRequestDrop={() => triggerDropFeedback()}
          />

          {/* Latest-week AI Recommended Model Chips */}
          {payload && batchTrialSummary.models.length > 0 && (
            <div className="rounded-xl border border-[var(--surface-steel)] bg-white p-3">
              <div className="mb-2 text-[11px] font-bold text-[var(--ink-muted)]">
                {payload.measurementWeek}주 AI 추천 캐리어 눌러 바로 투입 ({airline.nameKo.replace('(구 티웨이)', '')} 기준)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {batchTrialSummary.models.map(({ spec, verdict, surfaces }, idx) => {
                  const active = !customMode && modelKey === spec.key;
                  const dotColor =
                    verdict === 'FAIL_OVERSIZE'
                      ? 'bg-[var(--status-fail)]'
                      : verdict === 'PASS_WITH_ADVISORY'
                        ? 'bg-[var(--status-warn)]'
                        : 'bg-[var(--status-pass)]';
                  return (
                    <button
                      key={spec.key}
                      type="button"
                      onClick={() => handleSelectModel(spec.key, false, false)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-white'
                          : conveyorRunning && idx === conveyorIdx
                            ? 'border-[var(--accent-aviation)] bg-amber-50 text-[var(--surface-steel)]'
                            : 'border-[var(--line-boarding)] bg-[var(--surface-boarding)] text-[var(--ink-primary)] hover:border-[var(--surface-steel)]'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
                      <span>{spec.nameKo}</span>
                      <span className="text-[10px] opacity-70">{formatSurfaceLabel(surfaces[0])}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tucked Secondary Controls Drawer (reduces first-fold clutter!) */}
          <details
            className="rounded-xl border border-[var(--line-boarding)] bg-white px-4 py-2.5"
            open={customMode || apiCheckState === 'error' || apiCheckState === 'slow'}
          >
            <summary className="min-h-[36px] cursor-pointer py-1 text-xs font-bold text-[var(--surface-steel)]">
              다른 캐리어 선택({LUGGAGE_CATALOG.length}종) · 내 가방 직접 재기 · 서버 재검산
            </summary>
            <div className="mt-3 space-y-4 border-t border-dashed border-[var(--line-boarding)] pt-3">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)]">
                제조사 공식 사양 확인 {LUGGAGE_CATALOG.length}개 SKU 선택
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

              <form onSubmit={handleApplyCustom} className="space-y-2">
                <p className="text-[11px] font-bold text-[var(--surface-steel)]">
                  내 캐리어 바퀴·손잡이 포함 외경 직접 입력
                </p>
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
                      step="0.01"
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
                  내 캐리어 규격틀에 넣어 보기
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[var(--line-boarding)] pt-2">
                <button
                  type="button"
                  onClick={handleRunServerCheck}
                  disabled={apiCheckState === 'loading' || apiCheckState === 'slow'}
                  className="touch-target rounded-lg border border-[var(--surface-steel)] bg-[var(--surface-boarding)] px-3 py-2 text-xs font-bold text-[var(--surface-steel)] disabled:opacity-60"
                >
                  {apiCheckState === 'loading' || apiCheckState === 'slow'
                    ? '서버 재검산 중...'
                    : '서버 동일 계산식 재검산'}
                </button>
                <Link
                  href={`/airlines/${airline.code}`}
                  className="touch-target inline-flex items-center px-2 text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-2"
                >
                  {airline.nameKo.replace('(구 티웨이)', '')} 공식 규정 전체 →
                </Link>
              </div>
              {apiCheckMessage && (
                <p
                  role={apiCheckState === 'error' ? 'alert' : 'status'}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    apiCheckState === 'error'
                      ? 'bg-[var(--status-fail-bg)] text-[var(--status-fail)]'
                      : apiCheckState === 'slow' || apiCheckState === 'loading'
                        ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                        : 'bg-[var(--status-pass-bg)] text-[var(--status-pass)]'
                  }`}
                >
                  {apiCheckMessage}
                </p>
              )}
            </div>
          </details>
        </div>

        {/* Live Baggage Claim Tag */}
        <GateClaimTag
          airline={airline}
          result={gateResult}
          modelLabel={activeInput.label}
          selectedSpec={selectedSpec}
          customMode={customMode}
          expanded={expanded}
          bestAlt={bestAlt}
          aiEvidence={activeAiEvidence}
          tagPngUrl={tagPngUrl}
          returnDate={returnDate}
          shareNotice={shareNotice}
          savedPassNotice={savedPassNotice}
          onChangeReturnDate={setReturnDate}
          onToggleExpand={handleToggleExpand}
          onSwapBestAlt={() => {
            if (bestAlt) handleSelectModel(bestAlt.key, false);
          }}
          onReducePackedToPass={handleReducePackedToPass}
          onShare={handleShare}
          onSaveBoardingPass={handleSaveBoardingPass}
          onDownloadCalendarReminder={handleDownloadCalendarReminder}
          dropSeq={dropSeq}
        />
      </section>

      {/* Stage 02: Proportional Hanging Luggage Scale */}
      <LuggageScaleMeter
        airline={airline}
        result={gateResult}
        personalKg={personalKg}
        packedKg={packedKg}
        returnDate={returnDate}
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
        onChangePackedKg={(kg) => {
          setPackedKg(kg);
          const nextRes = evaluateGateTest(activeInput, airline, {
            expanded: customMode ? false : expanded,
            personalItemKg: personalKg,
            packedKg: kg,
          });
          if (nextRes.weightVerdict === 'OVERWEIGHT') {
            playGateSound('overload', muted);
            triggerHaptic('overload');
          }
        }}
        onChangeReturnDate={setReturnDate}
        onSaveBoardingPass={handleSaveBoardingPass}
        onDownloadCalendarReminder={handleDownloadCalendarReminder}
        savedPassNotice={savedPassNotice}
      />

      {/* Explicit Empty / Error State Notices (offline sizer & scale stay usable) */}
      {loadStatus === 'error' ? (
        <DataStateNotice
          variant="error"
          title="GenRank.com 보관 데이터를 불러오지 못했습니다"
          description={
            loadReason ||
            '일시적인 저장소 또는 네트워크 오류입니다. 위 항공사 규격틀·저울 계산기는 공식 규정 기준으로 정상 작동합니다.'
          }
          retryHref="/"
          actionLabel="다시 불러오기"
        />
      ) : loadStatus === 'empty' || !payload ? (
        <DataStateNotice
          variant="empty"
          title="표시할 주간 GenRank.com 측정 응답이 없습니다"
          description={
            loadReason ||
            '이번 주 AI 추천 목록이 아직 수집되지 않았습니다. 직접 입력 또는 14개 확정 SKU 선택으로 규격틀 시험을 이용하세요.'
          }
          retryHref="/"
          actionLabel="새로 고침"
        />
      ) : (
        <>
          <AiGateQueue
            items={aiLineup}
            airline={airline}
            measurementWeek={payload.measurementWeek}
            onSelectModel={(key) => handleSelectModel(key, false, true)}
          />
          <RankInversionBoard
            rows={inversionRows}
            airline={airline}
            onSelectModel={(key) => handleSelectModel(key, false, true)}
          />
        </>
      )}
    </div>
  );
}
