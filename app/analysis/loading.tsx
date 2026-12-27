import { SlowResponseBanner } from '@/components/ui/SlowResponseBanner';

export default function AnalysisLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="8주 실측 리포트 불러오는 중">
      <div className="flap-strip rounded-xl px-4 py-3 text-xs text-zinc-200">
        <span className="font-mono-num font-bold text-[var(--accent-aviation)]">REPORT LOADING</span>
        <span className="ml-2">8주 실측 검산 리포트를 불러오는 중입니다...</span>
      </div>
      <SlowResponseBanner />
      <div className="space-y-3 border-y border-[var(--line-boarding)] py-4">
        <div className="h-8 w-3/4 animate-pulse rounded bg-[#e8e2d5]" />
        <div className="h-16 w-full animate-pulse rounded bg-[#efeae0]" />
        <div className="h-40 w-full animate-pulse rounded bg-[#efeae0]" />
      </div>
    </div>
  );
}
