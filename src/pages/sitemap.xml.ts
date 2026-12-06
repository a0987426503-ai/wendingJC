import type { APIRoute } from 'astro';
import {
  brands,
  clients,
  comparisonPairs,
  issues,
  posts,
  site,
  topics,
  tutorials,
} from '../lib/catalog.ts';
import { renderUrlSetXml, type SitemapUrlEntry } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  const updated = site.data_updated_at;

  const mainEntries: SitemapUrlEntry[] = [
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
  ];

  const reviewEntries: SitemapUrlEntry[] = brands.map((brand) => ({
    path: `/reviews/${brand.slug}/`,
    lastmod: brand.data_updated_at,
    changefreq: 'weekly',
    priority: brand.featured ? '0.9' : '0.8',
  }));

  const compareEntries: SitemapUrlEntry[] = comparisonPairs.map((pair) => ({
    path: `/compare/${pair.slug}/`,
    lastmod: updated,
    changefreq: 'weekly',
    priority: '0.7',
  }));

  const topicEntries: SitemapUrlEntry[] = topics.map((topic) => ({
    path: `/recommend/${topic.slug}/`,
    lastmod: topic.updated_at,
    changefreq: 'weekly',
    priority: '0.8',
  }));

  const guideEntries: SitemapUrlEntry[] = [...posts, ...tutorials].map((item) => ({
    path: `/guides/${item.slug}/`,
    lastmod: item.updated_at,
    changefreq: 'monthly',
    priority: '0.7',
  }));

  const clientEntries: SitemapUrlEntry[] = clients.map((client) => ({
    path: `/clients/${client.slug}/`,
    lastmod: client.updated_at,
    changefreq: 'monthly',
    priority: '0.7',
  }));

  const issueEntries: SitemapUrlEntry[] = issues.map((issue) => ({
    path: `/issues/${issue.slug}/`,
    lastmod: issue.updated_at,
    changefreq: 'monthly',
    priority: '0.6',
  }));

  return renderUrlSetXml([
    ...mainEntries,
    ...reviewEntries,
    ...compareEntries,
    ...topicEntries,
    ...guideEntries,
    ...clientEntries,
    ...issueEntries,
  ]);
};
