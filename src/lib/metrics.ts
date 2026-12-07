import type {
  Brand,
  BrandMetrics,
  ClientSupportType,
  ComparisonPair,
  DerivedPlan,
  DeviceLimitType,
  LineCategory,
  Plan,
  RankingBoard,
  RankingEntry,
  RiskAssessment,
  RiskDeductionReason,
  RiskTier,
  SiteConfig,
  SiteSummaryStats,
  SpecScoreBreakdown,
  SpecScoreResult,
} from '../types/seo.ts';

const EPSILON = 1e-9;
const MS_PER_DAY = 86_400_000;
const STALE_DAYS_THRESHOLD = 180;
export const LARGE_DATA_THRESHOLD_GB = 200;
export const PINNED_TOP_BRAND_ID = 'huanqiuti';
export const FIXED_TOP_THREE_IDS = [
  'huanqiuti',
  'dalaoyun',
  'yunjixiexian',
] as const;
export const SHUFFLED_MID_FEATURED_IDS = [
  'shenxingjiasu',
  'liulianyuan',
  'shandianshu',
] as const;
export const FIXED_SEVEN_EIGHT_IDS = [
  'jilian',
  'guangsuyun',
] as const;

/**
 * Mulberry32 deterministic PRNG for reproducible variant brand ordering.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  const rng = createSeededRng(seed);
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Enforces fixed ranks #1-#3 (huanqiuti, dalaoyun, yunjixiexian), deterministically
 * shuffles #4-#6 (shenxingjiasu, liulianyuan, shandianshu) via shuffle_seed, fixes
 * #7-#8 (jilian, guangsuyun), and deterministically shuffles #9+ (including guangnianti).
 */
