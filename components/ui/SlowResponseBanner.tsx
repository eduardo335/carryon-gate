'use client';

import { useEffect, useState } from 'react';

interface SlowResponseBannerProps {
  delayMs?: number;
  label?: string;
}

export function SlowResponseBanner({
  delayMs = 1500,
  label = '응답이 평소보다 느립니다 — GenRank.com 보관 데이터 연결을 기다리는 중입니다...',
}: SlowResponseBannerProps) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  if (!isSlow) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 border-y-2 border-[var(--accent-aviation)] bg-[#1f242b] px-4 py-3 text-xs text-zinc-100"
    >
      <div className="flex items-center gap-2 font-semibold">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-aviation)]" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="touch-target rounded-md bg-[var(--accent-aviation)] px-3 py-1 font-extrabold text-[var(--surface-steel)]"
      >
        다시 불러오기
      </button>
    </div>
  );
}
