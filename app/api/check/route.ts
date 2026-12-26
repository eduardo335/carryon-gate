import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAirlineByCode } from '@/lib/catalog/airlines';
import { getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import { evaluateGateTest } from '@/lib/engine/gate-sizer';
import { loadEditionBundle } from '@/lib/storage/blob-loader';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  airline: z.string().min(1),
  model: z.string().optional(),
  custom: z.enum(['0', '1']).optional(),
  expanded: z.enum(['0', '1']).optional(),
  personal: z.coerce.number().min(0).max(20).optional(),
  packed: z.coerce.number().min(0).max(30).optional(),
  h: z.coerce.number().min(20).max(120).optional(),
  w: z.coerce.number().min(10).max(90).optional(),
  d: z.coerce.number().min(5).max(60).optional(),
  kg: z.coerce.number().min(0).max(15).optional(),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    airline: sp.get('airline') ?? '',
    model: sp.get('model') ?? undefined,
    custom: sp.get('custom') ?? undefined,
    expanded: sp.get('expanded') ?? undefined,
    personal: sp.get('personal') ?? undefined,
    packed: sp.get('packed') ?? undefined,
    h: sp.get('h') ?? undefined,
    w: sp.get('w') ?? undefined,
    d: sp.get('d') ?? undefined,
    kg: sp.get('kg') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'INVALID_PARAMS', message: '유효하지 않은 요청 파라미터입니다.' },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const airline = getAirlineByCode(data.airline);
  if (!airline) {
    return NextResponse.json(
      { error: 'UNKNOWN_AIRLINE', message: '지원하지 않는 항공사 코드입니다.' },
      { status: 404 },
    );
  }

  let input;
  let modelKey: string | null = null;
  const hasCustomDims =
    data.h !== undefined && data.w !== undefined && data.d !== undefined && data.kg !== undefined;

  if (data.custom === '1' && !hasCustomDims) {
    return NextResponse.json(
      { error: 'CUSTOM_DIMENSIONS_REQUIRED', message: 'custom=1일 때 h,w,d,kg가 모두 필요합니다.' },
      { status: 400 },
    );
  }

  if (hasCustomDims) {
    input = {
      hCm: data.h as number,
      wCm: data.w as number,
      dCm: data.d as number,
      weightKg: data.kg as number,
      label: '사용자 직접 입력',
      expandedDCm: null,
    };
  } else if (data.model) {
    const spec = getLuggageByKey(data.model);
    if (!spec) {
      return NextResponse.json(
        { error: 'UNKNOWN_MODEL', message: '등록되지 않은 캐리어 모델입니다.' },
        { status: 404 },
      );
    }
    modelKey = spec.key;
    input = {
      hCm: spec.hCm,
      wCm: spec.wCm,
      dCm: spec.dCm,
      expandedDCm: spec.expandedDCm,
      weightKg: spec.weightKg,
      label: spec.nameKo,
    };
  } else {
    return NextResponse.json(
      { error: 'MODEL_OR_DIMENSIONS_REQUIRED', message: 'model 또는 h,w,d,kg 파라미터가 필요합니다.' },
      { status: 400 },
    );
  }

  const result = evaluateGateTest(input, airline, {
    expanded: data.expanded === '1',
    personalItemKg: data.personal ?? 0,
    packedKg: data.packed ?? 0,
  });

  let measurementWeek: string | null = null;
  let storageSource: string | null = null;
  try {
    const bundle = await loadEditionBundle();
    measurementWeek = bundle?.measurementWeek ?? null;
    storageSource = bundle?.storageSource ?? null;
  } catch {
    storageSource = 'unavailable';
  }

  return NextResponse.json({
    ok: true,
    modelKey,
    airline: {
      code: airline.code,
      nameKo: airline.nameKo,
      ruleMode: airline.ruleMode,
      maxH: airline.maxH,
      maxW: airline.maxW,
      maxD: airline.maxD,
      maxSumCm: airline.maxSumCm,
      maxWeightKg: airline.maxWeightKg,
      combinedWithPersonalItem: airline.combinedWithPersonalItem,
    },
    result,
    measurementWeek,
    storageSource,
    source: 'https://www.genrank.com/ko-kr/c/products-fashion-luggage',
  });
}
