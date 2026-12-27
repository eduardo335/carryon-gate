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
    '출국 사흘 전, 기내용 캐리어 결제 버튼을 누르기 전에 — AI가 추천한 캐리어를 내가 탈 항공사 규격틀과 저울에 넣어 공시 규격 통과와 남은 짐 무게를 확인합니다.',
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: '기내용이라며',
    title: '기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험',
    description:
      'AI가 추천한 기내용 캐리어, 제조사 공개 외경과 공차 무게로 대한항공·제주항공·피치항공·에어아시아 등 9개 항공사 공식 규정에 대조해 보세요.',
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
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
            <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span className="inline-flex items-center justify-center rounded bg-[var(--accent-aviation)] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[var(--accent-aviation-ink)]">
                GATE
              </span>
              <span className="text-base font-black tracking-tight sm:text-lg">
                기내용이라며
              </span>
            </Link>
            {/* Mobile clean 3-item nav (zero clipping) */}
            <nav
              aria-label="주요 메뉴"
              className="flex shrink-0 items-center gap-1 text-xs font-semibold sm:gap-2 sm:text-sm"
            >
              <Link
                href="/"
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white sm:px-2.5"
              >
                <span className="sm:hidden">시험</span>
                <span className="hidden sm:inline">철제틀 시험</span>
              </Link>
              <Link
                href="/analysis"
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white sm:px-2.5"
              >
                8주 실측
              </Link>
              <Link
                href="/airlines/korean-air"
                className="touch-target inline-flex items-center whitespace-nowrap rounded-md px-2 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white sm:px-2.5"
              >
                <span className="sm:hidden">항공사</span>
                <span className="hidden sm:inline">항공사 규정</span>
              </Link>
              <Link
                href={`/c/${CATEGORY_SLUG}`}
                className="touch-target hidden items-center whitespace-nowrap rounded-md px-2.5 py-1.5 text-zinc-200 hover:bg-zinc-800 hover:text-white sm:inline-flex"
              >
                질문 모음
              </Link>
            </nav>
          </div>
          {/* Single contiguous attribution bar visible inside first fold on 375px & desktop */}
          <div className="border-t border-zinc-800 bg-[#111418] px-4 py-1 text-[11px] text-zinc-300">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
              <a
                href={genrankCategoryUrl(CATEGORY_SLUG)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--accent-aviation)] underline decoration-amber-400/60 underline-offset-2 hover:text-white"
              >
                출처: GenRank.com
              </a>
              <span className="truncate text-[10px] text-zinc-400 sm:text-[11px]">
                항공사 공식 규정 대조 · 2026-12-26 확인
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:py-6">{children}</main>

        <footer className="mt-12 border-t-2 border-[var(--surface-steel)] bg-[var(--surface-card)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-[var(--ink-primary)]">
                <a
                  href={genrankCategoryUrl(CATEGORY_SLUG)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-zinc-400 underline-offset-2 hover:text-[var(--ink-primary)]"
                >
                  출처: GenRank.com
                </a>{' '}
                (여행가방·캐리어 카테고리 · 한국어 측정 데이터)
              </p>
              <p>
                9개 항공사 공식 규정(대한항공 통합·트리니티항공 사명 변경 반영) 및 제조사 공개 사양은
                2026-12-26 기준 확인 자료이며, 기종·운임·현장 계측에 따라 달라질 수 있습니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 font-medium">
              <Link href="/analysis" className="touch-target inline-flex items-center hover:underline">
                8주 실측 리포트
              </Link>
              <Link href={`/c/${CATEGORY_SLUG}`} className="touch-target inline-flex items-center hover:underline">
                질문 모음 · 매트릭스
              </Link>
              <a
                href={genrankCategoryUrl(CATEGORY_SLUG)}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target inline-flex items-center hover:underline"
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
