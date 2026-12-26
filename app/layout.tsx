import type { Metadata } from 'next';
import Link from 'next/link';
import { CATEGORY_SLUG, genrankCategoryUrl, SITE_URL } from '@/lib/utils/urls';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: '기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험',
    template: '%s | 기내용이라며',
  },
  description:
    '일본·동남아 출국 3일 전 밤, AI가 기내용 1위라 권한 캐리어를 결제하기 직전 — 내가 탈 항공사 탑승구 철제틀과 저울을 통과할지 10초 만에 시험합니다.',
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: '기내용이라며',
    title: '기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험',
    description:
      'AI가 권한 기내용 캐리어, 바퀴·손잡이 포함 실측 치수로 대한항공·제주항공·피치항공 철제틀과 7kg 저울에 직접 넣어 보세요.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Noto+Sans+KR:wght@400;500;700;900&family=Space+Grotesk:wght@600;700&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[var(--surface-boarding)] text-[var(--ink-primary)]">
        <header className="sticky top-0 z-40 border-b-2 border-[var(--surface-steel)] bg-[var(--surface-steel)] text-[#f9fafb]">
          <div className="hazard-stripe h-1.5 w-full" aria-hidden="true" />
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">
            <Link href="/" className="flex items-center gap-2.5 whitespace-nowrap">
              <span className="inline-flex items-center justify-center rounded bg-[var(--accent-aviation)] px-2 py-0.5 font-mono-num text-xs font-bold text-[var(--accent-aviation-ink)]">
                GATE
              </span>
              <span className="font-display text-base font-bold tracking-tight sm:text-lg">
                기내용이라며
              </span>
            </Link>
            <nav
              aria-label="주요 메뉴"
              className="flex items-center gap-1 overflow-x-auto text-xs font-medium sm:gap-2 sm:text-sm"
            >
              <Link
                href="/"
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white"
              >
                철제틀 시험
              </Link>
              <Link
                href="/analysis"
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white"
              >
                8주 실측
              </Link>
              <Link
                href="/airlines/peach"
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white"
              >
                항공사 규정
              </Link>
              <Link
                href={`/c/${CATEGORY_SLUG}`}
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white"
              >
                질문 모음
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>

        <footer className="mt-12 border-t-2 border-[var(--surface-steel)] bg-[var(--surface-card)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-[var(--ink-primary)]">
                데이터 출처:{' '}
                <a
                  href={genrankCategoryUrl(CATEGORY_SLUG)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-zinc-400 underline-offset-2 hover:text-[var(--ink-primary)]"
                >
                  GenRank.com
                </a>{' '}
                (여행가방·캐리어 카테고리 · 한국어 측정 데이터)
              </p>
              <p>
                항공사 규정 및 제조사 외경·공차 무게는 2026-12-26 기준 공식 페이지를 확인해 반영했으며,
                실제 기종·운임·현장 계측에 따라 다를 수 있습니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 font-medium">
              <Link href="/analysis" className="hover:underline">
                8주 실측 리포트
              </Link>
              <Link href={`/c/${CATEGORY_SLUG}`} className="hover:underline">
                카테고리 매트릭스
              </Link>
              <a
                href={genrankCategoryUrl(CATEGORY_SLUG)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                GenRank 원문 ↗
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
