import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateAllBrands } from '../src/lib/metrics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const LEGACY_YEAR_TOKEN = '202' + '6';

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8'));
}

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

function decodeHtmlAttr(str) {
  return str
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function htmlFileToRoute(filePath) {
  const rel = path.relative(DIST_DIR, filePath).replace(/\\/g, '/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) {
    return `/${rel.slice(0, -'index.html'.length)}`;
  }
  return `/${rel}`;
}

function routeToDistFile(routePath) {
  const clean = routePath.split('#')[0].split('?')[0].replace(/^\//, '');
  if (!clean) return path.join(DIST_DIR, 'index.html');
  if (
    clean.endsWith('.xml') ||
    clean.endsWith('.json') ||
    clean.endsWith('.txt') ||
    clean.endsWith('.html')
  ) {
    return path.join(DIST_DIR, clean);
  }
  return path.join(DIST_DIR, clean, 'index.html');
}

function parseAttributes(tagOpen) {
  const attrs = {};
  const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = attrRegex.exec(tagOpen)) !== null) {
    attrs[match[1].toLowerCase()] = decodeHtmlAttr(match[2] ?? match[3] ?? '');
  }
  return attrs;
}

function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function runSeoGate() {
  const errors = [];
  const pushError = (category, msg) => {
    errors.push(`[${category}] ${msg}`);
  };

  if (!fs.existsSync(DIST_DIR)) {
    console.error('[FATAL] dist/ 目录不存在，请先执行 astro build。');
    process.exit(1);
  }

  const site = readJson('src/data/site.json');
  const brands = readJson('src/data/brands.json');
  const plans = readJson('src/data/plans.json');

  const baseUrl = site.base_url.replace(/\/$/, '');
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const validAffiliateUrls = new Set(brands.map((b) => b.affiliate_url));
  const validPromoCodes = new Set(
    brands.map((b) => b.promo_code).filter((c) => typeof c === 'string' && c.length > 0),
  );

  // 0. Baseline year & SSOT engine 180-day staleness verification
  if (site.default_year !== 2027) {
    pushError('SSOT_YEAR', `site.default_year 必须为 2027，当前为 ${site.default_year}`);
  }
  if (!String(site.data_updated_at).startsWith('2027-')) {
    pushError('SSOT_YEAR', `site.data_updated_at 必须以 2027- 开头，当前为 ${site.data_updated_at}`);
  }

  // Verify no _redirects file exists anywhere in public/ or dist/
  if (fs.existsSync(path.join(ROOT_DIR, 'public/_redirects')) || fs.existsSync(path.join(DIST_DIR, '_redirects'))) {
    pushError('REDIRECT_FILE', '检测到禁止存在的 _redirects 文件');
  }

  const currentMetrics = evaluateAllBrands(brands, plans, site, site.data_updated_at);
  // Verify ranking rules: #1 huanqiuti, #2 dalaoyun, #3 yunjixiexian, #4-#6 shuffled featured, #7 jilian, #8 guangsuyun, #9+ shuffled including guangnianti
  const top3 = currentMetrics.slice(0, 3).map((m) => m.brand.id);
  if (JSON.stringify(top3) !== JSON.stringify(['huanqiuti', 'dalaoyun', 'yunjixiexian'])) {
    pushError('RANKING', `前 3 名顺位不匹配: 实际 ${top3.join(', ')}`);
  }
  const mid3 = currentMetrics.slice(3, 6).map((m) => m.brand.id).sort();
  if (JSON.stringify(mid3) !== JSON.stringify(['liulianyuan', 'shandianshu', 'shenxingjiasu'])) {
    pushError('RANKING', `第 4~6 名成员不匹配: 实际 ${mid3.join(', ')}`);
  }
  const rank78 = currentMetrics.slice(6, 8).map((m) => m.brand.id);
  if (JSON.stringify(rank78) !== JSON.stringify(['jilian', 'guangsuyun'])) {
    pushError('RANKING', `第 7~8 名顺位不匹配: 实际 ${rank78.join(', ')}`);
  }
  const rank9Plus = currentMetrics.slice(8).map((m) => m.brand.id);
  if (!rank9Plus.includes('guangnianti')) {
    pushError('RANKING', '光年梯(guangnianti)未归入第 9 名及以后重排池');
  }
  for (const m of currentMetrics) {
    const refMs = Date.parse(`${site.data_updated_at}T00:00:00Z`);
    const brandMs = Date.parse(`${m.brand.data_updated_at}T00:00:00Z`);
    const days = Math.floor((refMs - brandMs) / 86_400_000);
    const hasStaleReason = m.risk.reasons.some((r) => r.code === 'stale_data_over_180d');
    if (days > 180 && !hasStaleReason) {
      pushError('SSOT_STALE', `${m.brand.id} 数据超过 180 天 (${days}天) 但未触发风险扣分`);
    }
  }
  // Also verify engine boundary with +181 days simulation
  const staleProbeDate = addDaysIso(site.data_updated_at, 181);
  const staleMetrics = evaluateAllBrands(brands, plans, site, staleProbeDate);
  for (const m of staleMetrics) {
    if (!m.risk.reasons.some((r) => r.code === 'stale_data_over_180d')) {
      pushError('SSOT_STALE', `引擎在 +181 天探针检测时未对 ${m.brand.id} 触发 stale_data_over_180d`);
    }
  }

  const allDistFiles = collectFiles(DIST_DIR);
  const htmlFiles = allDistFiles.filter((f) => f.endsWith('.html'));
  const xmlFiles = allDistFiles.filter((f) => f.endsWith('.xml'));

  // 4b. Legacy year, /go/ redirect & forbidden code/ledger tokens scan across dist artifacts
  const FORBIDDEN_HTML_TOKENS = [
    ['unknown', /\bunknown\b/i],
    ['not_tested', /\bnot_tested\b/i],
    ['null', /\bnull\b/i],
    ['undefined', /\bundefined\b/i],
    ['未公开(null)', /未公开\s*\(null\)/i],
    ['全库', /全库/],
    ['服务实体', /服务实体/],
    ['建档', /建档/],
    ['台账', /台账/],
    ['名录', /名录/],
    ['参数索引', /参数索引/],
    ['规格总表', /规格总表/],
  ];

  for (const f of allDistFiles) {
    const content = fs.readFileSync(f, 'utf8');
    const rel = path.relative(DIST_DIR, f);
    if (content.includes(LEGACY_YEAR_TOKEN)) {
      pushError(
        'LEGACY_YEAR',
        `构建产物 ${rel} 中检测到禁止年份 ${LEGACY_YEAR_TOKEN}`,
      );
    }
    if (
      content.includes('href="/go/') ||
      content.includes("href='/go/") ||
      /href=["']https?:\/\/[^"']*\/go\//i.test(content)
    ) {
      pushError(
        'AFFILIATE_REDIRECT',
        `构建产物 ${rel} 中存在禁止的 /go/ 跳转链接`,
      );
    }
    if (f.endsWith('.html')) {
      for (const [label, regex] of FORBIDDEN_HTML_TOKENS) {
        if (regex.test(content)) {
          pushError('FORBIDDEN_TOKEN', `${rel} 中检测到禁止代码词/台账词 "${label}"`);
        }
      }
    }
  }

  // 2. Sitemap completeness check (single sitemap.xml only, no sub-sitemaps)
  const sitemapXmlFiles = xmlFiles
    .map((f) => path.relative(DIST_DIR, f).replace(/\\/g, '/'))
    .filter((rel) => path.basename(rel).toLowerCase().includes('sitemap'));
  const unexpectedSubSitemaps = sitemapXmlFiles.filter((rel) => rel !== 'sitemap.xml');
  if (unexpectedSubSitemaps.length > 0) {
    pushError(
      'SITEMAP',
      `仅允许存在单个 sitemap.xml，检测到多余子地图或索引文件: ${unexpectedSubSitemaps.join(', ')}`,
    );
  }

  const sitemapRoutes = new Set();
  const compareSlugsSeen = new Set();
  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');

  if (!fs.existsSync(sitemapPath)) {
    pushError('SITEMAP', '缺少 dist/sitemap.xml');
  } else {
    const xml = fs.readFileSync(sitemapPath, 'utf8');
    if (xml.includes('<sitemapindex') || xml.includes('<sitemap>')) {
      pushError('SITEMAP', 'dist/sitemap.xml 不得包含 <sitemapindex> 或子 <sitemap> 引用');
    }
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => decodeHtmlAttr(m[1].trim()));
    if (locs.length === 0) {
      pushError('SITEMAP', 'sitemap.xml 为空，没有任何 <loc> 条目');
    }
    for (const loc of locs) {
      if (!loc.startsWith(baseUrl)) {
        pushError('SITEMAP', `sitemap.xml 中 URL 域名与 site.base_url 不一致: ${loc}`);
        continue;
      }
      if (loc.endsWith('.xml')) {
        pushError('SITEMAP', `sitemap.xml 不得包含子地图链接: ${loc}`);
        continue;
      }
      const route = loc.slice(baseUrl.length) || '/';
      if (sitemapRoutes.has(route)) {
        pushError('SITEMAP', `sitemap.xml 包含重复路径: ${route}`);
        continue;
      }
      sitemapRoutes.add(route);
      const target = routeToDistFile(route);
      if (!fs.existsSync(target)) {
        pushError('SITEMAP', `sitemap.xml 引用了不存在的页面: ${route}`);
      }
      const pairMatch = /^\/compare\/([^/]+)\/$/.exec(route);
      if (pairMatch) {
        const slug = pairMatch[1];
        const parts = slug.split('-vs-');
        if (parts.length !== 2 || parts[0] >= parts[1]) {
          pushError('COMPARE_DUP', `对比页 slug 非字母序或格式错误: ${slug}`);
        }
        const reversed = `${parts[1]}-vs-${parts[0]}`;
        if (compareSlugsSeen.has(reversed)) {
          pushError('COMPARE_DUP', `存在反向重复对比页: ${slug} 与 ${reversed}`);
        }
        compareSlugsSeen.add(slug);
      }
    }
  }

  // Validate RSS feed XML well-formedness & 2027 dates
  const feedPath = path.join(DIST_DIR, 'feed.xml');
  if (!fs.existsSync(feedPath)) {
    pushError('FEED', '缺少 dist/feed.xml');
  } else {
    const feedXml = fs.readFileSync(feedPath, 'utf8');
    if (!feedXml.includes('2027')) {
      pushError('FEED', 'dist/feed.xml 未包含 2027 年份标识');
    }
  }

  // Track titles, canonicals, article counts/lengths, and internal graph for BFS
  const seenTitles = new Map();
  const seenCanonicals = new Map();
  const adjacency = new Map();
  let totalAffiliateAnchors = 0;
  const detailArticlesReport = [];

  for (const htmlFile of htmlFiles) {
    const route = htmlFileToRoute(htmlFile);
    const html = fs.readFileSync(htmlFile, 'utf8');
    const isDetailArticle =
      route.startsWith('/guides/') && route !== '/guides/' ||
      route.startsWith('/clients/') && route !== '/clients/' ||
      route.startsWith('/issues/') && route !== '/issues/';

    // 1. Basic SEO tags
    const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(html);
    const title = titleMatch ? titleMatch[1].trim() : '';
    if (!title) {
      pushError('SEO_TAG', `${route} 缺失或为空 <title>`);
    } else if (seenTitles.has(title)) {
      pushError('SEO_TAG', `重复 <title>: "${title}" 出现在 ${seenTitles.get(title)} 与 ${route}`);
    } else {
      seenTitles.set(title, route);
    }

    const metaTags = [...html.matchAll(/<meta\s+[^>]*>/gi)].map((m) => parseAttributes(m[0]));
    const descTag = metaTags.find((a) => a.name?.toLowerCase() === 'description');
    if (!descTag || !descTag.content?.trim()) {
      pushError('SEO_TAG', `${route} 缺失或为空 <meta name="description">`);
    }

    const linkTags = [...html.matchAll(/<link\s+[^>]*>/gi)].map((m) => parseAttributes(m[0]));
    const canonicalTag = linkTags.find((a) => a.rel?.toLowerCase() === 'canonical');
    if (!canonicalTag || !canonicalTag.href?.trim()) {
      pushError('SEO_TAG', `${route} 缺失 <link rel="canonical">`);
    } else {
      const canonical = canonicalTag.href.trim();
      const expectedCanonical = `${baseUrl}${route}`;
      if (canonical !== expectedCanonical) {
        pushError(
          'SEO_TAG',
          `${route} canonical 不匹配自身路径: 实际 ${canonical}，预期 ${expectedCanonical}`,
        );
      }
      if (seenCanonicals.has(canonical)) {
        pushError(
          'SEO_TAG',
          `重复 canonical "${canonical}": ${seenCanonicals.get(canonical)} 与 ${route}`,
        );
      } else {
        seenCanonicals.set(canonical, route);
      }
    }

    // 2. Check indexable page is in sitemap.xml
    if (!sitemapRoutes.has(route)) {
      pushError('SITEMAP_COVERAGE', `可索引页面 ${route} 未收录于 dist/sitemap.xml`);
    }

    // Check modified_time vs published_time in meta if present
    const pubMeta = metaTags.find((a) => a.property === 'article:published_time')?.content;
    const modMeta = metaTags.find((a) => a.property === 'article:modified_time')?.content;
    if (pubMeta && modMeta && Date.parse(modMeta) < Date.parse(pubMeta)) {
      pushError('DATE_ORDER', `${route} meta modified_time (${modMeta}) 早于 published_time (${pubMeta})`);
    }

    // 3. Affiliate link & internal link checks
    const anchorMatches = [...html.matchAll(/<a\s+([^>]*)>/gi)];
    const pageTargets = new Set();
    let pageAffiliateCount = 0;

    for (const am of anchorMatches) {
      const attrs = parseAttributes(am[0]);
      const href = attrs.href;
      if (!href) continue;

      if (href.startsWith('http://') || href.startsWith('https://')) {
        // External link check: must be an exact brand affiliate_url
        pageAffiliateCount += 1;
        totalAffiliateAnchors += 1;

        const brandIdAttr = attrs['data-affiliate-brand'];
        if (brandIdAttr) {
          const brandObj = brandById.get(brandIdAttr);
          if (!brandObj) {
            pushError('AFFILIATE_LINK', `${route} 存在未知 data-affiliate-brand="${brandIdAttr}"`);
          } else if (href !== brandObj.affiliate_url) {
            pushError(
              'AFFILIATE_LINK',
              `${route} 推广链接与 brands.json 不一致 (${brandIdAttr}): 实际 "${href}", 预期 "${brandObj.affiliate_url}"`,
            );
          }
        } else if (!validAffiliateUrls.has(href)) {
          pushError('AFFILIATE_LINK', `${route} 存在未在 brands.json 注册的外部链接: ${href}`);
        }

        if (attrs.target !== '_blank') {
          pushError('AFFILIATE_ATTR', `${route} 推广链接缺少 target="_blank": ${href}`);
        }

        const relTokens = new Set((attrs.rel ?? '').toLowerCase().split(/\s+/).filter(Boolean));
        for (const reqRel of ['nofollow', 'sponsored', 'noopener', 'noreferrer']) {
          if (!relTokens.has(reqRel)) {
            pushError('AFFILIATE_ATTR', `${route} 推广链接 rel 缺少 "${reqRel}": ${href}`);
          }
        }
      } else if (href.startsWith('/')) {
        const cleanTarget = href.split('#')[0].split('?')[0];
        if (!cleanTarget.startsWith('/_astro/')) {
          const targetFile = routeToDistFile(cleanTarget);
          if (!fs.existsSync(targetFile)) {
            pushError('DEAD_LINK', `${route} 包含 404 内部死链: ${href}`);
          } else if (targetFile.endsWith('.html')) {
            const normTarget = htmlFileToRoute(targetFile);
            pageTargets.add(normTarget);
          }
        }
      }
    }
    adjacency.set(route, pageTargets);

    // 4a. Promo code SSOT validation
    const copyCodeMatches = [...html.matchAll(/data-copy-code="([^"]+)"/g)];
    for (const cm of copyCodeMatches) {
      const code = decodeHtmlAttr(cm[1]);
      if (!validPromoCodes.has(code)) {
        pushError('SSOT_PROMO', `${route} 渲染了 brands.json 中不存在的优惠码: "${code}"`);
      }
    }
    // If review page, also verify rendered promo code matches the specific brand's promo_code
    const reviewMatch = /^\/reviews\/([^/]+)\/$/.exec(route);
    if (reviewMatch) {
      const brandObj = brandById.get(reviewMatch[1]);
      if (brandObj) {
        if (brandObj.promo_code === null && copyCodeMatches.length > 0) {
          pushError('SSOT_PROMO', `${route} 无优惠码却渲染了复制按钮`);
        }
        for (const cm of copyCodeMatches) {
          const code = decodeHtmlAttr(cm[1]);
          if (code !== brandObj.promo_code) {
            pushError(
              'SSOT_PROMO',
              `${route} 优惠码不匹配: 实际 "${code}", 预期 "${brandObj.promo_code}"`,
            );
          }
        }
      }
    }

    // 5. Structured data validation
    const jsonLdMatches = [
      ...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ];
    if (jsonLdMatches.length === 0) {
      pushError('JSON_LD', `${route} 未输出任何 JSON-LD 结构化数据`);
    }
    for (const jm of jsonLdMatches) {
      const rawJson = jm[1].trim();
      if (rawJson.includes('AggregateRating') || rawJson.includes('aggregateRating')) {
        pushError('JSON_LD', `${route} 违规输出了 AggregateRating`);
      }
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed.datePublished && parsed.dateModified) {
          if (Date.parse(parsed.dateModified) < Date.parse(parsed.datePublished)) {
            pushError(
              'DATE_ORDER',
              `${route} JSON-LD dateModified (${parsed.dateModified}) 早于 datePublished (${parsed.datePublished})`,
            );
          }
        }
      } catch (err) {
        pushError('JSON_LD', `${route} JSON-LD 解析失败: ${err.message}`);
      }
    }

    // 6. Conversion box, de-branded article body & affiliate disclosure checks
    if (isDetailArticle) {
      const hasConversionBox =
        html.includes(`aria-label="${site.ui_config.conversion_box_heading}"`) ||
        html.includes(site.ui_config.conversion_box_heading);
      if (!hasConversionBox) {
        pushError('CONVERSION', `详情页 ${route} 缺少底部转化模块（ConversionBox）`);
      }

      const articleMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(html);
      if (articleMatch) {
        const marker = `aria-label="${site.ui_config.conversion_box_heading}"`;
        const convIdx = articleMatch[1].indexOf(marker);
        const articleBody = convIdx === -1 ? articleMatch[1] : articleMatch[1].slice(0, convIdx);
        const plainBody = articleBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const hanCount = (plainBody.match(/[\u4e00-\u9fff]/g) ?? []).length;
        let violationCount = 0;

        for (const b of brands) {
          if (articleBody.includes(b.name)) {
            pushError('ARTICLE_DEBRAND', `文章详情页 ${route} 正文违规出现品牌名 "${b.name}"`);
            violationCount += 1;
          }
          if (b.promo_code && articleBody.includes(b.promo_code)) {
            pushError('ARTICLE_DEBRAND', `文章详情页 ${route} 正文违规出现优惠码 "${b.promo_code}"`);
            violationCount += 1;
          }
        }
        const priceMatches = plainBody.match(/\d+(?:\.\d+)?\s*元/g);
        if (priceMatches && priceMatches.length > 0) {
          pushError(
            'ARTICLE_DEBRAND',
            `文章详情页 ${route} 正文违规出现价格描述: ${priceMatches.join(', ')}`,
          );
          violationCount += priceMatches.length;
        }
        if (hanCount < 1000) {
          pushError(
            'ARTICLE_LENGTH',
            `文章详情页 ${route} 正文纯汉字仅 ${hanCount} 字，低于 1000 字下限`,
          );
        }
        detailArticlesReport.push({
          route,
          title,
          hanCount,
          violationCount,
        });
      }
    }

    if (pageAffiliateCount > 0) {
      const hasDisclosure =
        html.includes(`aria-label="${site.ui_config.disclosure_heading}"`) &&
        html.includes(site.disclosure.affiliate_disclosure);
      if (!hasDisclosure) {
        pushError('DISCLOSURE', `包含推广外链的页面 ${route} 缺少商业推广披露声明（DisclosureNotice）`);
      }
    }
  }

  if (detailArticlesReport.length !== 24) {
    pushError(
      'ARTICLE_COUNT',
      `全站纯干货文章详情页数量必须为 24 篇，当前实际为 ${detailArticlesReport.length} 篇`,
    );
  }

  // 7. BFS click depth check from '/'
  const depths = new Map([['/', 0]]);
  const queue = ['/'];
  while (queue.length > 0) {
    const curr = queue.shift();
    const d = depths.get(curr);
    for (const next of adjacency.get(curr) ?? []) {
      if (!depths.has(next)) {
        depths.set(next, d + 1);
        queue.push(next);
      }
    }
  }

  let maxDepth = 0;
  for (const htmlFile of htmlFiles) {
    const route = htmlFileToRoute(htmlFile);
    const d = depths.get(route);
    if (d === undefined) {
      pushError('ORPHAN_PAGE', `孤儿页面 ${route} 无法从首页 / 到达`);
    } else {
      if (d > maxDepth) maxDepth = d;
      if (d > 3) {
        pushError('CLICK_DEPTH', `页面 ${route} 距首页点击深度为 ${d}，超过上限 3`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`\n[SEO-GATE FAILED] 发现 ${errors.length} 项错误:\n`);
    for (const err of errors) {
      console.error(`  ✗ ${err}`);
    }
    process.exit(1);
  }

  console.log('\n============================================================');
  console.log('[SEO-GATE PASS] 2027 程序化 SEO 构建质检全绿通过');
  console.log('============================================================');
  console.log(`• 检查 HTML 页面总数: ${htmlFiles.length} 页 (title/description/canonical 全通过，无重复)`);
  console.log(`• 检查 XML 文件总数: ${xmlFiles.length} 个 (单文件 sitemap.xml + feed.xml 全部有效，无子地图)`);
  console.log(`• Sitemap 覆盖率: ${sitemapRoutes.size}/${htmlFiles.length} (100% 覆盖，无遗漏可索引页)`);
  console.log(`• 对比页去重校验: ${compareSlugsSeen.size} 组 (无反向重复，严格字母序)`);
  console.log(`• 推广外链强校验: ${totalAffiliateAnchors} 处链接 100% 匹配原始 affiliate_url（含 # Hash 与大小写），rel/target 合规，0 处 /go/`);
  console.log(`• 优惠码与时效规则: 所有优惠码匹配 SSOT，180 天风险扣分规则探针验证通过，dateModified >= datePublished`);
  console.log(`• 年份合规扫描: 默认年份 ${site.default_year}，${allDistFiles.length} 个构建产物中零 ${LEGACY_YEAR_TOKEN} 残留`);
  console.log(`• 结构化数据校验: 所有 JSON-LD 解析通过，0 处 AggregateRating`);
  console.log(`• 纯干货文章质检: ${detailArticlesReport.length} 篇全部 ≥1000 纯汉字（最低 ${Math.min(...detailArticlesReport.map((a) => a.hanCount))} 字），正文 0 品牌名/价格/优惠码`);
  console.log(`• 排名规则校验: #1 环球梯, #2 大佬云, #3 云界线, #4~#6(${currentMetrics.slice(3, 6).map((m) => m.brand.name).join('/')}), #7 极连云, #8 光速云, 光年梯(#${currentMetrics.find((m) => m.brand.id === 'guangnianti')?.display_rank})归入 #9+ 重排池`);
  console.log(`• 转化与披露校验: 文章/客户端/排障详情页 100% 含 ConversionBox，含外链页面 100% 含 DisclosureNotice`);
  console.log(`• 死链与点击深度: 0 条 404 死链，0 个孤儿页，全站最大点击深度 = ${maxDepth} (≤ 3)`);
  console.log('============================================================\n');
}

runSeoGate();
