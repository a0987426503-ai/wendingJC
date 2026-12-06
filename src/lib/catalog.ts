import siteRaw from '../data/site.json' with { type: 'json' };
import brandsRaw from '../data/brands.json' with { type: 'json' };
import plansRaw from '../data/plans.json' with { type: 'json' };
import clientsRaw from '../data/clients.json' with { type: 'json' };
import postsRaw from '../data/posts.json' with { type: 'json' };
import tutorialsRaw from '../data/tutorials.json' with { type: 'json' };
import topicsRaw from '../data/topics.json' with { type: 'json' };
import issuesRaw from '../data/issues.json' with { type: 'json' };
import {
  buildRankingBoards,
  computeSiteStats,
  evaluateAllBrands,
  generateComparisonPairs,
} from './metrics.ts';
import type {
  Brand,
  BrandMetrics,
  ClientGuideItem,
  ComparisonPair,
  ContentArticleItem,
  IssueItem,
  Plan,
  RankingBoard,
  SiteConfig,
  SiteSummaryStats,
  TopicItem,
  TutorialItem,
} from '../types/seo.ts';

export const site = siteRaw as SiteConfig;
export const brands = brandsRaw as Brand[];
export const plans = plansRaw as Plan[];
export const clients = clientsRaw as ClientGuideItem[];
export const posts = postsRaw as ContentArticleItem[];
export const tutorials = tutorialsRaw as TutorialItem[];
export const topics = topicsRaw as TopicItem[];
export const issues = issuesRaw as IssueItem[];

export const allMetrics: BrandMetrics[] = evaluateAllBrands(brands, plans, site);
export const metricsByBrandId = new Map<string, BrandMetrics>(
  allMetrics.map((m) => [m.brand.id, m]),
);
export const brandBySlug = new Map<string, Brand>(
  brands.map((b) => [b.slug, b]),
);
export const featuredBrands: Brand[] = brands
  .filter((b) => b.featured)
  .sort(
    (a, b) =>
      (a.featured_order ?? Number.MAX_SAFE_INTEGER) -
      (b.featured_order ?? Number.MAX_SAFE_INTEGER),
  );
export const featuredMetrics: BrandMetrics[] = featuredBrands
  .map((b) => metricsByBrandId.get(b.id))
  .filter((m): m is BrandMetrics => m !== undefined);

export const rankingBoards: RankingBoard[] = buildRankingBoards(allMetrics);
export const comparisonPairs: ComparisonPair[] = generateComparisonPairs(allMetrics);
export const siteStats: SiteSummaryStats = computeSiteStats(allMetrics, site);
