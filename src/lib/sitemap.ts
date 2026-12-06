import { site } from './catalog.ts';

export interface SitemapUrlEntry {
  path: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildAbsoluteUrl(path: string): string {
  const base = site.base_url.replace(/\/$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function renderUrlSetXml(entries: SitemapUrlEntry[]): Response {
  const body = entries
    .map((entry) => {
      const loc = escapeXml(buildAbsoluteUrl(entry.path));
      const lastmod = escapeXml(entry.lastmod ?? site.data_updated_at);
      const changefreq = entry.changefreq ?? 'weekly';
      const priority = entry.priority ?? '0.7';
      return [
        '  <url>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
}

export function renderSitemapIndexXml(sitemapPaths: string[]): Response {
  const lastmod = escapeXml(site.data_updated_at);
  const body = sitemapPaths
    .map((path) => {
      const loc = escapeXml(buildAbsoluteUrl(path));
      return [
        '  <sitemap>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        '  </sitemap>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
}

export function toRfc822UtcDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return new Date(`${site.data_updated_at}T00:00:00Z`).toUTCString();
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0),
  );
  return date.toUTCString();
}
