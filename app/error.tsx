'use client';

import { useEffect } from 'react';
import { DataStateNotice } from '@/components/ui/DataStateNotice';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl py-8">
      <DataStateNotice
        variant="error"
        title="GenRank.com 데이터 요청에 실패했습니다"
        description="일시적인 저장소 또는 네트워크 오류로 화면을 표시하지 못했습니다. 아래 버튼으로 다시 시도하거나 탑승구 철제틀 시험 화면으로 이동해 주세요."
        actionLabel="다시 요청하기"
        onRetry={reset}
      />
    </div>
  );
}
