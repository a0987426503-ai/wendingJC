import type { APIRoute } from 'astro';
import { site } from '../lib/catalog.ts';
import { renderUrlSetXml } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  const updated = site.data_updated_at;
  return renderUrlSetXml([
    { path: '/', lastmod: updated, changefreq: 'daily', priority: '1.0' },
    { path: '/ranking/', lastmod: updated, changefreq: 'weekly', priority: '0.9' },
    { path: '/tier-list/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/providers/', lastmod: updated, changefreq: 'weekly', priority: '0.9' },
    { path: '/database/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/compare/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/recommend/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/guides/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/clients/', lastmod: updated, changefreq: 'weekly', priority: '0.8' },
    { path: '/issues/', lastmod: updated, changefreq: 'weekly', priority: '0.7' },
    { path: '/search/', lastmod: updated, changefreq: 'monthly', priority: '0.5' },
    { path: '/methodology/', lastmod: updated, changefreq: 'monthly', priority: '0.6' },
    { path: '/about/', lastmod: updated, changefreq: 'monthly', priority: '0.5' },
    { path: '/disclaimer/', lastmod: updated, changefreq: 'monthly', priority: '0.5' },
    { path: '/changelog/', lastmod: updated, changefreq: 'weekly', priority: '0.6' },
  ]);
};
