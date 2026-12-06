import { allMetrics, site, topics } from './catalog.ts';
import { pinHuanqiutiFirst } from './metrics.ts';
import type { BrandMetrics, TopicItem } from '../types/seo.ts';

export interface TopicEvaluationConfig {
  topic: TopicItem;
  filterLabel: string;
  realDemand: string;
  inclusionRule: string;
  exclusionRule: string;
  matches: BrandMetrics[];
  excludedCount: number;
  subScenarios: {
    label: string;
    recommended: BrandMetrics[];
    note: string;
  }[];
  faqs: { q: string; a: string }[];
  getBrandReason: (m: BrandMetrics) => string;
}

const sortDefault = (a: BrandMetrics, b: BrandMetrics): number =>
  pinHuanqiutiFirst(a, b) ||
  (a.brand.featured_order ?? 999) - (b.brand.featured_order ?? 999) ||
  b.spec_score.total - a.spec_score.total ||
  a.display_rank - b.display_rank;

export function buildTopicEvaluation(topicSlug: string): TopicEvaluationConfig {
  const topic = topics.find((t) => t.slug === topicSlug);
  if (!topic) {
    throw new Error(`Unknown topic slug: ${topicSlug}`);
  }

  let filterLabel = '';
  let realDemand = '';
  let inclusionRule = '';
  let exclusionRule = '';
  let matches: BrandMetrics[] = [];
  let getBrandReason: (m: BrandMetrics) => string = (m) =>
    `${m.brand.line_type_raw} 架构，参数指数 ${m.spec_score.total}/100。`;

  switch (topic.slug) {
    case 'budget': {
      filterLabel = '主推月付起步价 ≤ 20 元';
      realDemand =
        '预算敏感型与首次试错用户往往只需要一条可靠的入门线路验证本地宽带兼容性，不希望首单即承担 30 元以上的高月费门槛。';
      inclusionRule = '已公开月付套餐且主推入门月付标价 ≤ 20 元人民币。';
      exclusionRule = '淘汰未公开套餐定价或入门月付高于 20 元的品牌。';
      matches = allMetrics
        .filter((m) => m.primary_monthly_plan !== null && m.primary_monthly_plan.price <= 20)
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (a.primary_monthly_plan?.price ?? 999) - (b.primary_monthly_plan?.price ?? 999) ||
            sortDefault(a, b),
        );
      getBrandReason = (m) => {
        const p = m.primary_monthly_plan!;
        return `入门月付仅 ${p.price} 元（含 ${p.data_gb}GB/月，单价 ${p.per_gb.toFixed(4)} 元/GB），采用 ${m.brand.line_type_raw} 线路，适合低成本试错。`;
      };
      break;
    }

    case 'annual': {
      filterLabel = '含年付特惠包 ≤ 120 元/年';
      realDemand =
        '已通过月付确认网络环境适配的用户，通常希望通过年付锁定 10 元/月以内的保活成本，但必须警惕把“整年总量套餐”误当成“每月重置”。';
      inclusionRule = '公开套餐中包含 period = year 且年付标价 ≤ 120 元的档位。';
      exclusionRule = '淘汰仅提供月付或未公开年付方案的品牌。';
      matches = allMetrics
        .filter((m) => m.plans.some((p) => p.period === 'year' && p.price <= 120))
        .sort(
          (a, b) =>
            pinHuanqiutiFirst(a, b) ||
            (a.lowest_monthly_equiv ?? 999) - (b.lowest_monthly_equiv ?? 999) ||
            sortDefault(a, b),
        );
      getBrandReason = (m) => {
        const y = m.plans.find((p) => p.period === 'year' && p.price <= 120)!;
        const quotaDesc =
          y.data_period === 'per_year'
            ? `整年总量 ${y.data_gb}GB/年（单价 ${y.per_gb.toFixed(4)} 元/GB，注意非每月重置）`
            : `每月 ${y.data_gb}GB（折合 ${y.monthly_equiv?.toFixed(2)} 元/月，单价 ${y.per_gb.toFixed(4)} 元/GB）`;
        return `年付标价 ${y.price} 元/年，配额为 ${quotaDesc}。`;
      };
      break;
    }

    case 'non-expiring': {
      filterLabel = '包含一次性不限时按量流量包（non_expiring）';
      realDemand =
        '低频查阅资料、出差备用或已有主力机场的用户，按月续费容易造成流量月底清零浪费，因此需要购买一次长期有效的不限时流量包。';
      inclusionRule = '套餐库中明确包含 data_period = non_expiring 的一次性流量包。';
      exclusionRule = '淘汰仅提供按月或按年周期重置套餐的品牌。';
      matches = allMetrics
        .filter((m) => m.has_non_expiring_plan)
        .sort((a, b) => {
          const pa = a.plans.find((p) => p.data_period === 'non_expiring')?.per_gb ?? 999;
          const pb = b.plans.find((p) => p.data_period === 'non_expiring')?.per_gb ?? 999;
          return pa - pb || sortDefault(a, b);
        });
      getBrandReason = (m) => {
        const p = m.plans.find((x) => x.data_period === 'non_expiring')!;
        return `提供 ${p.price} 元 / ${p.data_gb}GB 起一次性不限时流量包（单价 ${p.per_gb.toFixed(4)} 元/GB），同时保留月付档供前期测试。`;
      };
      break;
    }

    case 'iepl': {
      filterLabel = '公开标明 IEPL / IPLC / BGP 专线架构';
      realDemand =
        '关注跨境晚高峰连续性与低抖动体验的用户，希望避开未披露传输路径的直连节点，优先筛选公开采用 IEPL 或 IPLC 专线架构的服务商。';
      inclusionRule = 'line_category 为 dedicated（IEPL/IPLC）或 dedicated_bgp（专线+BGP多线）。';
      exclusionRule = '淘汰线路未公开（unknown）或仅普通直连/中转品牌。';
      matches = allMetrics
        .filter(
          (m) =>
            m.brand.line_category === 'dedicated' ||
            m.brand.line_category === 'dedicated_bgp',
        )
        .sort(sortDefault);
      getBrandReason = (m) =>
        `公开标明 ${m.brand.line_type_raw} 专线，支持 ${m.brand.protocols_raw} 协议，参数指数 ${m.spec_score.total}/100（${m.risk.tier_label}）。`;
      break;
    }

    case 'high-traffic': {
      filterLabel = '含 ≥ 300GB/月 大流量月付档位';
      realDemand =
        '多设备协同办公、高频视频会议、云端数据集同步或重度流媒体用户，常规 60~150GB 月付很快见底，需要 300GB 以上且每 GB 单价受控的高配套餐。';
      inclusionRule = '包含 data_period = per_month 且 data_gb ≥ 300 的月付档位。';
      exclusionRule = '淘汰最高月付配额低于 300GB 或未公开套餐的品牌。';
      matches = allMetrics
        .filter((m) =>
          m.plans.some((p) => p.data_period === 'per_month' && p.data_gb >= 300),
        )
        .sort(
          (a, b) =>
            (a.large_data_best_per_gb ?? 999) - (b.large_data_best_per_gb ?? 999) ||
            sortDefault(a, b),
        );
      getBrandReason = (m) => {
        const bigPlans = m.plans.filter(
          (p) => p.data_period === 'per_month' && p.data_gb >= 300,
        );
        const top = bigPlans[bigPlans.length - 1];
        return `提供最高 ${top.data_gb}GB/月档位（${top.price} 元/月，单价 ${top.per_gb.toFixed(4)} 元/GB），另含不限时备用流量包。`;
      };
      break;
    }

    case 'trojan': {
      filterLabel = '公开支持 Trojan 协议';
      realDemand =
        '部分 Surge、Quantumult X 或习惯传统 Trojan 规则配置的用户，希望服务商原生提供 Trojan 节点而无需额外折腾核心转换。';
      inclusionRule = 'protocols 数组中包含 Trojan 的服务商。';
      exclusionRule = '淘汰仅单一 VLESS 或协议未公开的品牌。';
      matches = allMetrics
        .filter((m) => m.brand.protocols.includes('Trojan'))
        .sort(sortDefault);
      getBrandReason = (m) =>
        `明确支持 ${m.brand.protocols_raw} 协议与 ${m.brand.line_type_raw} 专线，入门月付 ${m.primary_monthly_plan?.price ?? '未公开'} 元。`;
      break;
    }

    case 'veteran': {
      filterLabel = `成立满 2 年及以上（${site.default_year - 2} 年及更早上线）`;
      realDemand =
        '对稳定性与持续履约记录敏感的用户，优先剔除上线不满 1 年或成立年份未公开的品牌，从具备 2 年以上公开记录的梯队中筛选。';
      inclusionRule = `operating_years ≥ 2（launched_year ≤ ${site.default_year - 2}）。`;
      exclusionRule = '淘汰成立不满 1 年（2027 年新上线）或年份未公开的品牌。';
      matches = allMetrics
        .filter((m) => m.operating_years !== null && m.operating_years >= 2)
        .sort(
          (a, b) =>
            (b.operating_years ?? 0) - (a.operating_years ?? 0) ||
            sortDefault(a, b),
        );
      getBrandReason = (m) =>
        `于 ${m.brand.launched_year} 年上线（运营约 ${m.operating_years} 年），${m.brand.line_type_raw} 线路，参数指数 ${m.spec_score.total}/100。`;
      break;
    }

    case 'backup': {
      filterLabel = '月付起步 ≤ 15 元 或 含一次性不限时流量包';
      realDemand =
        '主用线路遇到本地运营商临时波动或节点维护时，准备一条 15 元以内小包或不过期流量包作为“主力+备用”容灾方案最为省心。';
      inclusionRule = '满足“主推月付 ≤ 15 元”或“提供 non_expiring 不限时流量包”任意一项。';
      exclusionRule = '淘汰起步门槛高于 15 元且无不限时流量包的品牌。';
      matches = allMetrics
        .filter(
          (m) =>
            (m.primary_monthly_plan !== null && m.primary_monthly_plan.price <= 15) ||
            m.has_non_expiring_plan,
        )
        .sort(
          (a, b) =>
            (a.min_payable_price ?? 999) - (b.min_payable_price ?? 999) ||
            sortDefault(a, b),
        );
      getBrandReason = (m) =>
        m.has_non_expiring_plan
          ? `提供不限时流量包，同时支持 ${m.primary_monthly_plan?.price ?? '—'} 元月付低成本试用。`
          : `月付起步仅 ${m.primary_monthly_plan?.price} 元，适合极低成本试错或临时备用。`;
      break;
    }

    default:
      throw new Error(`Unhandled topic slug: ${topic.slug}`);
  }

  const subScenarios = [
    {
      label: '低门槛试错（月付 ≤ 20 元）',
      recommended: matches
        .filter((m) => m.primary_monthly_plan && m.primary_monthly_plan.price <= 20)
        .slice(0, 3),
      note: '首月支出可控，适合验证本地网络可用性',
    },
    {
      label: '第一梯队（low 风险优先）',
      recommended: matches.filter((m) => m.risk.tier === 'low').slice(0, 3),
      note: '满足成立 ≥ 2 年与专线已公开条件',
    },
    {
      label: '支持不限时 / 多协议扩展',
      recommended: matches
        .filter((m) => m.has_non_expiring_plan || m.brand.protocols.length > 1)
        .slice(0, 3),
      note: '适合多终端兼容或跨月低频备用',
    },
  ];

  const faqs = [
    {
      q: `${site.default_year} 年“${topic.title.replace(/^2027\s*/, '')}”专题是如何筛选的？`,
      a: `本专题严格由程序在构建期按条件（${filterLabel}）自动从 ${allMetrics.length} 家样本中过滤生成，共命中 ${matches.length} 家，剔除 ${allMetrics.length - matches.length} 家不符合或信息未公开的品牌。`,
    },
    {
      q: `专题内排序靠前代表测速最快吗？`,
      a: `不代表。本站不采集也不编造主观节点测速，排名依据主推顺位、参数指数（满分 100）及对应价格/单价指标计算，建议购前优先选用月付档亲自测试晚高峰表现。`,
    },
    {
      q: '命中清单里的优惠码如何使用？',
      a: '点击任意品牌“前往官网”按钮进入原始推广地址（已保留 # Hash 参数），结账时按原样大小写填入对应优惠码；若标示暂无公开优惠码则按页面标价结算。',
    },
  ];

  return {
    topic,
    filterLabel,
    realDemand,
    inclusionRule,
    exclusionRule,
    matches,
    excludedCount: allMetrics.length - matches.length,
    subScenarios,
    faqs,
    getBrandReason,
  };
}
