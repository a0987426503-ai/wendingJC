import type { APIRoute } from 'astro';
import { renderSitemapIndexXml } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  return renderSitemapIndexXml([
    '/sitemap-main.xml',
    '/sitemap-reviews.xml',
    '/sitemap-compare.xml',
    '/sitemap-topics.xml',
    '/sitemap-guides.xml',
  ]);
};