export function orderBrandsWithSeed(
  brands: readonly Brand[],
  shuffleSeed: number,
): Brand[] {
  const byId = new Map<string, Brand>(brands.map((b) => [b.id, b]));
  const excludedIds = new Set<string>([
    ...FIXED_TOP_THREE_IDS,
    ...SHUFFLED_MID_FEATURED_IDS,
    ...FIXED_SEVEN_EIGHT_IDS,
  ]);

  const topThree = FIXED_TOP_THREE_IDS.map((id) => byId.get(id)).filter(
    (b): b is Brand => b !== undefined,
  );

  const midBase = SHUFFLED_MID_FEATURED_IDS.map((id) => byId.get(id)).filter(
    (b): b is Brand => b !== undefined,
  );
  const midShuffled = deterministicShuffle(midBase, shuffleSeed ^ 0x9e3779b9);

  const sevenEight = FIXED_SEVEN_EIGHT_IDS.map((id) => byId.get(id)).filter(
    (b): b is Brand => b !== undefined,
  );

  const tailBase = brands
    .filter((b) => !excludedIds.has(b.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  const tailShuffled = deterministicShuffle(tailBase, shuffleSeed);

  return [...topThree, ...midShuffled, ...sevenEight, ...tailShuffled];
}

/**
 * Comparator helper pinning huanqiuti to #1 whenever present in a list.
 */
export function pinHuanqiutiFirst(a: BrandMetrics, b: BrandMetrics): number {
  if (a.brand.id === PINNED_TOP_BRAND_ID && b.brand.id !== PINNED_TOP_BRAND_ID) {
    return -1;
  }
  if (b.brand.id === PINNED_TOP_BRAND_ID && a.brand.id !== PINNED_TOP_BRAND_ID) {
    return 1;
  }
  return 0;
}

const RISK_TIER_LABELS: Record<RiskTier, RiskAssessment['tier_label']> = {
  low: '第一梯队',
  medium: '第二梯队',
  high: '第三梯队',
};

const LINE_SPEC_SCORES: Record<LineCategory, number> = {
  dedicated: 30,
  dedicated_bgp: 24,
  transit_direct: 14,
  unknown: 10,
};

const DEVICE_LIMIT_SCORES: Record<DeviceLimitType, number> = {
  unlimited: 5,
  gte_5: 4,
  gte_3: 3,
  lt_3: 1,
  unknown: 3,
};

const CLIENT_SUPPORT_SCORES: Record<ClientSupportType, number> = {
  universal: 5,
  official_only: 2,
  unknown: 3,
};

/**
 * Computes the statistical median of a numeric array, returning null for empty input.
 */
export function computeMedian(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Parses an ISO YYYY-MM-DD date string into UTC milliseconds.
 */
function parseIsoDateUtcMs(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid ISO date format: "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day);
}

/**
 * Computes derived monthly equivalent price and per-GB unit price for a plan.
 * - non_expiring plans: monthly_equiv = null, per_gb = price / data_gb
 * - per_year data_period plans (e.g. 70GB/year): per_gb = price / data_gb (never divide data_gb by 12)
 * - per_month data_period with year billing: monthly_equiv = price / 12, per_gb = (price / 12) / data_gb
 * - per_month data_period with month billing: monthly_equiv = price, per_gb = price / data_gb
 */
export function derivePlan(plan: Plan): DerivedPlan {
  if (plan.data_gb <= 0) {
    throw new Error(`Plan "${plan.id}" has invalid data_gb: ${plan.data_gb}`);
  }

  if (plan.data_period === 'non_expiring' || plan.period === 'one_time') {
    return {
      ...plan,
      monthly_equiv: null,
      per_gb: plan.price / plan.data_gb,
    };
  }

  if (plan.period === 'year') {
    const monthlyEquiv = plan.price / 12;
    const perGb =
      plan.data_period === 'per_year'
        ? plan.price / plan.data_gb
        : monthlyEquiv / plan.data_gb;
    return {
      ...plan,
      monthly_equiv: monthlyEquiv,
      per_gb: perGb,
    };
  }

  return {
    ...plan,
    monthly_equiv: plan.price,
    per_gb: plan.price / plan.data_gb,
  };
}

function scoreOperatingYears(operatingYears: number | null): number {
  if (operatingYears === null || operatingYears < 1) return 8;
  if (operatingYears >= 4) return 20;
  if (operatingYears >= 2) return 16;
  return 12;
}

function scoreTrialCost(minPayablePrice: number | null): number {
  if (minPayablePrice === null) return 3;
  if (minPayablePrice <= 15 + EPSILON) return 15;
  if (minPayablePrice <= 25 + EPSILON) return 12;
  if (minPayablePrice <= 40 + EPSILON) return 9;
  if (minPayablePrice <= 60 + EPSILON) return 6;
  return 3;
}

function scoreUnitPrice(primaryPerGb: number | null): number {
  if (primaryPerGb === null) return 3;
  if (primaryPerGb <= 0.15 + EPSILON) return 15;
  if (primaryPerGb <= 0.20 + EPSILON) return 12;
  if (primaryPerGb <= 0.30 + EPSILON) return 9;
  if (primaryPerGb <= 0.50 + EPSILON) return 6;
  return 3;
}

/**
 * Computes the 0-100 parameter specification index (excluding subjective speed tests).
 */
export function computeSpecScore(params: {
  brand: Brand;
  operatingYears: number | null;
  minPayablePrice: number | null;
  primaryMonthlyPerGb: number | null;
  hasMonthlyPlan: boolean;
  hasNonExpiringPlan: boolean;
}): SpecScoreResult {
  const {
    brand,
    operatingYears,
    minPayablePrice,
    primaryMonthlyPerGb,
    hasMonthlyPlan,
    hasNonExpiringPlan,
  } = params;

  const lineSpec = LINE_SPEC_SCORES[brand.line_category];
  const yearsScore = scoreOperatingYears(operatingYears);
  const trialScore = scoreTrialCost(minPayablePrice);
  const unitPriceScore = scoreUnitPrice(primaryMonthlyPerGb);
  const deviceAndClient =
    DEVICE_LIMIT_SCORES[brand.device_limit_type] +
    CLIENT_SUPPORT_SCORES[brand.client_support];

  const flexibilityAndGuarantee =
    (hasMonthlyPlan ? 4 : 0) +
    (hasNonExpiringPlan ? 3 : 0) +
    (brand.refund_policy === 'supported' ? 3 : 0);

  const breakdown: SpecScoreBreakdown = {
    line_spec: lineSpec,
    operating_years: yearsScore,
    trial_cost: trialScore,
    unit_price: unitPriceScore,
    device_and_client: deviceAndClient,
    flexibility_and_guarantee: flexibilityAndGuarantee,
  };

  const total =
    breakdown.line_spec +
    breakdown.operating_years +
    breakdown.trial_cost +
    breakdown.unit_price +
    breakdown.device_and_client +
    breakdown.flexibility_and_guarantee;

  return {
    total,
    max_total: 100,
    breakdown,
  };
}

/**
 * Computes risk deduction points, tier classification, and explicit deduction reasons.
 */
export function computeRiskAssessment(
  brand: Brand,
  operatingYears: number | null,
  referenceDateIso: string,
): RiskAssessment {
  const reasons: RiskDeductionReason[] = [];

  if (operatingYears === null || operatingYears < 1) {
    reasons.push({
      code: 'new_or_unknown_age',
      points: -2,
      label:
        operatingYears === null
          ? '成立年份未公开（-2）'
          : '成立不满 1 年（-2）',
    });
  } else if (operatingYears === 1) {
    reasons.push({
      code: 'about_one_year_age',
      points: -1,
      label: '成立约 1 年（-1）',
    });
  }

  if (brand.line_category === 'unknown') {
    reasons.push({
      code: 'unknown_line',
      points: -2,
      label: '线路类型未公开（-2）',
    });
  } else if (brand.line_category === 'transit_direct') {
    reasons.push({
      code: 'transit_or_direct_only',
      points: -1,
      label: '仅中转或直连线路（-1）',
    });
  }

  if (brand.single_public_source || brand.sources.length <= 1) {
    reasons.push({
      code: 'single_public_source',
      points: -1,
      label: '资料仅单一公开来源（-1）',
    });
  }

  const refMs = parseIsoDateUtcMs(referenceDateIso);
  const brandMs = parseIsoDateUtcMs(brand.data_updated_at);
  const daysElapsed = Math.floor((refMs - brandMs) / MS_PER_DAY);
  if (daysElapsed > STALE_DAYS_THRESHOLD) {
    reasons.push({
      code: 'stale_data_over_180d',
      points: -1,
      label: `资料更新已超过 ${STALE_DAYS_THRESHOLD} 天（-1）`,
    });
  }

  const deductionPoints = reasons.reduce(
    (sum, item) => sum + Math.abs(item.points),
    0,
  );

  let tier: RiskTier = 'high';
  if (deductionPoints <= 1) {
    tier = 'low';
  } else if (deductionPoints <= 3) {
    tier = 'medium';
  }

  return {
    deduction_points: deductionPoints,
    tier,
    tier_label: RISK_TIER_LABELS[tier],
    reasons,
  };
}

/**
 * Evaluates full metrics for a single brand given its associated plans and site baseline.
 */
export function evaluateBrandMetrics(
  brand: Brand,
  brandPlans: readonly Plan[],
  site: SiteConfig,
  asOfDate?: string,
): BrandMetrics {
  const derivedPlans = brandPlans.map(derivePlan);
  const operatingYears =
    brand.launched_year === null
      ? null
      : Math.max(0, site.default_year - brand.launched_year);

  const monthlyPlans = derivedPlans.filter((p) => p.period === 'month');
  const primaryMonthlyPlan =
    monthlyPlans.find((p) => p.is_primary_monthly) ??
    [...monthlyPlans].sort((a, b) => a.price - b.price)[0] ??
    null;

  const minPayablePrice =
    derivedPlans.length > 0
      ? Math.min(...derivedPlans.map((p) => p.price))
      : brand.min_monthly_price;

  const plansWithMonthlyEquiv = derivedPlans.filter(
    (p): p is DerivedPlan & { monthly_equiv: number } =>
      p.monthly_equiv !== null,
  );
  const lowestMonthlyEquivPlan =
    [...plansWithMonthlyEquiv].sort(
      (a, b) => a.monthly_equiv - b.monthly_equiv || a.per_gb - b.per_gb,
    )[0] ?? null;

  const lowestPerGbPlan =
    [...derivedPlans].sort(
      (a, b) => a.per_gb - b.per_gb || a.price - b.price,
    )[0] ?? null;

  const largeDataPlans = derivedPlans.filter(
    (p) =>
      p.data_period === 'per_month' && p.data_gb >= LARGE_DATA_THRESHOLD_GB,
  );
  const largeDataBestPlan =
    [...largeDataPlans].sort(
      (a, b) => a.per_gb - b.per_gb || a.price - b.price,
    )[0] ?? null;

  const hasMonthlyPlan = monthlyPlans.length > 0;
  const hasNonExpiringPlan = derivedPlans.some(
    (p) => p.data_period === 'non_expiring' || p.period === 'one_time',
  );

  const specScore = computeSpecScore({
    brand,
    operatingYears,
    minPayablePrice,
    primaryMonthlyPerGb: primaryMonthlyPlan ? primaryMonthlyPlan.per_gb : null,
    hasMonthlyPlan,
    hasNonExpiringPlan,
  });

  const referenceDate = asOfDate ?? site.data_updated_at;
  const risk = computeRiskAssessment(brand, operatingYears, referenceDate);

  return {
    display_rank: brand.rank,
    brand,
    plans: derivedPlans,
    operating_years: operatingYears,
    primary_monthly_plan: primaryMonthlyPlan,
    min_payable_price: minPayablePrice,
    lowest_monthly_equiv: lowestMonthlyEquivPlan
      ? lowestMonthlyEquivPlan.monthly_equiv
      : null,
    lowest_monthly_equiv_plan: lowestMonthlyEquivPlan,
    lowest_per_gb: lowestPerGbPlan ? lowestPerGbPlan.per_gb : null,
    lowest_per_gb_plan: lowestPerGbPlan,
    large_data_best_per_gb: largeDataBestPlan ? largeDataBestPlan.per_gb : null,
    large_data_best_plan: largeDataBestPlan,
    has_monthly_plan: hasMonthlyPlan,
    has_non_expiring_plan: hasNonExpiringPlan,
    spec_score: specScore,
    risk,
  };
}

/**
 * Evaluates metrics for all brands in the catalog.
 */
export function evaluateAllBrands(
  brands: readonly Brand[],
  plans: readonly Plan[],
  site: SiteConfig,
  asOfDate?: string,
): BrandMetrics[] {
  const plansByBrand = new Map<string, Plan[]>();
  for (const plan of plans) {
    const existing = plansByBrand.get(plan.brand_id);
    if (existing) {
      existing.push(plan);
    } else {
      plansByBrand.set(plan.brand_id, [plan]);
    }
  }

  const orderedBrands = orderBrandsWithSeed(brands, site.shuffle_seed);
  return orderedBrands.map((brand, idx) => {
    const displayRank = idx + 1;
    const syncedBrand: Brand = {
      ...brand,
      rank: displayRank,
      featured_order: brand.featured ? displayRank : null,
    };
    return {
      ...evaluateBrandMetrics(
        syncedBrand,
        plansByBrand.get(brand.id) ?? [],
        site,
        asOfDate,
      ),
      display_rank: displayRank,
    };
  });
}

function compareFeaturedTieBreaker(a: BrandMetrics, b: BrandMetrics): number {
  const pinned = pinHuanqiutiFirst(a, b);
  if (pinned !== 0) return pinned;
  if (a.brand.featured !== b.brand.featured) {
    return a.brand.featured ? -1 : 1;
  }
  return a.display_rank - b.display_rank;
}

function toRankingEntries(
  items: {
    metrics: BrandMetrics;
    value: number;
    unit: string;
    planName: string | null;
  }[],
): RankingEntry[] {
  return items.map((item, idx) => ({
    rank: idx + 1,
    brand_id: item.metrics.brand.id,
    brand_name: item.metrics.brand.name,
    featured: item.metrics.brand.featured,
    value: item.value,
    unit: item.unit,
    plan_name: item.planName,
    spec_score: item.metrics.spec_score.total,
    risk_tier: item.metrics.risk.tier,
  }));
}

/**
 * Builds the 6 objective ranking boards (strictly excluding subjective speed rankings).
 */
export function buildRankingBoards(
  allMetrics: readonly BrandMetrics[],
): RankingBoard[] {
  const specBoard: RankingBoard = {
    key: 'spec_index',
    title: '参数指数榜',
    description: '基于线路规格、运营年限、试用成本、流量单价、设备客户端与灵活度综合评分（0-100，不含主观测速；环球梯置顶基准）',
    sort_direction: 'desc',
    entries: toRankingEntries(
      [...allMetrics]
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            b.spec_score.total - a.spec_score.total ||
            compareFeaturedTieBreaker(a, b),
        )
        .map((m) => ({
          metrics: m,
          value: m.spec_score.total,
          unit: '分',
          planName: m.primary_monthly_plan?.name ?? null,
        })),
    ),
  };

  const lowestMonthlyEquivBoard: RankingBoard = {
    key: 'lowest_monthly_equiv',
    title: '最低月均价榜',
    description: '按月付或年付折合月均最低价格升序排列（不含一次性不限时流量包；环球梯置顶基准）',
    sort_direction: 'asc',
    entries: toRankingEntries(
      allMetrics
        .filter((m) => m.lowest_monthly_equiv !== null)
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (a.lowest_monthly_equiv as number) -
              (b.lowest_monthly_equiv as number) ||
            compareFeaturedTieBreaker(a, b),
        )
        .map((m) => ({
          metrics: m,
          value: m.lowest_monthly_equiv as number,
          unit: '元/月',
          planName: m.lowest_monthly_equiv_plan?.name ?? null,
        })),
    ),
  };

  const lowestPerGbBoard: RankingBoard = {
    key: 'lowest_per_gb',
    title: '流量单价榜',
    description: '按各品牌公开套餐中的最低每 GB 单价升序排列（环球梯置顶基准）',
    sort_direction: 'asc',
    entries: toRankingEntries(
      allMetrics
        .filter((m) => m.lowest_per_gb !== null)
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (a.lowest_per_gb as number) - (b.lowest_per_gb as number) ||
            compareFeaturedTieBreaker(a, b),
        )
        .map((m) => ({
          metrics: m,
          value: m.lowest_per_gb as number,
          unit: '元/GB',
          planName: m.lowest_per_gb_plan?.name ?? null,
        })),
    ),
  };

  const trialCostBoard: RankingBoard = {
    key: 'trial_cost',
    title: '试用成本榜',
    description: '按首次购入最低可付金额升序排列，反映最低门槛试错成本（环球梯置顶基准）',
    sort_direction: 'asc',
    entries: toRankingEntries(
      allMetrics
        .filter((m) => m.min_payable_price !== null)
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (a.min_payable_price as number) -
              (b.min_payable_price as number) ||
            compareFeaturedTieBreaker(a, b),
        )
        .map((m) => ({
          metrics: m,
          value: m.min_payable_price as number,
          unit: '元',
          planName: m.primary_monthly_plan?.name ?? null,
        })),
    ),
  };

  const operatingYearsBoard: RankingBoard = {
    key: 'operating_years',
    title: '运营年限榜',
    description: '按已公开上线年份计算的持续运营年限降序排列（环球梯置顶基准）',
    sort_direction: 'desc',
    entries: toRankingEntries(
      allMetrics
        .filter((m) => m.operating_years !== null)
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (b.operating_years as number) - (a.operating_years as number) ||
            b.spec_score.total - a.spec_score.total ||
            compareFeaturedTieBreaker(a, b),
        )
        .map((m) => ({
          metrics: m,
          value: m.operating_years as number,
          unit: '年',
          planName: m.brand.launched_year ? `${m.brand.launched_year} 年上线` : null,
        })),
    ),
  };

  const largeDataPerGbBoard: RankingBoard = {
    key: 'large_data_per_gb',
    title: '大流量单价榜',
    description: `按月均流量不低于 ${LARGE_DATA_THRESHOLD_GB}GB 档位套餐的最低每 GB 单价升序排列`,
    sort_direction: 'asc',
    entries: toRankingEntries(
      allMetrics
        .filter((m) => m.large_data_best_per_gb !== null)
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (a.large_data_best_per_gb as number) -
              (b.large_data_best_per_gb as number) ||
            compareFeaturedTieBreaker(a, b),
        )
        .map((m) => ({
          metrics: m,
          value: m.large_data_best_per_gb as number,
          unit: '元/GB',
          planName: m.large_data_best_plan?.name ?? null,
        })),
    ),
  };

  return [
    specBoard,
    lowestMonthlyEquivBoard,
    lowestPerGbBoard,
    trialCostBoard,
    operatingYearsBoard,
    largeDataPerGbBoard,
  ];
}

