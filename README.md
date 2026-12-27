# 기내용이라며 — 공항 탑승구 철제틀·저울 통과 시험

> **누가, 언제 쓰나:** 출국 사흘 전, 기내용 캐리어 결제 버튼을 누르기 전에 엽니다. AI가 권한 캐리어를 내가 탈 항공사의 규격틀에 넣고, 빈 가방과 노트북 백팩을 저울에 올리면 실제로 더 담을 수 있는 짐의 무게가 나옵니다. 귀국 전 호텔에서는 기기에 저장해 둔 탑승권 카드에 기념품·면세품을 추가해 다시 계산합니다.

- **라이브 배포 URL:** https://carryon-gate.vercel.app
- **GenRank 데이터 출처:** [products-fashion-luggage 카테고리](https://www.genrank.com/ko-kr/c/products-fashion-luggage) · [출장용 기내용 캐리어 질문 원문](https://www.genrank.com/ko-kr/q/carry-suitcases-frequent-flyers-ko)
- **측정 에디션:** `2026-12-20-r3` (최근 8주: `2026-11-01` ~ `2026-12-20`) · **공식 항공사 규정/제조사 사양 확인일:** `2026-12-26`

---

## 1. 8주 실측 검산 결과 및 모집단 공개

GenRank API v2 한국어 `carry-suitcases-frequent-flyers-ko`의 최근 8주 정상 응답 **58편**(추출 엔티티 **311건**)을 대상으로 검산했습니다.
세부 품번(SKU)과 제조사 공개 외경·공차가 확인된 **14개 확정 모델**과 연결된 **22편의 중복 제거 언급 49건**만 통과율 분모로 사용했으며, 계열명만 언급돼 규격을 특정할 수 없는 **20건**과 제조사 외경·공차 미확정 **33건**은 통계 오염을 막기 위해 별도 분리했습니다.

| 지표 | 검산 수치 | 기준·설명 |
| --- | --- | --- |
| **바퀴·손잡이 포함 기준 미언급** | **50 / 58편 (86.2%)** | **ChatGPT만 8/8편 명시**, 나머지 7개 AI **0 / 50편** |
| **항공사/LCC 규정 확인 권고** | **41 / 58편 (70.7%)** | &ldquo;항공사별 기내 반입 기준을 확인&rdquo; 등 일반적 권고 포함 |
| **특정 항공사명 + 치수/무게 연결 안내** | **8 / 58편 (13.8%)** | 문단 맥락상 연결만 계수(질문 되묻기 제외): **ChatGPT 7편 · Google AI 개요 1편**, 나머지 6개 AI **0편** |
| **대한항공 공시 크기 충족 (`합 115cm 또는 55×40×20`)** | **28 / 49건 (57.1%)** | 각 변 이내 9건 · 합산 충족/선반 주의 19건 · 초과 21건 (`2026-12-17` 아시아나 통합 반영) |
| **피치항공 공시 크기 충족 (`합 115cm`)** | **28 / 49건 (57.1%)** | 초과 21건 (비공식 권장 치수 배제) |
| **제주·진에어·트리니티(구 티웨이)·이스타 통과 (`55×40×20`)** | **9 / 49건 (18.4%)** | **40 / 49건 (81.6%)** 공시 규격 초과 |
| **에어아시아 통과 (`56×36×23` 각 변)** | **13 / 49건 (26.5%)** | **36 / 49건 (73.5%)** 공시 규격 초과 |
| **ANA·JAL 통과 (`55×40×25` 및 합 `115cm`)** | **15 / 49건 (30.6%)** | 국제선·100석 이상 기재 기준 |
| **미국 규격 확정 SKU 포함 응답** | **9 / 58편 (15.5%)** | 계열명만 언급된 `Travelpro Platinum Elite`(21형 미특정) 등은 보류 처리 |
| **치수 표기 vs 무게 표기 응답** | **54편 / 26편 (58편 중)** | 절반 이상의 응답이 빈 캐리어 무게(`kg`)를 생략 |

> 모든 판정은 외부 LLM을 호출하지 않고 정수 **밀리미터(mm)·그램(g)** 연산을 사용하는 [`lib/engine/gate-sizer.ts`](lib/engine/gate-sizer.ts)와 엄격한 SKU 매칭·제외 규칙을 갖춘 [`lib/engine/luggage-analyzer.ts`](lib/engine/luggage-analyzer.ts)에서 결정론적으로 산출합니다. (예: `3.54kg + 2.0kg + 4.5kg = 10,040g > 10,000g` → `OVERWEIGHT`)

---

## 2. 핵심 경험

1. **첫 화면 실시간 AI 추천 일괄 시험 (`GateSizerArena.tsx`)**
   - GenRank 공식 브랜드 순위 대신, 이번 주(`2026-12-20`) 6개 AI 답변에서 확인된 추천 캐리어를 선택한 항공사 규격틀에 한 번에 올려 **통과 / 합산주의 / 초과 / 확인필요**로 즉시 나눕니다.
   - 브라우저에는 원문 전체나 `primaryWeeklyHistory`를 보내지 않고, 서버에서 정제·분류된 경량 발췌 데이터(`ClientArenaPayload`)만 전달합니다.
2. **탑승구 규격틀 시뮬레이터 (`GateSizerSvg.tsx`)**
   - 정면(`높이×가로`)·측면(`높이×두께`) 비례 SVG에 캐리어를 끌어 내려 넣거나 원탭으로 시험합니다.
   - 판정 스탬프를 SVG 상단 전용 바에 분리해 375px 모바일에서도 치수 라벨과 겹치지 않습니다.
   - 피치항공(`sum_only`)은 개별 변 초과 빗금을 그리지 않고 세 변 합 `115cm` 공식 기준만 판정하며, 대한항공(`each_side_or_sum`)은 합산 충족 시 `합산 통과 · 주의`로 분리합니다.
   - **확장 지퍼 함정:** `쌤소나이트 C-Lite 55/20 EXP`는 기본(`20cm`)으로 통과하지만 `[확장 지퍼 열기 (23cm)]`를 누르면 합 `118cm`로 초과합니다.
3. **정수 그램(g) 저울 & 무손실 저장·공유 (`LuggageScaleMeter.tsx`, `lib/utils/check-state.ts`)**
   - 예: 피치항공 7kg + `Briggs & Riley Baseline Essential` 공식 공차 **4.6kg** + 노트북 백팩 2.0kg → **남은 옷 무게 0.4kg**.
   - 공유 URL, `localStorage` 탑승권 카드(`carryon_gate_boarding_pass_v2`), `/api/check`, `/api/og`가 모두 동일한 `CheckState` 직렬화(`0kg`·`3.0kg`·직접 입력 치수·확장 여부)를 무손실로 공유합니다.
   - **재방문 알림 (.ics):** `[귀국 전날 재계산 알림 (.ics)]` 버튼으로 RFC 5545 `VCALENDAR` 알림(공유 URL 내장)을 내려받아 여행지 호텔에서 면세품 무게를 더해 다시 확인할 수 있습니다.
4. **6개 AI 답변 대조 & 8주 확정 SKU 언급 순위 역전 (`AiGateQueue.tsx`, `RankInversionBoard.tsx`)**
   - 원문 발췌와 `SKU 미특정`/`사양 미확정` 항목을 분리 표시하고, 데이터 장애 시 임의 순위를 보여주지 않습니다.

---

## 3. 디자인 시스템 — Airport Boarding Gate Industrial

커스텀 CSS 토큰과 컴포넌트를 [`app/globals.css`](app/globals.css)에 정의했습니다.

- **컬러:** 탑승권 크림 `#F6F4EE` · 게이트 스틸 `#181B20` · 항공 안전 옐로우 `#F2B705` · 공시 초과 레드 `#C81E1E` · 통과 그린 `#047857` · 합산주의 앰버 `#B45309`
- **타이포그래피:** `Noto Sans KR`(한글 본문·제목) · `Space Grotesk`(게이트 영문) · `JetBrains Mono`(`tabular-nums` 치수·무게) — Google Fonts `<link>` 로드
- **모바일 375px 최적화:** 비-스크롤 3메뉴 상단 네비게이션(`시험` · `8주 실측` · `항공사`), 첫 화면 내 CTA 노출, 전용 스탬프 바(겹침 0건), 주요 버튼 `min-height: 44px`, `prefers-reduced-motion` 존중

| 데스크톱 첫 화면 (`1280×800`) | 피치항공 7kg 저울 (`1280×800`) |
| --- | --- |
| ![데스크톱 첫 화면](public/screenshots/desktop-hero.png) | ![피치항공 7kg 저울](public/screenshots/desktop-peach-scale.png) |

| 모바일 홈 (`375×812`) | 모바일 8주 실측 리포트 (`375×812`) |
| --- | --- |
| ![모바일 홈](public/screenshots/mobile-hero.png) | ![모바일 8주 실측](public/screenshots/mobile-analysis.png) |

---

## 4. 라우트 · API · SEO

- `/` — 이번 주 AI 추천 일괄 철제틀 시험 + 저울 + 6개 AI 줄 세우기 + 순위 역전
- `/analysis` — 8주 실측 검산 리포트(모집단 공개, 3단 항공사 안내 지표, SKU 미특정 분리 사례)
- `/c/products-fashion-luggage` — GenRank 여행가방 카테고리 질문 8선 & 4주 매트릭스 (전용 OG 이미지)
- `/q/[slug]` — 질문별 최신 AI 응답 및 공식 규정 대조
- `/m/[key]` — 제조사 공식 사양 확인 14개 SKU의 9개 항공사 성적표
- `/airlines/[code]` — 9개 항공사 공식 규정 (`tway` → `trinity`, `asiana` → `korean-air` 리다이렉트)
- `/api/check` — 서버 동일 계산식 JSON API (정수 mm·g 연산, `custom=1` 지원, `200`/`400`/`404`)
- `/api/og` — 동적 한국어 OG PNG (`1200×630`, `Cache-Control: public, max-age=300`, `expanded`·`personal`·`packed`·`custom`·`category` 반영)
- `/sitemap.xml` · `/robots.txt` · 없는 경로 실제 HTTP `404` + `noindex`

---

## 5. 아키텍처 · 주간 갱신 · 보안

- **GenRank API v2 경로 (`lib/genrank/client.ts`):**
  - `GET /runs?language=ko&scope=national&weeks=8` (완료 주차 8주 미만 시 발행 차단)
  - `GET /categories/products-fashion-luggage/questions?language=ko&limit=50`
  - `GET /categories/products-fashion-luggage/matrix?language=ko&weeks=4`
  - `GET /questions/{slug}/results?language=ko&week={week}`
- **저장 구조 (`lib/storage/blob-loader.ts`):** Vercel Private Blob 불변 번들(`editions/{rev}/bundle.json`, `allowOverwrite: false`, `useCache: true`) + 포인터(`editions/latest.json`, `useCache: false`, 약한 ETag `W/` 제거 후 `ifMatch`)
- **주간 자동 갱신:** [`.github/workflows/refresh-weekly.yml`](.github/workflows/refresh-weekly.yml) · [`scripts/refresh-edition.ts`](scripts/refresh-edition.ts) (`--reanalyze-local`, `--rev`, `--from-local` 지원)

## 6. 로컬 실행 방법 및 테스트

```bash
# 1. 환경 변수 템플릿 복사 (GenRank API 수집 시 GENRANK_API_KEY 입력)
cp .env.example .env.local

# 2. 의존성 설치
npm install

# 3. 개발 서버 실행 (http://localhost:3000)
npm run dev

# 4. (선택) GenRank API v2 최신 8주 데이터 로컬 재수집
npm run refresh:local

# 5. 검증·빌드·프로덕션 실행
npm test          # Vitest 단위·API 테스트 (규정 OR/합산, 10.04kg·kg=0, 문맥 기반 항공사 지표, .ics 알림, 저장소 상태 분기)
npm run typecheck # TypeScript 정적 검사
npm run build     # 프로덕션 빌드
npm run start     # 프로덕션 서버 실행 (http://localhost:3000)
```

> `data/editions/2026-12-20-r3/bundle.json` 로컬 번들이 포함되어 있어 API 키 없이도 `npm run dev`로 전체 화면과 규격틀·저울 시험을 바로 실행할 수 있습니다.

### v3 주요 개선 사항 (2026-12-27)
- **출처 가시화:** 첫 화면 상단 헤더 바와 푸터에 연속 링크 텍스트 `출처: GenRank.com` 고정 배치
- **공항 수하물 판정 태그(`GateClaimTag`):** 스트랩 홀·바코드·절취선·AI 추천 원문 발췌·누락 경고·수하물 태그 PNG 저장(`/api/og?download=1`)·통과 대안 원클릭 교체 통합
- **라이브 순차 철제틀 투입:** 대표 노선 4개(피치/제주/에어아시아/대한항공) 선택 후 이번 주 AI 추천 캐리어를 차례로 규격틀에 떨어뜨리며 실시간 통과/초과 집계
- **안정성 강화:** `app/analysis/loading.tsx` + 1.5초 지연 응답 안내(`SlowResponseBanner`), `app/error.tsx`, `loadEditionResult()` 기반 빈 결과/오류 개별 안내 화면(`DataStateNotice`), 서버 재검산 1.2초 지연 상태 표시 (동적 경로의 실제 HTTP `404` 유지)
- **반복 격자 제거:** 홈·저울·검수 대장·8주 리포트·항공사/모델 상세 전반에서 3~4칸 숫자 타일 및 카드 격자를 수평 대장·전광판 띠·누적 무게 막대·HTML 표로 개편

## 7. 공식 데이터 출처

- AI 추천 데이터: [GenRank.com](https://www.genrank.com/ko-kr/c/products-fashion-luggage)
- 항공사 9곳 공식 규정(`2026-12-26` 확인): [`lib/catalog/airlines.ts`](lib/catalog/airlines.ts)에 개별 공식 URL 기재 (대한항공·피치항공·제주항공·에어아시아·진에어·트리니티항공·이스타항공·ANA·JAL)
- 제조사 공개 사양 14종(`2026-12-26` 확인): [`lib/catalog/luggage-catalog.ts`](lib/catalog/luggage-catalog.ts)에 SKU별 공식 URL 기재
