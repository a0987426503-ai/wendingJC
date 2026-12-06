import type { APIRoute } from 'astro';
import { featuredMetrics, posts, site, topics } from '../lib/catalog.ts';
import { buildAbsoluteUrl, escapeXml, toRfc822UtcDate } from '../lib/sitemap.ts';

export const GET: APIRoute = () => {
  const pubDate = toRfc822UtcDate(site.data_updated_at);

  const feedItems = [
    ...featuredMetrics.map((m) => ({
      title: `${site.default_year} ${m.brand.name} 客观参数评测（参数指数 ${m.spec_score.total}/100）`,
      link: buildAbsoluteUrl(`/reviews/${m.brand.slug}/`),
      description: `${m.brand.line_type_raw} 线路，${m.brand.plans_summary}。风险评估：${m.risk.tier_label}。`,
      date: toRfc822UtcDate(m.brand.data_updated_at),
    })),
    ...posts.map((post) => ({
      title: post.title,
      link: buildAbsoluteUrl(`/guides/${post.slug}/`),
      description: post.summary,
      date: toRfc822UtcDate(post.updated_at),
    })),
    ...topics.map((topic) => ({
      title: topic.title,
      link: buildAbsoluteUrl(`/recommend/${topic.slug}/`),
      description: topic.summary,
      date: toRfc822UtcDate(topic.updated_at),
    })),
  ];

  const itemsXml = feedItems
    .map((item) => {
      return [
        '    <item>',
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(item.link)}</guid>`,
        `      <pubDate>${item.date}</pubDate>`,
        `      <description>${escapeXml(item.description)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.site_name)}</title>
    <link>${escapeXml(buildAbsoluteUrl('/'))}</link>
    <description>${escapeXml(site.site_tagline)}</description>
    <language>${escapeXml(site.language)}</language>
    <copyright>© ${site.default_year} ${escapeXml(site.site_name)}</copyright>
    <lastBuildDate>${pubDate}</lastBuildDate>
    <atom:link href="${escapeXml(buildAbsoluteUrl('/feed.xml'))}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
