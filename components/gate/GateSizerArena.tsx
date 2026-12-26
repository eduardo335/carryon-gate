'use client';

import { useEffect, useMemo, useState } from 'react';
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
import { genrankEntityUrl, genrankQuestionUrl, PRIMARY_QUESTION_SLUG } from '@/lib/utils/urls';
import { AiGateQueue } from './AiGateQueue';
import { GateSizerSvg } from './GateSizerSvg';
import { LuggageScaleMeter } from './LuggageScaleMeter';
import { RankInversionBoard } from './RankInversionBoard';

const BOARDING_PASS_STORAGE_KEY = 'carryon_gate_boarding_pass_v2';

interface SavedBoardingPass extends CheckState {
  savedAt: string;
}

interface GateSizerArenaProps {
  payload: ClientArenaPayload | null;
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

  const [apiCheckState, setApiCheckState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [apiCheckMessage, setApiCheckMessage] = useState<string | null>(null);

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
    () => findBestPassingAlternative(airline, personalKg, customMode ? undefined : selectedSpec.key),
    [airline, personalKg, customMode, selectedSpec.key],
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

  // Unique latest-week GenRank batch pills for the first-screen simultaneous trial
  const batchTrialSummary = useMemo(() => {
    const seen = new Set<string>();
    const models: Array<{
      spec: LuggageSpec;
      surfaces: string[];
      verdict: 'PASS' | 'PASS_WITH_ADVISORY' | 'FAIL_OVERSIZE';
    }> = [];
    let unresolvedCount = 0;

    for (const item of aiLineup) {
      unresolvedCount += item.unresolvedEntities.length;
      for (const m of item.matchedModels) {
        const existing = models.find((x) => x.spec.key === m.spec.key);
        const surfLabel = formatSurfaceLabel(item.surface);
        if (existing) {
          if (!existing.surfaces.includes(surfLabel)) existing.surfaces.push(surfLabel);
        } else if (!seen.has(m.spec.key)) {
          seen.add(m.spec.key);
          models.push({ spec: m.spec, surfaces: [surfLabel], verdict: m.test.sizeVerdict });
        }
      }
    }

    const passCount = models.filter((m) => m.verdict === 'PASS').length;
    const advCount = models.filter((m) => m.verdict === 'PASS_WITH_ADVISORY').length;
    const failCount = models.filter((m) => m.verdict === 'FAIL_OVERSIZE').length;
    return { models, passCount, advCount, failCount, unresolvedCount };
  }, [aiLineup]);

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

  const handleBatchTrial = () => {
    const firstFail = batchTrialSummary.models.find((m) => m.verdict === 'FAIL_OVERSIZE');
    const target = firstFail ?? batchTrialSummary.models[0];
    if (target) {
      handleSelectModel(target.spec.key, false, true);
    } else {
      triggerDropFeedback();
    }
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

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleShare = async () => {
    const qs = serializeCheckParams(currentCheckState);
    const shareUrl = `${window.location.origin}/?${qs.toString()}`;
    const label = customMode ? '내 캐리어' : selectedSpec.nameKo;
    const summaryText = `[기내용이라며] ${label} → ${airline.nameKo} ${
      gateResult.weightVerdict === 'OVERWEIGHT'
        ? '무게 초과'
        : gateResult.sizeVerdict === 'PASS'
          ? '공시 규격 통과'
          : gateResult.sizeVerdict === 'PASS_WITH_ADVISORY'
            ? '합산 통과(주의)'
            : '공시 규격 초과'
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
      setShareNotice('현재 치수·무게가 포함된 시험 결과 링크를 복사했습니다.');
    } catch {
      setShareNotice(shareUrl);
    }
  };

  const handleDownloadCalendarReminder = () => {
    const qs = serializeCheckParams(currentCheckState);
    const shareUrl = `${window.location.origin}/?${qs.toString()}`;
    const ics = buildReturnReminderIcs({
      airlineNameKo: airline.nameKo,
      modelLabel: activeInput.label,
      shareUrl,
      remainingAfterPackedKg: gateResult.remainingAfterPackedKg,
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
    setSavedPassNotice('캘린더 알림(.ics)을 내려받았습니다. 귀국 전날 면세품 무게를 더해 다시 열어 보세요.');
  };

  const handleRunServerCheck = async () => {
    setApiCheckState('loading');
    setApiCheckMessage('서버에서 동일 계산식으로 다시 계산 중...');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const qs = serializeCheckParams(currentCheckState);
      const res = await fetch(`/api/check?${qs.toString()}`, { signal: controller.signal });
      if (!res.ok) {
        setApiCheckState('error');
        setApiCheckMessage(`재검산 오류 (HTTP ${res.status}). 잠시 후 다시 시도하세요.`);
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
      setApiCheckState('error');
      setApiCheckMessage('네트워크 지연 또는 연결 오류로 재검산에 실패했습니다.');
    } finally {
      clearTimeout(timer);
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
    <div className="space-y-6">
      {viewingShared && savedPass && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
          <span>
            공유된 시험 링크를 보고 있습니다. 기기에 저장된 내 탑승권 카드({savedPass.savedAt})는 유지됩니다.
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

      {/* Compact Above-the-Fold Hero (keeps CTA inside 375px first screen!) */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[var(--surface-steel)]">
            {payload ? `GenRank ${payload.measurementWeek}주 실측` : '공식 규정 검증'}
          </span>
          {payload && (
            <span className="rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[var(--ink-primary)]">
              외경 기준 누락 {payload.discovery.wheelHandleOmissionCount}/{payload.discovery.totalOkResponses} (
              {payload.discovery.wheelHandleOmissionRate}%)
            </span>
          )}
        </div>

        <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-4xl">
          AI가 추천한 기내용 캐리어,
          <br className="hidden sm:inline" /> 내가 탈 비행기에는 몇 개나 들어갈까?
        </h1>

        <p className="max-w-3xl text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
          출국 사흘 전 결제 직전 — 이번 주 6개 AI 답변에서 확인된 캐리어를 내 항공사 규격틀과 저울에 바로 넣어 봅니다.
        </p>

        {/* Airline Quick Tabs + Immediate Primary Action above the fold */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1" role="tablist" aria-label="항공사 선택">
          {visibleAirlines.map((item) => {
            const active = item.code === airline.code;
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
                {item.nameKo.replace('(구 티웨이)', '')}{' '}
                <span className="font-mono-num font-medium opacity-80">{item.maxWeightKg}kg</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAllAirlines((v) => !v)}
            className="touch-target rounded-lg border border-dashed border-[var(--surface-steel)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
          >
            {showAllAirlines ? '접기' : '+ 5개 항공사'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBatchTrial}
            className="touch-target rounded-lg border-2 border-[var(--surface-steel)] bg-[var(--accent-aviation)] px-4 py-2 text-xs font-extrabold text-[var(--surface-steel)] shadow-[0_2px_0_#181b20] hover:brightness-95 sm:text-sm"
          >
            이번 주 AI 추천 일괄 철제틀 시험 →
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="touch-target rounded-lg border border-[var(--line-boarding)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]"
            aria-pressed={muted}
          >
            {muted ? '효과음 꺼짐' : '효과음 켜짐'}
          </button>
        </div>

        {/* Live GenRank Batch Trial Summary Bar */}
        {payload && batchTrialSummary.models.length > 0 && (
          <div className="rounded-xl border border-[var(--surface-steel)] bg-white p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[var(--surface-steel)]">
                {payload.measurementWeek}주 AI 추천 ({airline.nameKo} 기준):
              </span>
              <div className="flex flex-wrap gap-1.5 font-mono-num text-[11px] font-bold">
                <span className="rounded bg-[var(--status-pass-bg)] px-2 py-0.5 text-[var(--status-pass)]">
                  통과 {batchTrialSummary.passCount}
                </span>
                {batchTrialSummary.advCount > 0 && (
                  <span className="rounded bg-[var(--status-warn-bg)] px-2 py-0.5 text-[var(--status-warn)]">
                    합산주의 {batchTrialSummary.advCount}
                  </span>
                )}
                <span className="rounded bg-[var(--status-fail-bg)] px-2 py-0.5 text-[var(--status-fail)]">
                  초과 {batchTrialSummary.failCount}
                </span>
                <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-700">
                  확인필요 {batchTrialSummary.unresolvedCount}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {batchTrialSummary.models.map(({ spec, verdict, surfaces }) => {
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
                    onClick={() => handleSelectModel(spec.key, false, true)}
                    className={`touch-target inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      active
                        ? 'border-[var(--surface-steel)] bg-[var(--surface-steel)] text-white'
                        : 'border-[var(--line-boarding)] bg-[var(--surface-boarding)] text-[var(--ink-primary)] hover:border-[var(--surface-steel)]'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
                    <span>{spec.nameKo}</span>
                    <span className="text-[10px] opacity-70">({surfaces[0]})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Main Interactive Sizer Arena */}
      <section id="sizer-arena" className="boarding-card p-4 sm:p-5" aria-labelledby="sizer-heading">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <GateSizerSvg
            airline={airline}
            result={gateResult}
            modelLabel={activeInput.label}
            dropSeq={dropSeq}
            onRequestDrop={() => triggerDropFeedback()}
          />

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
                    className="inline-flex min-h-[36px] shrink-0 items-center rounded-md border border-[var(--surface-steel)] bg-white px-2.5 py-1 text-[11px] font-bold hover:bg-[var(--accent-aviation)]"
                  >
                    9개 항공사표
                  </Link>
                )}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 font-mono-num text-xs">
                <div className="rounded-lg border border-[var(--line-boarding)] bg-white px-2.5 py-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">외경 (높이×가로×두께)</div>
                  <div className="font-bold">
                    {gateResult.effectiveH}×{gateResult.effectiveW}×{gateResult.effectiveD}cm
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--line-boarding)] bg-white px-2.5 py-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">빈 캐리어 무게</div>
                  <div className="font-bold">{gateResult.emptyWeightKg.toFixed(2)}kg</div>
                </div>
              </div>

              {!customMode && (
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                  {selectedSpec.specNote}{' '}
                  <a
                    href={selectedSpec.officialSpecUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[28px] items-center font-semibold text-[var(--surface-steel)] underline underline-offset-2"
                  >
                    제조사 사양 ↗
                  </a>{' '}
                  <a
                    href={genrankEntityUrl(selectedSpec.genrankPrimarySlug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[28px] items-center font-semibold text-[var(--surface-steel)] underline underline-offset-2"
                  >
                    GenRank ↗
                  </a>
                </p>
              )}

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
                      : `확장 지퍼 열기 (${selectedSpec.expandedIsApprox ? '약 ' : ''}${selectedSpec.expandedDCm}cm)`}
                  </button>
                )}
              </div>

              {gateResult.sizeVerdict === 'FAIL_OVERSIZE' && (
                <button
                  type="button"
                  onClick={() => handleSelectModel(bestAlt.key, false)}
                  className="touch-target mt-2 w-full rounded-lg border border-[var(--status-pass)] bg-[var(--status-pass-bg)] px-3 py-2 text-xs font-bold text-[var(--status-pass)] hover:bg-emerald-100"
                >
                  통과 대안으로 바꿔 넣기: {bestAlt.nameKo} ({bestAlt.weightKg}kg) →
                </button>
              )}
            </div>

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

            {/* Custom Measurement */}
            <details className="rounded-xl border border-[var(--line-boarding)] bg-white p-3" open={customMode}>
              <summary className="min-h-[32px] cursor-pointer text-xs font-bold text-[var(--surface-steel)]">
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
            </details>

            {/* Share + Server Verify */}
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
                {apiCheckState === 'loading' ? '재검산 중...' : '서버 동일 계산식 재검산'}
              </button>
              <Link
                href={`/airlines/${airline.code}`}
                className="touch-target inline-flex items-center px-2 text-xs font-semibold text-[var(--ink-muted)] underline underline-offset-2"
              >
                {airline.nameKo.replace('(구 티웨이)', '')} 공식 규정 →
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
        packedKg={packedKg}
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
        onSaveBoardingPass={handleSaveBoardingPass}
        onDownloadCalendarReminder={handleDownloadCalendarReminder}
        savedPassNotice={savedPassNotice}
      />

      {/* Stage 03: 6-AI Boarding Gate Queue */}
      {payload ? (
        <AiGateQueue
          items={aiLineup}
          airline={airline}
          measurementWeek={payload.measurementWeek}
          onSelectModel={(key) => handleSelectModel(key, false, true)}
        />
      ) : (
        <section className="boarding-card p-5 text-center">
          <p className="text-sm font-bold text-[var(--status-fail)]">
            최신 GenRank 측정 번들을 불러오지 못했습니다.
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            항공사 규격틀·저울 계산기는 공식 규정 기준으로 정상 작동합니다. 순위 역전 보드는 정상 데이터 수신 시에만 표시합니다.
          </p>
        </section>
      )}

      {/* Stage 04: Rank Inversion Board (hidden when payload missing) */}
      {payload && (
        <RankInversionBoard
          rows={inversionRows}
          airline={airline}
          onSelectModel={(key) => handleSelectModel(key, false, true)}
        />
      )}
    </div>
  );
}
