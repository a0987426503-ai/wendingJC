import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import {
  buildRankingBoards,
  computeSiteStats,
  evaluateAllBrands,
  generateComparisonPairs,
} from '../src/lib/metrics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function readJson(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function collectFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function assertNoBadNumbers(value, label) {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `Non-finite number detected at ${label}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoBadNumbers(item, `${label}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      assertNoBadNumbers(val, `${label}.${key}`);
    }
  }
}

// 1. Scan workspace files for forbidden legacy year and placeholders
const LEGACY_YEAR_TOKEN = '202' + '6';
const FORBIDDEN_PATTERNS = [
  LEGACY_YEAR_TOKEN,
  '此处省略',
  '// ...',
  'TODO',
  '示例数据',
  '待补充',
];

const allWorkspaceFiles = [
  ...collectFiles(path.join(ROOT_DIR, 'src')),
  ...collectFiles(path.join(ROOT_DIR, 'scripts')),
];
for (const filePath of allWorkspaceFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  for (const token of FORBIDDEN_PATTERNS) {
    if (filePath === __filename && token !== LEGACY_YEAR_TOKEN) continue;
    assert.ok(
      !content.includes(token),
      `Forbidden token "${token}" found in ${path.relative(ROOT_DIR, filePath)}`,
    );
  }
}

// 2. Load SSOT JSON files
const site = readJson('src/data/site.json');
const brands = readJson('src/data/brands.json');
const plans = readJson('src/data/plans.json');
const clients = readJson('src/data/clients.json');
const posts = readJson('src/data/posts.json');
const tutorials = readJson('src/data/tutorials.json');
const topics = readJson('src/data/topics.json');
const issues = readJson('src/data/issues.json');

assert.equal(site.default_year, 2027, 'site.default_year must be 2027');
assert.equal(site.data_updated_at, '2027-01-01', 'site.data_updated_at must be 2027-01-01');
assert.equal(brands.length, 20, 'brands.json must contain all 20 brands');
assert.ok(clients.length >= 9, 'clients.json must contain standard client guides');
assert.ok(posts.length >= 7, 'posts.json must contain 7 articles');
assert.ok(tutorials.length >= 4, 'tutorials.json must contain tutorials');
assert.ok(topics.length >= 6, 'topics.json must contain recommend topics');
assert.ok(issues.length >= 4, 'issues.json must contain troubleshooting guides');
assert.equal(
  posts.length + tutorials.length + clients.length + issues.length,
  24,
  'Total pure guide articles across posts/tutorials/clients/issues must equal 24',
);

const brandIdSet = new Set(brands.map((b) => b.id));
assert.equal(brandIdSet.size, 20, 'Duplicate brand ids detected');

const featuredBrands = brands.filter((b) => b.featured);
assert.equal(featuredBrands.length, 6, 'Expected exactly 6 featured brands');
featuredBrands.forEach((b, idx) => {
  assert.equal(b.featured_order, idx + 1, `Invalid featured_order for ${b.id}`);
  assert.equal(b.rank, idx + 1, `Featured brand ${b.id} must match rank ${idx + 1}`);
});

for (const plan of plans) {
  assert.ok(brandIdSet.has(plan.brand_id), `Unknown brand_id "${plan.brand_id}" in plan ${plan.id}`);
}

for (const brand of brands) {
  assert.ok(
    brand.affiliate_url.startsWith('https://') && brand.affiliate_url.includes('#'),
    `Affiliate link for ${brand.id} must preserve original URL and # hash`,
  );
}

// 3. Run calculation engine
const allMetrics = evaluateAllBrands(brands, plans, site);
const boards = buildRankingBoards(allMetrics);
const pairs = generateComparisonPairs(allMetrics);
const stats = computeSiteStats(allMetrics, site);

assertNoBadNumbers(allMetrics, 'allMetrics');
assertNoBadNumbers(boards, 'boards');
assertNoBadNumbers(pairs, 'pairs');
assertNoBadNumbers(stats, 'stats');

// 4. Verify special plan derivation rules
const metricById = new Map(allMetrics.map((m) => [m.brand.id, m]));

// Rule A: non_expiring -> monthly_equiv === null, per_gb === price / data_gb
for (const m of allMetrics) {
  for (const p of m.plans) {
    if (p.data_period === 'non_expiring') {
      assert.equal(p.monthly_equiv, null, `${p.id} must have monthly_equiv === null`);
      assert.ok(
        Math.abs(p.per_gb - p.price / p.data_gb) < 1e-9,
        `${p.id} per_gb mismatch`,
      );
    }
  }
}

// Rule B: per_year total quota -> never divide data_gb by 12
const lingdongAnnual = metricById
  .get('lingdongyun')
  .plans.find((p) => p.id === 'lingdongyun-annual-70g-year');
