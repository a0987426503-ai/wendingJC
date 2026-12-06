/**
 * Programmatic SEO Review Site - Core TypeScript Schema (2027)
 * SSOT type definitions for site config, brands, plans, clients, posts, tutorials, and metrics.
 */

export type DataStatus = 'verified' | 'unknown' | 'not_tested';

export type LineCategory =
  | 'dedicated'
  | 'dedicated_bgp'
  | 'transit_direct'
  | 'unknown';

export type PlanPeriod = 'month' | 'year' | 'one_time';

export type DataPeriod = 'per_month' | 'per_year' | 'non_expiring';

export type DeviceLimitType =
  | 'unlimited'
  | 'gte_5'
  | 'gte_3'
  | 'lt_3'
  | 'unknown';

export type ClientSupportType = 'universal' | 'official_only' | 'unknown';

export type RefundPolicyType = 'supported' | 'unsupported' | 'unknown';

export type RiskTier = 'low' | 'medium' | 'high';

export interface KeywordLevelConfig {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  page_role: string;
  keywords: string[];
  homepage_primary?: string[];
  planned_titles?: string[];
}

export interface SiteDisclosure {
  neutrality_statement: string;
  affiliate_disclosure: string;
  methodology_note: string;
  no_fabrication_policy: string;
  footer_disclaimer: string;
}

export type LayoutVariant = 'classic' | 'compact' | 'editorial';

export type AccentTheme = 'slate-blue' | 'emerald-ink' | 'indigo-stone';

export type HeaderStyle = 'single-bar' | 'stacked';

export type FooterColumnKey = 'categories' | 'featured' | 'trust';

export interface SiteUiConfig {
  layout_variant: LayoutVariant;
  accent_theme: AccentTheme;
  header_style: HeaderStyle;
  footer_columns_order: FooterColumnKey[];
  nav_dropdown_label: string;
  featured_banner_badge: string;
  featured_banner_subtitle: string;
  conversion_box_heading: string;
  conversion_box_subheading: string;
  disclosure_heading: string;
}

export interface SiteConfig {
  variant_id: string;
  persona: string;
  shuffle_seed: number;
  site_name: string;
  site_tagline: string;
  domain: string;
  base_url: string;
  language: string;
  default_year: number;
  data_updated_at: string;
  ui_config: SiteUiConfig;
  keyword_strategy: {
    level_1_core: KeywordLevelConfig;
    level_2_category: KeywordLevelConfig;
    level_3_clients: KeywordLevelConfig;
    level_4_pricing: KeywordLevelConfig;
    level_5_technical: KeywordLevelConfig;
  };
  disclosure: SiteDisclosure;
}

export interface TopicItem {
  id: string;
  slug: string;
  title: string;
  keyword_level: 1 | 2 | 3 | 4 | 5;
  target_keywords: string[];
  summary: string;
  updated_at: string;
}

export interface IssueItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  updated_at: string;
}

export interface BrandSourceRecord {
  label: string;
  updated_at: string;
}

export interface BrandConflictItem {
  topic: string;
  source_a: string;
  source_b: string;
  note?: string;
}

export interface Brand {
  id: string;
  slug: string;
  rank: number;
  name: string;
  featured: boolean;
  featured_order: number | null;
  affiliate_url: string;
  promo_code: string | null;
  launched_year: number | null;
  min_monthly_price: number | null;
  plans_summary: string;
  line_type_raw: string;
  line_category: LineCategory;
  protocols_raw: string;
  protocols: string[];
  node_count: number | null;
  device_limit: number | null;
  device_limit_type: DeviceLimitType;
  client_support: ClientSupportType;
  refund_policy: RefundPolicyType;
  free_trial_status: DataStatus;
  ai_unlock_status: DataStatus;
  streaming_unlock_status: DataStatus;
  speed_test_status: DataStatus;
  single_public_source: boolean;
  sources: BrandSourceRecord[];
  conflicts?: BrandConflictItem[];
  data_updated_at: string;
}

export interface Plan {
  id: string;
  brand_id: string;
  name: string;
  period: PlanPeriod;
  price: number;
  currency: 'CNY';
  data_gb: number;
  data_period: DataPeriod;
  is_primary_monthly: boolean;
  note: string | null;
}

export interface DerivedPlan extends Plan {
  monthly_equiv: number | null;
  per_gb: number;
}

