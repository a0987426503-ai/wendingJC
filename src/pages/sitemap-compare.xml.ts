import type { APIRoute } from 'astro';
import { comparisonPairs, site } from '../lib/catalog.ts';
import { renderUrlSetXml } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  return renderUrlSetXml(
    comparisonPairs.map((pair) => ({
      path: `/compare/${pair.slug}/`,
      lastmod: site.data_updated_at,
      changefreq: 'weekly',
      priority: '0.7',
    })),
  );
};