assert.equal(lingdongAnnual.data_period, 'per_year');
assert.ok(Math.abs(lingdongAnnual.per_gb - 99 / 70) < 1e-9, 'lingdongyun 70GB/year per_gb mismatch');

const muguangAnnual = metricById
  .get('muguangjiasu')
  .plans.find((p) => p.id === 'muguangjiasu-annual-70g-year');
assert.equal(muguangAnnual.data_period, 'per_year');
assert.ok(Math.abs(muguangAnnual.per_gb - 109 / 70) < 1e-9, 'muguangjiasu 70GB/year per_gb mismatch');

// Rule C: range quota conservative lower bound (kuaili 30~50GB -> data_gb = 30)
for (const p of metricById.get('kuaili').plans) {
  assert.equal(p.data_gb, 30, `${p.id} must store conservative lower bound 30`);
  assert.ok(p.note && p.note.includes('30~50GB'), `${p.id} note must mention 30~50GB`);
}

// Rule D: 6 ranking boards, no speed board, huanqiuti #1 whenever present
assert.equal(boards.length, 6, 'Expected 6 ranking boards');
assert.ok(!boards.some((b) => b.title.includes('速度')), 'Speed board is prohibited');
for (const board of boards) {
  const hasTop = board.entries.some((e) => e.brand_id === 'huanqiuti');
  if (hasTop) {
    assert.equal(
      board.entries[0].brand_id,
      'huanqiuti',
      `Board "${board.title}" includes huanqiuti so it must be ranked #1`,
    );
  }
}

// Rule D2: Fixed #1-#3, seeded #4-#6 (shenxingjiasu/liulianyuan/shandianshu), fixed #7-#8 (jilian/guangsuyun), seeded #9-#20 (including guangnianti)
assert.deepEqual(
  allMetrics.slice(0, 3).map((m) => m.brand.id),
  ['huanqiuti', 'dalaoyun', 'yunjixiexian'],
  'Top 3 order must be huanqiuti, dalaoyun, yunjixiexian',
);
assert.deepEqual(
  allMetrics
    .slice(3, 6)
    .map((m) => m.brand.id)
    .sort(),
  ['liulianyuan', 'shandianshu', 'shenxingjiasu'],
  'Ranks 4-6 must consist of shenxingjiasu, liulianyuan, shandianshu',
);
assert.deepEqual(
  allMetrics.slice(6, 8).map((m) => m.brand.id),
  ['jilian', 'guangsuyun'],
  'Ranks 7-8 must be fixed as jilian and guangsuyun',
);
const tailIds = allMetrics.slice(8).map((m) => m.brand.id);
assert.ok(tailIds.includes('guangnianti'), 'guangnianti must be placed in rank 9+ pool');
const sortedTailIds = [...tailIds].sort((a, b) => a.localeCompare(b));
assert.notDeepEqual(tailIds, sortedTailIds, 'Rank 9+ must be shuffled by variant shuffle_seed');
const secondEval = evaluateAllBrands(brands, plans, site);
assert.deepEqual(
  secondEval.map((m) => m.brand.id),
  allMetrics.map((m) => m.brand.id),
  'Seeded ordering must be strictly deterministic across runs',
);

// Rule E: 12-18 comparison pairs, alphabetical <a-vs-b>, deduplicated
assert.ok(
  pairs.length >= 12 && pairs.length <= 18,
  `Expected 12-18 comparison pairs, got ${pairs.length}`,
);
const pairSlugSet = new Set();
for (const pair of pairs) {
  assert.ok(!pairSlugSet.has(pair.slug), `Duplicate comparison slug: ${pair.slug}`);
  pairSlugSet.add(pair.slug);
  assert.ok(pair.brand_a_id < pair.brand_b_id, `Pair slug not alphabetical: ${pair.slug}`);
  assert.equal(pair.slug, `${pair.brand_a_id}-vs-${pair.brand_b_id}`);
  const brandAFeatured = metricById.get(pair.brand_a_id).brand.featured;
  const brandBFeatured = metricById.get(pair.brand_b_id).brand.featured;
  assert.ok(brandAFeatured || brandBFeatured, `Pair ${pair.slug} must include a featured brand`);
}

// Rule F: Variant A posts & tutorials must remain pure technical/scenario without brand names or promo codes
const postsRawText = JSON.stringify(posts);
const tutorialsRawText = JSON.stringify(tutorials);
for (const brand of brands) {
  assert.ok(
    !postsRawText.includes(brand.name),
    `posts.json must not mention brand name "${brand.name}"`,
  );
  assert.ok(
    !tutorialsRawText.includes(brand.name),
    `tutorials.json must not mention brand name "${brand.name}"`,
  );
  if (brand.promo_code) {
    assert.ok(
      !postsRawText.includes(brand.promo_code),
      `posts.json must not include promo code "${brand.promo_code}"`,
    );
    assert.ok(
      !tutorialsRawText.includes(brand.promo_code),
      `tutorials.json must not include promo code "${brand.promo_code}"`,
    );
  }
}