function buildCanonicalPairSlug(slugA: string, slugB: string): {
  slug: string;
  firstIsA: boolean;
} {
  if (slugA < slugB) {
    return { slug: `${slugA}-vs-${slugB}`, firstIsA: true };
  }
  return { slug: `${slugB}-vs-${slugA}`, firstIsA: false };
}

function computeCompetitorDistance(
  anchor: BrandMetrics,
  candidate: BrandMetrics,
): { distance: number; reasons: string[] } {
  const reasons: string[] = [];
  const aMonthly = anchor.primary_monthly_plan?.price ?? 25;
  const bMonthly = candidate.primary_monthly_plan?.price ?? 25;
  const monthlyDiff = Math.abs(aMonthly - bMonthly);

  const aEquiv = anchor.lowest_monthly_equiv ?? aMonthly;
  const bEquiv = candidate.lowest_monthly_equiv ?? bMonthly;
  const equivDiff = Math.abs(aEquiv - bEquiv);

  let distance = monthlyDiff * 2.0 + equivDiff * 1.0;

  if (monthlyDiff <= 3 + EPSILON) {
    reasons.push(`入门月付价差在 ${monthlyDiff.toFixed(2).replace(/\.00$/, '')} 元以内`);
  }
  if (equivDiff <= 1 + EPSILON) {
    reasons.push('年付折合月均价相近');
  }

  if (anchor.brand.line_category === candidate.brand.line_category) {
    reasons.push(`同属${anchor.brand.line_type_raw}专线定位`);
  } else {
    distance += 6;
  }

  const aYears = anchor.operating_years ?? 0;
  const bYears = candidate.operating_years ?? 0;
  const yearDiff = Math.abs(aYears - bYears);
  distance += yearDiff * 1.5;
  if (yearDiff === 0) {
    reasons.push('上线运营年限相同');
  }

  const specDiff = Math.abs(anchor.spec_score.total - candidate.spec_score.total);
  distance += specDiff * 0.25;

  if (candidate.brand.featured) {
    reasons.push('均为主推梯队参考样本');
  }

  if (reasons.length === 0) {
    reasons.push('价格与规格指数邻近');
  }

  return { distance, reasons };
}

