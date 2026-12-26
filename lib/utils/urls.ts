import type { AirlineCode } from '@/lib/types';
import { serializeCheckParams, type CheckState } from '@/lib/utils/check-state';

export const CATEGORY_SLUG = 'products-fashion-luggage';
export const PRIMARY_QUESTION_SLUG = 'carry-suitcases-frequent-flyers-ko';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://carryon-gate.vercel.app'
).replace(/\/+$/, '');

export function genrankCategoryUrl(slug: string = CATEGORY_SLUG): string {
  return `https://www.genrank.com/ko-kr/c/${encodeURIComponent(slug)}`;
}

export function genrankQuestionUrl(slug: string): string {
  return `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;
}

export function genrankEntityUrl(slug: string): string {
  return `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`;
}

export function checkSharePath(params: {
  airline: AirlineCode;
  model: string;
  expanded?: boolean;
  personal?: number;
  packed?: number;
  custom?: boolean;
  h?: number;
  w?: number;
  d?: number;
  kg?: number;
}): string {
  const state: CheckState = {
    airline: params.airline,
    mode: params.custom ? 'custom' : 'catalog',
    model: params.model,
    expanded: Boolean(params.expanded),
    h: params.h ?? 55,
    w: params.w ?? 38,
    d: params.d ?? 23,
    kg: params.kg ?? 3.1,
    personal: params.personal ?? 0,
    packed: params.packed ?? 0,
  };
  return `/?${serializeCheckParams(state).toString()}`;
}

export function ogImageUrl(params: {
  type: 'home' | 'airline' | 'model' | 'question' | 'analysis' | 'category' | 'check';
  airline?: string;
  model?: string;
  q?: string;
  expanded?: boolean;
  personal?: number;
  packed?: number;
  custom?: boolean;
  h?: number;
  w?: number;
  d?: number;
  kg?: number;
}): string {
  const qs = new URLSearchParams();
  qs.set('type', params.type);
  if (params.airline) qs.set('airline', params.airline);
  if (params.model) qs.set('model', params.model);
  if (params.q) qs.set('q', params.q);
  if (params.expanded) qs.set('expanded', '1');
  if (params.custom) {
    qs.set('custom', '1');
    if (params.h !== undefined) qs.set('h', String(params.h));
    if (params.w !== undefined) qs.set('w', String(params.w));
    if (params.d !== undefined) qs.set('d', String(params.d));
    if (params.kg !== undefined) qs.set('kg', String(params.kg));
  }
  if (params.personal !== undefined) qs.set('personal', String(params.personal));
  if (params.packed !== undefined) qs.set('packed', String(params.packed));
  return `${SITE_URL}/api/og?${qs.toString()}`;
}
