import { getAirlineByCode } from '@/lib/catalog/airlines';
import { DEFAULT_AIRLINE_CODE, DEFAULT_MODEL_KEY, getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import type { AirlineCode } from '@/lib/types';

export interface CheckState {
  airline: AirlineCode;
  mode: 'catalog' | 'custom';
  model: string;
  expanded: boolean;
  h: number;
  w: number;
  d: number;
  kg: number;
  personal: number;
  packed: number;
}

export function serializeCheckParams(state: CheckState): URLSearchParams {
  const qs = new URLSearchParams();
  qs.set('airline', state.airline);
  if (state.mode === 'custom') {
    qs.set('custom', '1');
    qs.set('h', String(state.h));
    qs.set('w', String(state.w));
    qs.set('d', String(state.d));
    qs.set('kg', String(state.kg));
  } else {
    qs.set('model', state.model);
    if (state.expanded) qs.set('expanded', '1');
  }
  // Always serialize personal & packed including 0 so shared URLs round-trip losslessly
  qs.set('personal', String(Math.round(state.personal * 100) / 100));
  qs.set('packed', String(Math.round(state.packed * 100) / 100));
  return qs;
}

function parseFinite(raw: string | string[] | undefined | null): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function pickStr(raw: string | string[] | undefined | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  return raw.trim() || undefined;
}

export function parseCheckParams(
  params: Record<string, string | string[] | undefined>,
  defaults: { defaultPersonal?: number; defaultPacked?: number } = {},
): { state: CheckState; hasSharedParams: boolean } {
  const airlineParam = pickStr(params.airline);
  const modelParam = pickStr(params.model);
  const customParam = pickStr(params.custom);
  const expandedParam = pickStr(params.expanded);
  const hParam = parseFinite(params.h);
  const wParam = parseFinite(params.w);
  const dParam = parseFinite(params.d);
  const kgParam = parseFinite(params.kg);
  const personalParam = parseFinite(params.personal);
  const packedParam = parseFinite(params.packed);

  const hasSharedParams = Boolean(
    airlineParam || modelParam || customParam === '1' || personalParam !== null || packedParam !== null,
  );

  const airline = getAirlineByCode(airlineParam)?.code ?? DEFAULT_AIRLINE_CODE;
  const isCustom =
    (customParam === '1' || !modelParam) &&
    hParam !== null && hParam >= 20 && hParam <= 120 &&
    wParam !== null && wParam >= 10 && wParam <= 90 &&
    dParam !== null && dParam >= 5 && dParam <= 60 &&
    kgParam !== null && kgParam >= 0 && kgParam <= 15;

  const model = getLuggageByKey(modelParam)?.key ?? DEFAULT_MODEL_KEY;
  const personal =
    personalParam !== null && personalParam >= 0 && personalParam <= 20
      ? Math.round(personalParam * 100) / 100
      : (defaults.defaultPersonal ?? 2.0);
  const packed =
    packedParam !== null && packedParam >= 0 && packedParam <= 30
      ? Math.round(packedParam * 100) / 100
      : (defaults.defaultPacked ?? 1.1);

  return {
    hasSharedParams,
    state: {
      airline,
      mode: isCustom ? 'custom' : 'catalog',
      model,
      expanded: !isCustom && expandedParam === '1',
      h: isCustom ? (hParam as number) : 55,
      w: isCustom ? (wParam as number) : 38,
      d: isCustom ? (dParam as number) : 23,
      kg: isCustom ? (kgParam as number) : 3.1,
      personal,
      packed,
    },
  };
}
