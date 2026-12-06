import type { APIRoute } from 'astro';
import { clients, issues, posts, tutorials } from '../lib/catalog.ts';
import { renderUrlSetXml } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  const guideEntries = [...posts, ...tutorials].map((item) => ({
    path: `/guides/${item.slug}/`,
    lastmod: item.updated_at,
    changefreq: 'monthly' as const,
    priority: '0.7',
  }));

  const clientEntries = clients.map((client) => ({
    path: `/clients/${client.slug}/`,
    lastmod: client.updated_at,
    changefreq: 'monthly' as const,
    priority: '0.7',
  }));

  const issueEntries = issues.map((issue) => ({
    path: `/issues/${issue.slug}/`,
    lastmod: issue.updated_at,
    changefreq: 'monthly' as const,
    priority: '0.6',
  }));

  return renderUrlSetXml([...guideEntries, ...clientEntries, ...issueEntries]);
};
