# 기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험

> **누가, 언제 쓰나:** 일본·동남아 출국 3일 전 밤, AI가 '기내용 1위'라 권한 30만 원짜리 캐리어를 결제하기 직전 — 내가 탈 항공사(대한항공·제주항공·피치항공·에어아시아 등 10곳) 탑승구 철제틀과 저울을 통과할지 10초 만에 시험합니다.

- **라이브 배포 URL:** https://carryon-gate.vercel.app
- **GenRank 데이터 출처:** [products-fashion-luggage 카테고리](https://www.genrank.com/ko-kr/c/products-fashion-luggage) · [출장용 기내용 캐리어 질문 원문](https://www.genrank.com/ko-kr/q/carry-suitcases-frequent-flyers-ko)
- **측정 주:** `2026-12-20` (최근 8주: `2026-11-01` ~ `2026-12-20`) · **공식 규정/제조사 사양 검증일:** `2026-12-26`

---

## 1. 8주 실측 데이터로 발견한 핵심 사실

GenRank API v2의 한국어 `carry-suitcases-frequent-flyers-ko` 질문 8주치 정상 응답 **58건**과 카탈로그 매칭 추천 언급 **93건**을 10개 항공사 공식 기내 수하물 규정에 전수 대조했습니다.

| 지표 | 실측 수치 | 의미 |
| --- | --- | --- |
| **바퀴·손잡이 포함 외경 미언급** | **53 / 58건 (91.4%)** | 대다수 AI 답변이 돌출부(바퀴·손잡이) 포함 기준을 안내하지 않음 |
| **국내·LCC 항공사 규정 미언급** | **31 / 58건 (53.4%)** | 절반 이상이 대한항공·제주항공·피치·에어아시아 등 실제 탑승 규정 없이 추천 |
| **대한항공 `55×40×20` 깔끔 통과** | **11 / 93건 (11.8%)** | 42건(45.2%)은 규격 초과(위탁 전환), 40건(43.0%)은 두께 걸림 주의 |
| **피치항공(합 115cm·권장 `50×40×25`) 깔끔 통과** | **7 / 93건 (7.5%)** | 42건(45.2%) 규격 초과, 44건(47.3%) 권장 치수 초과 |
| **에어아시아 `56×36×23` 규격 초과** | **76 / 93건 (81.7%)** | 가로 `36cm` 제한 때문에 일반 20인치 대부분이 통과 실패 |
| **미국 21~22" 규격 포함 응답** | **11 / 58건 (19.0%)** | 소수 응답에 몰려 있으나 언급 상위 1~3위(`Travelpro`, `Briggs & Riley`, `Monos`)를 차지 |
| **치수 vs 무게 표기 응답** | **54건 / 26건 (58건 중)** | 절반 이상의 응답이 빈 캐리어 무게(kg)를 생략해 7kg LCC 계산을 어렵게 함 |

> 모든 수치는 외부 LLM을 호출하지 않고 [`lib/engine/luggage-analyzer.ts`](lib/engine/luggage-analyzer.ts)와 [`lib/engine/gate-sizer.ts`](lib/engine/gate-sizer.ts)의 결정론적 규칙으로 GenRank 실제 응답 JSON에서 산출합니다.

---

## 2. 왜 '단순 규격 비교표'가 아닌가? (핵심 경험 4단계)

1. **Stage 01 · 탑승구 철제틀 통과 시험 (`GateSizerSvg.tsx`)**
   - 정면(`높이×가로`)과 측면(`높이×두께`) 실축 비례 철제틀 SVG에 캐리어를 직접 끌어 내려 넣거나 원탭으로 떨어뜨립니다.
   - 초과 시 빨간 빗금 돌출 영역과 `높이 +4.6cm`, `두께 +2.8cm` 캘리퍼 표시, `[위탁 전환]` / `[두께 걸림 주의]` / `[기내 반입 통과]` 스탬프 애니메이션, **Web Audio 금속 충돌음·통과 차임음** 및 `navigator.vibrate` 햅틱 피드백을 제공합니다(음소거 토글 지원).
   - **확장 지퍼 함정 체험:** `쌤소나이트 C-Lite 55/20`은 기본(`20cm`)으로 통과하지만 `[확장 지퍼 열기 (23cm)]`를 누르는 즉시 철제틀에 걸려 위탁 전환으로 바뀝니다.
   - **내 캐리어 직접 입력:** 높이·가로·두께·무게를 직접 넣어 시험할 수 있습니다(범위 검증 및 오류 안내 포함).
2. **Stage 02 · 탑승구 저울 (`LuggageScaleMeter.tsx`)**
   - 빈 캐리어 무게와 보조가방 무게(`합산` vs `별도 허용` 항공사 구분 반영)를 먼저 차감해 **옷에 남는 실제 무게(kg)**를 바늘 저울과 티셔츠 환산으로 보여 줍니다.
   - 예: 피치항공(합산 7kg) + `Briggs & Riley Baseline`(빈 4.4kg) + 노트북 백팩(2.0kg) → **옷 0.6kg만 남음**.
   - **재방문 훅:** `[내 탑승권 수하물 카드 저장 (귀국 전 재확인)]`으로 기기(`localStorage`)에 저장하고, 여행지 호텔에서 면세점·기념품 1.0kg을 추가해 다시 잴 수 있습니다. 공유 URL 방문 시 저장된 내 카드를 덮어쓰지 않고 복귀 배너를 표시합니다.
3. **Stage 03 · 6개 AI 탑승구 줄 세우기 (`AiGateQueue.tsx`)**
   - 최신 측정 주(`2026-12-20`)의 6개 AI 응답을 선택한 항공사 기준으로 정렬하고, 검색·`위탁 전환만 보기` 필터(빈 결과 안내·초기화 포함), Clean 발췌문, GenRank 원문/엔티티 직결 링크를 제공합니다.
4. **Stage 04 · AI 언급 순위 vs 실제 통과·옷 무게 순위 역전 보드 (`RankInversionBoard.tsx`)**
   - 8주간 자주 언급된 미국 규격/고중량 상위 모델과, 실제 철제틀을 통과하며 옷을 더 넣을 수 있는 국내 규격 경량 모델의 순위 역전(`▲` / `▼`)을 한눈에 보여 줍니다.

---

## 3. 디자인 시스템 — Airport Boarding Gate Industrial

일반 대시보드 스타일 대신 실제 공항 탑승구 금속 철제틀과 종이 탑승권의 물성을 반영한 커스텀 CSS 디자인 시스템을 [`app/globals.css`](app/globals.css)에 구축했습니다.

- **컬러 토큰:** 탑승권 크림 `#F6F4EE` · 게이트 스틸 `#181B20` · 항공 안전 옐로우 `#F2B705` · 위탁 전환 레드 `#C81E1E` · 통과 그린 `#047857` · 주의 앰버 `#B45309`
- **타이포그래피:** `Space Grotesk` (영문/게이트 코드) · `Noto Sans KR` (한글 본문) · `JetBrains Mono` (`tabular-nums` 실측 치수·무게) — Next.js 15 Vercel 빌드 안정성을 위해 Google Fonts `<link>` 방식 사용
- **접근성 및 반응형:** 모든 인터랙티브 버튼 `min-height: 44px`, `@media (max-width: 640px)` 모바일 가드레일, `@media (prefers-reduced-motion: reduce)` 애니메이션 존중, 375px 전 라우트 가로 스크롤 0px 검증

| 데스크톱 철제틀 (`1280×800`) | 피치항공 7kg 저울 (`1280×800`) |
| --- | --- |
| ![데스크톱 철제틀](public/screenshots/desktop-hero.png) | ![피치항공 7kg 저울](public/screenshots/desktop-peach-scale.png) |

| 모바일 홈 (`375×812`) | 모바일 8주 실측 리포트 (`375×812`) |
| --- | --- |
| ![모바일 홈](public/screenshots/mobile-hero.png) | ![모바일 8주 실측](public/screenshots/mobile-analysis.png) |

---

## 4. 라우트 · API · SEO 구조

- `/` — 탑승구 철제틀·저울 시뮬레이터 + 6개 AI 줄 세우기 + 순위 역전 보드 (공유 파라미터 `?airline&model&expanded&personal&packed` 지원)
- `/analysis` — 8주 실측(`58`응답 · `93`매칭 언급) 전수 리포트 및 원문 누락 발췌 증거
- `/c/products-fashion-luggage` — GenRank 여행가방 카테고리 전체 질문 목록 및 4주 언급 매트릭스
- `/q/[slug]` — 카테고리 질문별 최신 AI 응답, 규격 대조 결과, 인용 출처 및 GenRank 원문 링크 (8개 활성 질문)
- `/m/[key]` — 실측 캐리어 18종 각각의 10개 항공사 성적표, 확장 시 통과 변화, 제조사 공식 사양 링크
- `/airlines/[code]` — 10개 항공사별 공식 기내 수하물 규정 및 인기 캐리어 18종 통과표
- `/api/check` — `GET /api/check?airline=korean-air&model=travelpro-platinum-elite&expanded=0&personal=2.0&packed=1.1` (Zod 검증, `200`/`400`/`404`)
- `/api/og` — 동적 한국어 OG PNG (`1200×630`, `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=600`)
- `/sitemap.xml` · `/robots.txt` · 미등록 슬러그 실제 HTTP `404` + `noindex`

---

## 5. 아키텍처 · GenRank API 연동 · 주간 갱신

- **사용 GenRank API v2 경로 (`lib/genrank/client.ts`):**
  - `GET /runs?language=ko&scope=national&weeks=8`
  - `GET /categories/products-fashion-luggage/questions?language=ko&limit=50`
  - `GET /categories/products-fashion-luggage/matrix?language=ko&weeks=4`
  - `GET /questions/{slug}/results?language=ko&week={week}`
- **저장 구조 (`lib/storage/blob-loader.ts`):**
  - Vercel Private Blob 불변 번들(`editions/{rev}/bundle.json`, `allowOverwrite: false`, `useCache: true`) + 포인터(`editions/latest.json`, `useCache: false`, 약한 ETag `W/` 제거 후 `ifMatch`)
  - Vercel OIDC 런타임 + `BLOB_STORE_ID` 인증 지원, 로컬 개발 시 원자적 파일 쓰기(`data/editions/`) 폴백
- **주간 자동 갱신:** [`.github/workflows/refresh-weekly.yml`](.github/workflows/refresh-weekly.yml) (매주 월요일 03:00 UTC) 및 [`scripts/refresh-edition.ts`](scripts/refresh-edition.ts) (`--target=local`, `--target=blob`, `--from-local=...`)
- **보안:** API 키 및 Blob 토큰은 서버/CLI 환경 변수에만 존재하며 클라이언트 번들과 공개 응답에서 완전히 분리됩니다.

---

## 6. 로컬 실행 및 테스트

```bash
npm install
cp .env.example .env.local   # GENRANK_API_KEY 설정 (로컬 데이터 수집 시)
npm run refresh:local        # GenRank 8주 실측 번들 수집
npm test                     # Vitest 단위 테스트 (14/14)
npm run typecheck            # TypeScript 정적 검사
npm run build                # 프로덕션 빌드
```

## 7. 공식 데이터 출처

- AI 추천 데이터: [GenRank.com](https://www.genrank.com/ko-kr/c/products-fashion-luggage)
- 항공사 기내 수하물 규정: 대한항공, 아시아나항공, 제주항공, 진에어, 티웨이항공, 이스타항공, Peach Aviation, AirAsia, ANA, JAL 공식 페이지 (`lib/catalog/airlines.ts`에 개별 URL 및 확인일 `2026-12-26` 기재)
- 캐리어 외경·공차 무게: Travelpro, Monos, 리드볼트, 아메리칸투어리스터, Away, Briggs & Riley, Samsonite, RIMOWA, RAWROW 공식 제품 사양 (`lib/catalog/luggage-catalog.ts`에 개별 URL 기재)