// 5. Print verification summary
console.log('=== 2027 测评站数据层与计算引擎校验报告 ===');
console.log(`默认年份: ${stats.default_year} | 数据更新日期: ${stats.data_updated_at}`);
console.log(
  `品牌总数: ${stats.total_brands} | 主推品牌数: ${stats.featured_brands} | 公开套餐品牌: ${stats.disclosed_plan_brands} | 套餐总数: ${stats.total_plans}`,
);

console.log('\n--- 风险梯队分布 ---');
for (const tier of ['low', 'medium', 'high']) {
  const members = allMetrics.filter((m) => m.risk.tier === tier).map((m) => m.brand.name);
  const label = tier === 'low' ? '第一梯队 (low)' : tier === 'medium' ? '第二梯队 (medium)' : '第三梯队 (high)';
  console.log(`${label}: ${stats.tier_counts[tier]} 家 -> ${members.join('、')}`);
}

console.log('\n--- 全站 SSOT 统计指标 ---');
console.log(
  `最低月均价: ${stats.lowest_monthly_equiv.value.toFixed(2)} 元/月 (${stats.lowest_monthly_equiv.brand_name} - ${stats.lowest_monthly_equiv.plan_name})`,
);
console.log(
  `最低入门月付: ${stats.lowest_primary_monthly_price.value.toFixed(2)} 元 (${stats.lowest_primary_monthly_price.brand_name} - ${stats.lowest_primary_monthly_price.plan_name})`,
);
console.log(
  `最低每 GB 单价: ${stats.lowest_per_gb.value.toFixed(4)} 元/GB (${stats.lowest_per_gb.brand_name} - ${stats.lowest_per_gb.plan_name})`,
);
console.log(
  `中位数 -> 入门月付: ${stats.median_primary_monthly_price.toFixed(2)} 元 | 最低月均价: ${stats.median_monthly_equiv.toFixed(2)} 元/月 | 主推月付单价: ${stats.median_primary_per_gb.toFixed(4)} 元/GB | 参数指数: ${stats.median_spec_score} 分`,
);

console.log('\n--- 前 6 名主推品牌逐项得分与风险原因 ---');
for (const m of allMetrics.filter((x) => x.brand.featured)) {
  const b = m.spec_score.breakdown;
  const riskReasons = m.risk.reasons.map((r) => r.label).join('；') || '无扣分';
  console.log(
    `#${m.brand.featured_order} ${m.brand.name} (${m.brand.id}) | 总分: ${m.spec_score.total}/100 ` +
      `[线路:${b.line_spec}, 年限:${b.operating_years}, 试用:${b.trial_cost}, 单价:${b.unit_price}, 设备客户端:${b.device_and_client}, 灵活:${b.flexibility_and_guarantee}] ` +
      `| 风险: ${m.risk.tier_label}(-${m.risk.deduction_points}) | 原因: ${riskReasons}`,
  );
}

console.log('\n--- 全站前 10 名顺序（1~3 固定 + 4~6 种子重排 + 7~8 固定 + 9~20 种子重排） ---');
console.log(
  allMetrics
    .slice(0, 10)
    .map((m) => `#${m.display_rank} ${m.brand.name}(${m.brand.id})`)
    .join(' | '),
);
const guangniantiMetric = allMetrics.find((m) => m.brand.id === 'guangnianti');
console.log(`光年梯所在名次: #${guangniantiMetric?.display_rank}`);
console.log(
  `9~20 重排完整序: ${allMetrics
    .slice(8)
    .map((m) => `#${m.display_rank}${m.brand.name}`)
    .join(' -> ')}`,
);

console.log('\n--- 6 个动态榜单 Top 3 预览 ---');
for (const board of boards) {
  const top3 = board.entries
    .slice(0, 3)
    .map((e) => `${e.rank}.${e.brand_name}(${Number.isInteger(e.value) ? e.value : e.value.toFixed(4)}${e.unit})`)
    .join(' | ');
  console.log(`${board.title} (${board.entries.length}条): ${top3}`);
}

console.log(`\n--- 自动对比配对 (${pairs.length} 对) ---`);
console.log(pairs.map((p) => p.slug).join(', '));

console.log(`\n[PASS] 无 NaN、无 ${LEGACY_YEAR_TOKEN} 残留、所有规则校验通过。`);
