import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { getAirlineByCode } from '@/lib/catalog/airlines';
import { getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import { evaluateAllAirlinesForModel, evaluateLuggage } from '@/lib/engine/gate-sizer';
import { loadEditionBundle } from '@/lib/storage/blob-loader';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let cachedFontData: ArrayBuffer | null = null;
let fontLoadAttempted = false;

async function loadKoreanFont(): Promise<ArrayBuffer | null> {
  if (fontLoadAttempted) return cachedFontData;
  fontLoadAttempted = true;
  try {
    const cssRes = await fetch(
      'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&display=swap',
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; U; Android 2.2) AppleWebKit/533.1',
        },
      },
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.(?:ttf|otf|woff))\)/i);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1]);
    if (!fontRes.ok) return null;
    cachedFontData = await fontRes.arrayBuffer();
    return cachedFontData;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const type = sp.get('type') || 'home';
  const airlineParam = sp.get('airline') || undefined;
  const modelParam = sp.get('model') || undefined;
  const qParam = sp.get('q') || undefined;

  const [bundle, fontData] = await Promise.all([
    loadEditionBundle().catch(() => null),
    loadKoreanFont(),
  ]);

  const hasKoFont = Boolean(fontData);
  const fontFamily = hasKoFont ? 'Noto Sans KR' : 'sans-serif';
  const fonts = fontData
    ? [{ name: 'Noto Sans KR', data: fontData, style: 'normal' as const, weight: 700 as const }]
    : undefined;

  let badge = 'GATE CHECK · GENRANK × AIRLINE RULES';
  let title = hasKoFont ? 'AI가 기내용 1위라 권한 캐리어, 철제틀에 들어갈까?' : 'Will AI Carry-On Picks Fit the Gate Sizer?';
  let subtitle = hasKoFont
    ? '출국 3일 전 밤, 결제 직전 항공사 탑승구 철제틀과 7kg 저울 통과 시험'
    : 'Test dimensions & weight before checkout.';
  const keStat = bundle?.discovery.airlinePassStats.find((s) => s.airlineCode === 'korean-air');
  let bigStat = keStat ? `${keStat.passRate}%` : '10 Airlines';
  let bigLabel = hasKoFont ? '대한항공 규격 통과율' : 'Korean Air Pass Rate';
  let statColor = '#F87171';

  if (type === 'check' && airlineParam && modelParam) {
    const airline = getAirlineByCode(airlineParam);
    const model = getLuggageByKey(modelParam);
    if (airline && model) {
      const res = evaluateLuggage(model, airline, { personalItemKg: 2.0 });
      badge = `${airline.iata} · ${airline.nameKo} GATE TEST`;
      title = model.nameKo;
      subtitle = `${res.effectiveH}×${res.effectiveW}×${res.effectiveD}cm · ${airline.maxH}×${airline.maxW}×${airline.maxD}cm`;
      if (res.sizeVerdict === 'PASS') {
        bigStat = hasKoFont ? '통과' : 'PASS';
        statColor = '#34D399';
      } else if (res.sizeVerdict === 'WARN_SIDE_ONLY') {
        bigStat = hasKoFont ? '주의' : 'WARN';
        statColor = '#FBBF24';
      } else {
        bigStat = hasKoFont ? '위탁' : 'FAIL';
        statColor = '#F87171';
      }
      bigLabel = hasKoFont ? `옷 가능 ${res.remainingClothesKg.toFixed(1)}kg` : `${res.remainingClothesKg.toFixed(1)}kg left`;
    }
  } else if (type === 'airline' && airlineParam) {
    const airline = getAirlineByCode(airlineParam);
    if (airline) {
      badge = `${airline.iata} · OFFICIAL CABIN RULE`;
      title = hasKoFont ? `${airline.nameKo} 기내 수하물 규정` : `${airline.nameEn} Carry-On Rules`;
      subtitle = `${airline.maxH}×${airline.maxW}×${airline.maxD}cm · ${airline.maxSumCm}cm · ${airline.maxWeightKg}kg`;
      bigStat = `${airline.maxWeightKg}kg`;
      bigLabel = hasKoFont ? (airline.combinedWithPersonalItem ? '합산 제한' : '보조가방 별도') : 'Limit';
    }
  } else if (type === 'model' && modelParam) {
    const model = getLuggageByKey(modelParam);
    if (model) {
      const all = evaluateAllAirlinesForModel(model);
      badge = '10-AIRLINE SCORECARD';
      title = model.nameKo;
      subtitle = `${model.hCm}×${model.wCm}×${model.dCm}cm · ${model.weightKg}kg`;
      bigStat = `${all.passCount}/${all.total}`;
      bigLabel = hasKoFont ? '항공사 규격 통과' : 'Airlines Passed';
      statColor = all.passCount >= 8 ? '#34D399' : all.passCount >= 4 ? '#FBBF24' : '#F87171';
    }
  } else if (type === 'question' && qParam && bundle) {
    const q = bundle.questions.find((item) => item.slug === qParam);
    if (q) {
      badge = `GENRANK QUESTION · ${q.weekStart}`;
      title = q.text;
      subtitle = hasKoFont ? `응답 ${q.responses.length}건 · 항공사 규격 대조 완료` : `${q.responses.length} AI responses`;
      bigStat = `${q.responses.length}`;
      bigLabel = hasKoFont ? '비교 AI 응답' : 'AI Answers';
    }
  } else if (type === 'analysis' && bundle) {
    badge = `8-WEEK FORENSIC REPORT · ${bundle.measurementWeek}`;
    title = hasKoFont ? `AI 기내용 추천 ${bundle.discovery.totalOkResponses}건 전수 대조` : '8-Week AI Carry-On Audit';
    subtitle = hasKoFont
      ? `바퀴·손잡이 누락 ${bundle.discovery.wheelHandleOmissionRate}% · 항공사 규정 누락 ${bundle.discovery.airlineRuleOmissionRate}%`
      : `Wheel omission ${bundle.discovery.wheelHandleOmissionRate}%`;
    bigStat = `${bundle.discovery.usOversizeResponseRate}%`;
    bigLabel = hasKoFont ? '미국 규격 추천' : 'US Oversize';
    statColor = '#F87171';
  }

  const imageRes = new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          backgroundColor: '#181B20',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily,
          color: '#F9FAFB',
        }}
      >
        {/* Top hazard bar */}
        <div
          style={{
            height: '20px',
            width: '100%',
            backgroundColor: '#F2B705',
            display: 'flex',
          }}
        />

        {/* Body */}
        <div
          style={{
            display: 'flex',
            flex: 1,
            padding: '54px 64px',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '40px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, maxWidth: '720px' }}>
            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                backgroundColor: '#F2B705',
                color: '#181B20',
                padding: '8px 18px',
                borderRadius: '8px',
                fontSize: '20px',
                fontWeight: 700,
                marginBottom: '26px',
              }}
            >
              {badge}
            </div>
            <div
              style={{
                fontSize: '50px',
                fontWeight: 700,
                lineHeight: 1.22,
                color: '#FFFFFF',
                marginBottom: '22px',
              }}
            >
              {title}
            </div>
            <div style={{ fontSize: '26px', color: '#D1D5DB', lineHeight: 1.4 }}>{subtitle}</div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '280px',
              height: '280px',
              borderRadius: '24px',
              border: `6px solid ${statColor}`,
              backgroundColor: '#23272F',
            }}
          >
            <div style={{ fontSize: '72px', fontWeight: 700, color: statColor }}>{bigStat}</div>
            <div style={{ fontSize: '24px', color: '#E5E7EB', marginTop: '10px' }}>{bigLabel}</div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '22px 64px',
            borderTop: '2px solid #2E3440',
            fontSize: '22px',
            color: '#9CA3AF',
          }}
        >
          <div>{hasKoFont ? '기내용이라며 · carryon-gate.vercel.app' : 'carryon-gate.vercel.app'}</div>
          <div>Source: GenRank.com</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
    },
  );

  return new Response(imageRes.body, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
