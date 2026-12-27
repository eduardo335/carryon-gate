import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { getAirlineByCode } from '@/lib/catalog/airlines';
import { getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import { evaluateAllAirlinesForModel, evaluateGateTest } from '@/lib/engine/gate-sizer';
import {
  classifyEntityMatch,
  hasSpecificAirlineWithLimit,
  hasWheelHandleNotice,
} from '@/lib/engine/luggage-analyzer';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { parseCheckParams } from '@/lib/utils/check-state';
import { formatSurfaceLabel } from '@/lib/utils/surfaces';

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
  const download = sp.get('download') === '1';

  const [bundle, fontData] = await Promise.all([
    loadEditionBundle().catch(() => null),
    loadKoreanFont(),
  ]);

  const hasKoFont = Boolean(fontData);
  const fontFamily = hasKoFont ? 'Noto Sans KR' : 'sans-serif';
  const fonts = fontData
    ? [{ name: 'Noto Sans KR', data: fontData, style: 'normal' as const, weight: 700 as const }]
    : undefined;

  const jejuStat = bundle?.discovery.airlinePassStats.find((s) => s.airlineCode === 'jeju-air');
  let badge = 'GATE CHECK · GENRANK × OFFICIAL RULES';
  let title = hasKoFont
    ? 'AI가 추천한 기내용 캐리어, 내 비행기에 몇 개나 들어갈까?'
    : 'How Many AI Carry-On Picks Fit Your Flight?';
  let subtitle = hasKoFont
    ? '출국 3일 전 결제 직전 — 공식 항공사 규정·제조사 외경 대조'
    : 'Official airline rules vs verified specs.';
  let bigStat = jejuStat ? `${jejuStat.officialPassRate}%` : '9 Airlines';
  let bigLabel = hasKoFont ? '제주항공 등 55×40×20 통과' : '55×40×20 Pass Rate';
  let statColor = '#F87171';
  let evidenceLine = '';

  if (type === 'check') {
    const rawParams: Record<string, string | undefined> = {};
    sp.forEach((v, k) => {
      rawParams[k] = v;
    });
    const { state } = parseCheckParams(rawParams, { defaultPersonal: 0, defaultPacked: 0 });
    const airline = getAirlineByCode(state.airline);
    if (airline) {
      const model = state.mode === 'catalog' ? getLuggageByKey(state.model) : null;
      const input =
        state.mode === 'custom'
          ? {
              hCm: state.h,
              wCm: state.w,
              dCm: state.d,
              weightKg: state.kg,
              label: hasKoFont ? '직접 입력 캐리어' : 'Custom Carry-On',
              expandedDCm: null,
            }
          : model
            ? {
                hCm: model.hCm,
                wCm: model.wCm,
                dCm: model.dCm,
                weightKg: model.weightKg,
                label: model.nameKo,
                expandedDCm: model.expandedDCm,
              }
            : null;

      if (input) {
        const res = evaluateGateTest(input, airline, {
          expanded: state.expanded,
          personalItemKg: state.personal,
          packedKg: state.packed,
        });
        badge = `${airline.iata} · ${airline.nameKo} GATE TEST`;
        title = state.expanded
          ? input.label.includes('EXP')
            ? `${input.label} · 확장`
            : `${input.label} (EXP)`
          : input.label;
        subtitle = `${res.effectiveH}×${res.effectiveW}×${res.effectiveD}cm · ${res.totalWeightKg.toFixed(2)}/${airline.maxWeightKg}kg`;

        if (res.weightVerdict === 'OVERWEIGHT') {
          bigStat = hasKoFont ? '무게 초과' : 'OVER';
          statColor = '#F87171';
        } else if (res.sizeVerdict === 'FAIL_OVERSIZE') {
          bigStat = hasKoFont ? '규격 초과' : 'FAIL';
          statColor = '#F87171';
        } else if (res.sizeVerdict === 'PASS_WITH_ADVISORY') {
          bigStat = hasKoFont ? '합산 통과' : 'SUM OK';
          statColor = '#FBBF24';
        } else {
          bigStat = hasKoFont ? '통과' : 'PASS';
          statColor = '#34D399';
        }
        const excessG = Math.max(0, -res.remainingAfterPackedGrams);
        bigLabel =
          res.weightVerdict === 'OVERWEIGHT'
            ? hasKoFont
              ? `${excessG.toLocaleString()}g 빼야 통과`
              : `-${(excessG / 1000).toFixed(2)}kg needed`
            : hasKoFont
              ? `여유 +${(res.remainingAfterPackedGrams / 1000).toFixed(1)}kg`
              : `+${res.remainingAfterPackedKg.toFixed(1)}kg left`;

        if (bundle && state.mode === 'catalog' && model) {
          const primaryQ = bundle.questions.find((q) => q.slug === bundle.primaryQuestionSlug);
          const matchingSurfaces: string[] = [];
          let anyWheelMissing = false;
          let anyLimitMissing = false;
          for (const resp of primaryQ?.responses ?? []) {
            const hit = resp.entities.some((e) => {
              const cls = classifyEntityMatch(e);
              return cls.status === 'confirmed' && cls.spec.key === model.key;
            });
            if (hit) {
              const label = formatSurfaceLabel(resp.surface);
              if (!matchingSurfaces.includes(label)) matchingSurfaces.push(label);
              if (!hasWheelHandleNotice(resp.responseText)) anyWheelMissing = true;
              if (!hasSpecificAirlineWithLimit(resp.responseText)) anyLimitMissing = true;
            }
          }
          if (matchingSurfaces.length > 0 && hasKoFont) {
            const missingNote = anyWheelMissing
              ? '외경 기준(바퀴 포함) 미안내'
              : anyLimitMissing
                ? '항공사 수치 미안내'
                : '기준·수치 확인됨';
            evidenceLine = `${bundle.measurementWeek}주 ${matchingSurfaces.slice(0, 2).join('·')} 추천 · ${missingNote}`;
          }
        }
        if (!evidenceLine && hasKoFont) {
          if (res.sizeVerdict === 'FAIL_OVERSIZE') {
            evidenceLine = res.sizeReason.slice(0, 56);
          } else if (res.weightVerdict === 'OVERWEIGHT') {
            evidenceLine = `총 ${res.totalWeightKg.toFixed(2)}kg / 한도 ${airline.maxWeightKg}kg — ${excessG.toLocaleString()}g 감량 필요`;
          }
        }
      }
    }
  } else if (type === 'airline' && airlineParam) {
    const airline = getAirlineByCode(airlineParam);
    if (airline) {
      badge = `${airline.iata} · OFFICIAL CABIN RULE`;
      title = hasKoFont ? `${airline.nameKo} 기내 수하물 규정` : `${airline.nameEn} Carry-On Rules`;
      subtitle =
        airline.ruleMode === 'sum_only'
          ? `합 ${airline.maxSumCm}cm 이내 · ${airline.maxWeightKg}kg 합산`
          : `${airline.maxH}×${airline.maxW}×${airline.maxD}cm · ${airline.maxSumCm}cm · ${airline.maxWeightKg}kg`;
      bigStat = `${airline.maxWeightKg}kg`;
      bigLabel = hasKoFont ? '총 합산 기준' : 'Combined Limit';
      statColor = '#F2B705';
    }
  } else if (type === 'model' && modelParam) {
    const model = getLuggageByKey(modelParam);
    if (model) {
      const all = evaluateAllAirlinesForModel(model);
      badge = '9-AIRLINE SCORECARD';
      title = model.nameKo;
      subtitle = `${model.hCm}×${model.wCm}×${model.dCm}cm · ${model.weightKg}kg`;
      bigStat = `${all.passCount}/${all.total}`;
      bigLabel = hasKoFont ? '항공사 공시 통과' : 'Airlines Passed';
      statColor = all.passCount >= 7 ? '#34D399' : all.passCount >= 3 ? '#FBBF24' : '#F87171';
    }
  } else if (type === 'category') {
    badge = 'GENRANK CATEGORY · LUGGAGE';
    title = hasKoFont ? '여행가방·캐리어 한국어 질문 모음' : 'GenRank Luggage Questions';
    subtitle = hasKoFont
      ? `활성 질문 ${bundle?.questions.length ?? 0}선 · 4주 언급 매트릭스`
      : '4-week mention matrix';
    bigStat = `${bundle?.questions.length ?? 8}`;
    bigLabel = hasKoFont ? '활성 질문' : 'Questions';
    statColor = '#F2B705';
  } else if (type === 'question' && qParam && bundle) {
    const q = bundle.questions.find((item) => item.slug === qParam);
    if (q) {
      badge = `GENRANK QUESTION · ${q.weekStart}`;
      title = q.text;
      subtitle = hasKoFont ? `응답 ${q.responses.length}건 · 항공사 공식 규정 대조` : `${q.responses.length} AI responses`;
      bigStat = `${q.responses.length}`;
      bigLabel = hasKoFont ? '비교 AI 응답' : 'AI Answers';
      statColor = '#F2B705';
    }
  } else if (type === 'analysis' && bundle) {
    badge = `8-WEEK AUDITED REPORT · ${bundle.measurementWeek}`;
    title = hasKoFont
      ? `응답 ${bundle.discovery.totalOkResponses}편 · 확정 SKU ${bundle.discovery.confirmedSkuMentions}건 대조`
      : '8-Week Audited Carry-On Report';
    subtitle = hasKoFont
      ? `외경 기준 누락 ${bundle.discovery.wheelHandleOmissionRate}% · 항공사명 명시 ${bundle.discovery.specificAirlineNamedRate}%`
      : `Wheel omission ${bundle.discovery.wheelHandleOmissionRate}%`;
    bigStat = `${bundle.discovery.wheelHandleOmissionRate}%`;
    bigLabel = hasKoFont ? '바퀴·손잡이 누락' : 'Wheel Omission';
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
        <div
          style={{
            height: '20px',
            width: '100%',
            backgroundColor: '#F2B705',
            display: 'flex',
          }}
        />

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
                fontSize: '46px',
                fontWeight: 700,
                lineHeight: 1.24,
                color: '#FFFFFF',
                marginBottom: '22px',
              }}
            >
              {title}
            </div>
            <div style={{ fontSize: '25px', color: '#D1D5DB', lineHeight: 1.4 }}>{subtitle}</div>
            {evidenceLine && (
              <div
                style={{
                  display: 'flex',
                  alignSelf: 'flex-start',
                  marginTop: '18px',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '2px solid #F2B705',
                  backgroundColor: '#262B33',
                  color: '#FDE68A',
                  fontSize: '19px',
                  fontWeight: 700,
                }}
              >
                {evidenceLine}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '300px',
              height: '300px',
              borderRadius: '20px',
              border: `6px solid ${statColor}`,
              backgroundColor: '#23272F',
              padding: '18px',
            }}
          >
            <div style={{ fontSize: '18px', color: '#9CA3AF', marginBottom: '12px', fontWeight: 700 }}>
              {type === 'check' ? 'CLAIM TAG STAMP' : 'GATE VERDICT'}
            </div>
            <div style={{ fontSize: '54px', fontWeight: 700, color: statColor, textAlign: 'center' }}>
              {bigStat}
            </div>
            <div style={{ fontSize: '21px', color: '#E5E7EB', marginTop: '12px', textAlign: 'center' }}>
              {bigLabel}
            </div>
            <div style={{ display: 'flex', gap: '4px', marginTop: '20px', alignItems: 'center' }}>
              {[10, 4, 8, 4, 14, 6, 4, 10, 6, 12, 4, 8, 10, 4, 12].map((w, idx) => (
                <div
                  key={idx}
                  style={{
                    width: `${w}px`,
                    height: '26px',
                    backgroundColor: idx % 2 === 0 ? '#E5E7EB' : 'transparent',
                    display: 'flex',
                  }}
                />
              ))}
            </div>
          </div>
        </div>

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
          <div>{hasKoFont ? '출처: GenRank.com' : 'Source: GenRank.com'}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
    },
  );

  const safeAirline = (airlineParam || 'gate').replace(/[^a-z0-9-]/gi, '');
  const headers: Record<string, string> = {
    'Content-Type': 'image/png',
    'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=600',
  };
  if (download) {
    headers['Content-Disposition'] = `attachment; filename="carryon-gate-${safeAirline}.png"`;
  }

  return new Response(imageRes.body, {
    status: 200,
    headers,
  });
}
