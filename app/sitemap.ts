import type { MetadataRoute } from 'next';
import { AIRLINES } from '@/lib/catalog/airlines';
import { LUGGAGE_CATALOG } from '@/lib/catalog/luggage-catalog';
import { loadEditionBundle } from '@/lib/storage/blob-loader';
import { CATEGORY_SLUG, SITE_URL } from '@/lib/utils/urls';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${SITE_URL}/analysis`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    {
      url: `${SITE_URL}/c/${CATEGORY_SLUG}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
  ];

  for (const airline of AIRLINES) {
    entries.push({
      url: `${SITE_URL}/airlines/${airline.code}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    });
  }

  for (const model of LUGGAGE_CATALOG) {
    entries.push({
      url: `${SITE_URL}/m/${model.key}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    });
  }

  try {
    const bundle = await loadEditionBundle();
    if (bundle) {
      for (const q of bundle.questions) {
        entries.push({
          url: `${SITE_URL}/q/${q.slug}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.75,
        });
      }
    }
  } catch {
    // omit dynamic questions if storage unreachable
  }

  return entries;
}