export interface ClientGuideItem {
  id: string;
  slug: string;
  name: string;
  aliases: string[];
  platforms: string[];
  supported_protocols: string[];
  target_keywords: string[];
  summary: string;
  setup_steps_outline: string[];
  updated_at: string;
}

export interface ContentArticleItem {
  id: string;
  slug: string;
  title: string;
  keyword_level: 1 | 2 | 3 | 4 | 5;
  category: string;
  target_keywords: string[];
  status: 'planned' | 'published';
  summary: string;
  key_questions: string[];
  related_client_slugs: string[];
  related_brand_ids: string[];
  updated_at: string;
}

export interface TutorialItem {
  id: string;
  slug: string;
  title: string;
  client_slug: string | null;
  keyword_level: 1 | 2 | 3 | 4 | 5;
  target_keywords: string[];
  difficulty: 'beginner' | 'intermediate';
  status: 'planned' | 'published';
  summary: string;
  outline: string[];
  updated_at: string;
}

export interface SpecScoreBreakdown {
  line_spec: number;
  operating_years: number;
  trial_cost: number;
  unit_price: number;
  device_and_client: number;
  flexibility_and_guarantee: number;
}

export interface SpecScoreResult {
  total: number;
  max_total: 100;
  breakdown: SpecScoreBreakdown;
}

export interface RiskDeductionReason {
  code:
    | 'new_or_unknown_age'
    | 'about_one_year_age'
    | 'unknown_line'
    | 'transit_or_direct_only'
    | 'single_public_source'
    | 'stale_data_over_180d';
  points: number;
  label: string;
}

export interface RiskAssessment {
  deduction_points: number;
  tier: RiskTier;
  tier_label: '第一梯队' | '第二梯队' | '第三梯队';
  reasons: RiskDeductionReason[];
}

export interface BrandMetrics {
  display_rank: number;
  brand: Brand;
  plans: DerivedPlan[];
  operating_years: number | null;
  primary_monthly_plan: DerivedPlan | null;
  min_payable_price: number | null;
  lowest_monthly_equiv: number | null;
  lowest_monthly_equiv_plan: DerivedPlan | null;
  lowest_per_gb: number | null;
  lowest_per_gb_plan: DerivedPlan | null;
  large_data_best_per_gb: number | null;
  large_data_best_plan: DerivedPlan | null;
  has_monthly_plan: boolean;
  has_non_expiring_plan: boolean;
  spec_score: SpecScoreResult;
  risk: RiskAssessment;
}

export type RankingKey =
  | 'spec_index'
  | 'lowest_monthly_equiv'
  | 'lowest_per_gb'
  | 'trial_cost'
  | 'operating_years'
  | 'large_data_per_gb';

export interface RankingEntry {
  rank: number;
  brand_id: string;
  brand_name: string;
  featured: boolean;
  value: number;
  unit: string;
  plan_name: string | null;
  spec_score: number;
  risk_tier: RiskTier;
}

export interface RankingBoard {
  key: RankingKey;
  title: string;
  description: string;
  sort_direction: 'asc' | 'desc';
  entries: RankingEntry[];
}

export interface ComparisonPair {
  slug: string;
  brand_a_id: string;
  brand_b_id: string;
  brand_a_name: string;
  brand_b_name: string;
  featured_anchor_id: string;
  similarity_score: number;
  match_reasons: string[];
}

export interface SiteSummaryStats {
  default_year: number;
  data_updated_at: string;
  total_brands: number;
  featured_brands: number;
  non_featured_brands: number;
  disclosed_plan_brands: number;
  total_plans: number;
  tier_counts: Record<RiskTier, number>;
  lowest_monthly_equiv: {
    value: number;
    brand_id: string;
    brand_name: string;
    plan_id: string;
    plan_name: string;
  } | null;
  lowest_primary_monthly_price: {
    value: number;
    brand_id: string;
    brand_name: string;
    plan_id: string;
    plan_name: string;
  } | null;
  lowest_per_gb: {
    value: number;
    brand_id: string;
    brand_name: string;
    plan_id: string;
    plan_name: string;
  } | null;
  median_primary_monthly_price: number | null;
  median_monthly_equiv: number | null;
  median_primary_per_gb: number | null;
  median_spec_score: number | null;
}
