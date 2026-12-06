import type { APIRoute } from 'astro';
import { topics } from '../lib/catalog.ts';
import { renderUrlSetXml } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  return renderUrlSetXml(
    topics.map((topic) => ({
      path: `/recommend/${topic.slug}/`,
      lastmod: topic.updated_at,
      changefreq: 'weekly',
      priority: '0.8',
    })),
  );
};