/**
 * Generates deduplicated 1-on-1 comparison pairs anchored on the 6 featured brands.
 * Target count: 12 to 18 unique pairs, slugs strictly sorted alphabetically as `<a-vs-b>`.
 */
export function generateComparisonPairs(
  allMetrics: readonly BrandMetrics[],
  options?: { minPairs?: number; maxPairs?: number },
): ComparisonPair[] {
  const minPairs = options?.minPairs ?? 12;
  const maxPairs = options?.maxPairs ?? 18;

  const featuredAnchors = allMetrics
    .filter((m) => m.brand.featured)
    .sort((a, b) => a.display_rank - b.display_rank);

  const validCompetitors = allMetrics.filter(
    (m) => m.primary_monthly_plan !== null && m.brand.line_category !== 'unknown',
  );

  const rankedNeighborsByAnchor = featuredAnchors.map((anchor) => {
    const neighbors = validCompetitors
      .filter((candidate) => candidate.brand.id !== anchor.brand.id)
      .map((candidate) => {
        const { distance, reasons } = computeCompetitorDistance(anchor, candidate);
        return { anchor, candidate, distance, reasons };
      })
      .sort(
        (x, y) =>
          x.distance - y.distance ||
          compareFeaturedTieBreaker(x.candidate, y.candidate),
      );
    return neighbors;
  });

  const pairMap = new Map<string, ComparisonPair>();
  const initialNeighborsPerAnchor = 3;

  const tryAddCandidate = (item: {
    anchor: BrandMetrics;
    candidate: BrandMetrics;
    distance: number;
    reasons: string[];
  }) => {
    if (pairMap.size >= maxPairs) return;
    const { slug, firstIsA } = buildCanonicalPairSlug(
      item.anchor.brand.slug,
      item.candidate.brand.slug,
    );
    if (pairMap.has(slug)) return;

    const first = firstIsA ? item.anchor : item.candidate;
    const second = firstIsA ? item.candidate : item.anchor;
    const similarityScore = Math.max(
      0,
      Math.round((100 - item.distance * 2) * 10) / 10,
    );

    pairMap.set(slug, {
      slug,
      brand_a_id: first.brand.id,
      brand_b_id: second.brand.id,
      brand_a_name: first.brand.name,
      brand_b_name: second.brand.name,
      featured_anchor_id: item.anchor.brand.id,
      similarity_score: similarityScore,
      match_reasons: item.reasons,
    });
  };

  for (let round = 0; round < initialNeighborsPerAnchor; round += 1) {
    for (const list of rankedNeighborsByAnchor) {
      if (list[round]) {
        tryAddCandidate(list[round]);
      }
    }
  }

  let extraRound = initialNeighborsPerAnchor;
  while (pairMap.size < minPairs) {
    let addedInRound = false;
    for (const list of rankedNeighborsByAnchor) {
      if (list[extraRound]) {
        const before = pairMap.size;
        tryAddCandidate(list[extraRound]);
        if (pairMap.size > before) {
          addedInRound = true;
        }
      }
    }
    if (!addedInRound) break;
    extraRound += 1;
  }

  return [...pairMap.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * Computes site-wide SSOT summary statistics dynamically from brand/plan data.
 */
export function computeSiteStats(
  allMetrics: readonly BrandMetrics[],
  site: SiteConfig,
): SiteSummaryStats {
  const tierCounts: Record<RiskTier, number> = {
    low: 0,
    medium: 0,
    high: 0,
  };
  for (const m of allMetrics) {
    tierCounts[m.risk.tier] += 1;
  }

  const featuredCount = allMetrics.filter((m) => m.brand.featured).length;
  const disclosedPlanBrands = allMetrics.filter((m) => m.plans.length > 0).length;
  const totalPlans = allMetrics.reduce((sum, m) => sum + m.plans.length, 0);

  const monthlyEquivCandidates = allMetrics
    .filter((m) => m.lowest_monthly_equiv_plan !== null && m.lowest_monthly_equiv !== null)
    .sort(
      (a, b) =>
        (a.lowest_monthly_equiv as number) - (b.lowest_monthly_equiv as number) ||
        compareFeaturedTieBreaker(a, b),
    );
  const lowestMonthlyEquivBrand = monthlyEquivCandidates[0] ?? null;

  const primaryMonthlyCandidates = allMetrics
    .filter((m) => m.primary_monthly_plan !== null)
    .sort(
      (a, b) =>
        (a.primary_monthly_plan as DerivedPlan).price -
          (b.primary_monthly_plan as DerivedPlan).price ||
        compareFeaturedTieBreaker(a, b),
    );
  const lowestPrimaryMonthlyBrand = primaryMonthlyCandidates[0] ?? null;

  const perGbCandidates = allMetrics
    .filter((m) => m.lowest_per_gb_plan !== null && m.lowest_per_gb !== null)
    .sort(
      (a, b) =>
        (a.lowest_per_gb as number) - (b.lowest_per_gb as number) ||
        compareFeaturedTieBreaker(a, b),
    );
  const lowestPerGbBrand = perGbCandidates[0] ?? null;

  return {
    default_year: site.default_year,
    data_updated_at: site.data_updated_at,
    total_brands: allMetrics.length,
    featured_brands: featuredCount,
    non_featured_brands: allMetrics.length - featuredCount,
    disclosed_plan_brands: disclosedPlanBrands,
    total_plans: totalPlans,
    tier_counts: tierCounts,
    lowest_monthly_equiv:
      lowestMonthlyEquivBrand && lowestMonthlyEquivBrand.lowest_monthly_equiv_plan
        ? {
            value: lowestMonthlyEquivBrand.lowest_monthly_equiv as number,
            brand_id: lowestMonthlyEquivBrand.brand.id,
            brand_name: lowestMonthlyEquivBrand.brand.name,
            plan_id: lowestMonthlyEquivBrand.lowest_monthly_equiv_plan.id,
            plan_name: lowestMonthlyEquivBrand.lowest_monthly_equiv_plan.name,
          }
        : null,
    lowest_primary_monthly_price:
      lowestPrimaryMonthlyBrand && lowestPrimaryMonthlyBrand.primary_monthly_plan
        ? {
            value: lowestPrimaryMonthlyBrand.primary_monthly_plan.price,
            brand_id: lowestPrimaryMonthlyBrand.brand.id,
            brand_name: lowestPrimaryMonthlyBrand.brand.name,
            plan_id: lowestPrimaryMonthlyBrand.primary_monthly_plan.id,
            plan_name: lowestPrimaryMonthlyBrand.primary_monthly_plan.name,
          }
        : null,
    lowest_per_gb:
      lowestPerGbBrand && lowestPerGbBrand.lowest_per_gb_plan
        ? {
            value: lowestPerGbBrand.lowest_per_gb as number,
            brand_id: lowestPerGbBrand.brand.id,
            brand_name: lowestPerGbBrand.brand.name,
            plan_id: lowestPerGbBrand.lowest_per_gb_plan.id,
            plan_name: lowestPerGbBrand.lowest_per_gb_plan.name,
          }
        : null,
    median_primary_monthly_price: computeMedian(
      primaryMonthlyCandidates.map(
        (m) => (m.primary_monthly_plan as DerivedPlan).price,
      ),
    ),
    median_monthly_equiv: computeMedian(
      monthlyEquivCandidates.map((m) => m.lowest_monthly_equiv as number),
    ),
    median_primary_per_gb: computeMedian(
      primaryMonthlyCandidates.map(
        (m) => (m.primary_monthly_plan as DerivedPlan).per_gb,
      ),
    ),
    median_spec_score: computeMedian(allMetrics.map((m) => m.spec_score.total)),
  };
}
