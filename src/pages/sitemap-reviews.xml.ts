import type { APIRoute } from 'astro';
import { brands } from '../lib/catalog.ts';
import { renderUrlSetXml } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  return renderUrlSetXml(
    brands.map((brand) => ({
      path: `/reviews/${brand.slug}/`,
      lastmod: brand.data_updated_at,
      changefreq: 'weekly',
      priority: brand.featured ? '0.9' : '0.8',
    })),
  );
};
