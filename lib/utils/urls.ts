import type { AirlineCode } from '@/lib/types';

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
}): string {
  const qs = new URLSearchParams();
  qs.set('airline', params.airline);
  qs.set('model', params.model);
  if (params.expanded) qs.set('expanded', '1');
  if (typeof params.personal === 'number' && params.personal > 0) {
    qs.set('personal', params.personal.toFixed(1));
  }
  if (typeof params.packed === 'number' && params.packed > 0) {
    qs.set('packed', params.packed.toFixed(1));
  }
  return `/?${qs.toString()}`;
}

export function ogImageUrl(params: {
  type: 'home' | 'airline' | 'model' | 'question' | 'analysis' | 'check';
  airline?: string;
  model?: string;
  q?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set('type', params.type);
  if (params.airline) qs.set('airline', params.airline);
  if (params.model) qs.set('model', params.model);
  if (params.q) qs.set('q', params.q);
  return `${SITE_URL}/api/og?${qs.toString()}`;
}
