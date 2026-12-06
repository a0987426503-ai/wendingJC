import { site } from './catalog.ts';
import type {
  ClientGuideItem,
  ContentArticleItem,
  IssueItem,
  TutorialItem,
} from '../types/seo.ts';

export interface GuideDetailModel {
  slug: string;
  title: string;
  description: string;
  category: string;
  isHowTo: boolean;
  updatedAt: string;
  targetKeywords: string[];
  shortConclusion: string;
  steps: { title: string; detail: string }[];
  troubleshootingLayers: {
    layer: string;
    checkItem: string;
    action: string;
  }[];
  pitfalls: string[];
  faqs: { q: string; a: string }[];
  references: { label: string; href: string }[];
  relatedTopicSlugs: string[];
}

const DEFAULT_TROUBLESHOOTING_LAYERS = [
  {
    layer: '1. 账号层',
    checkItem: '确认账号处于有效期内、剩余流量未耗尽且未超出设备并发上限',
    action: '登录控制台核验到期时间与流量统计口径（区分按月重置与固定总量）。',
  },
  {
    layer: '2. 订阅层',
    checkItem: '订阅链接协议格式与当前客户端内核版本是否匹配',
    action: '关闭系统全局代理后重新拉取订阅，确认未误用仅支持旧协议的客户端内核。',
  },
  {
    layer: '3. 节点层',
    checkItem: '单个地区出口节点临时维护或触发目标站点风控策略',
    action: '手动切换同地区其他专线节点，避免高频刷新或使用高风险共享出口。',
  },
  {
    layer: '4. 本机层',
    checkItem: '本地系统时间误差、TUN 网卡权限不足或浏览器扩展冲突',
    action: '开启系统自动校时（误差控制在 30 秒内），停用冲突的浏览器代理插件。',
  },
  {
    layer: '5. 本地网络层',
    checkItem: '企业/校园网关拦截、本地路由表异常或 DNS 污染',
    action: '切换移动蜂窝热点对比复现，排查是否由本地 Wi-Fi 出口策略阻断。',
  },
  {
    layer: '6. 服务商层',
    checkItem: '跨境入口路由波动、节点维护公告或上游线路调整',
    action: '查阅服务商最新公告与工单说明；主力工作流建议配合低门槛备用线路容灾。',
  },
];

export function buildPostGuideModel(post: ContentArticleItem): GuideDetailModel {
  const commonRefs = [
    { label: '全站参数索引总库', href: '/providers/' },
    { label: '6 维度客观排行榜', href: '/ranking/' },
    { label: '评分与风险方法论', href: '/methodology/' },
    { label: '选型场景专题合集', href: '/recommend/' },
  ];

  switch (post.slug) {
    case 'clash-airport-guide-2027':
      return {
        slug: post.slug,
        title: post.title,
        description: post.summary,
        category: post.category,
        isHowTo: true,
        updatedAt: post.updated_at,
        targetKeywords: post.target_keywords,
        shortConclusion: `简短结论：在 ${site.default_year} 年的 Clash 机场推荐与稳定机场推荐实践中，选择基于 Mihomo（Clash.Meta）内核的 Clash Verge Rev 或 Stash 是兼容 VLESS 与 Trojan 现代传输协议的前提。选型时应优先关注是否公开 IEPL/IPLC 专线架构、成立年限以及是否具备按月重置或灵活试错周期，具体服务商参数与排名可直接通过下方专题或总表对比核对。`,
        steps: [
          {
            title: '步骤 1：确认 Mihomo（Clash Meta）内核与协议支持',
            detail:
              '当前主流机场推荐服务大量采用 VLESS 与 Trojan 协议。传统旧版 Clash 原生内核已停止维护且无法识别 VLESS 节点，使用前务必确认客户端基于 Mihomo 内核。',
          },
          {
            title: '步骤 2：核验订阅托管格式与规则分流能力',
            detail:
              '在导入订阅前，检查服务商面板是否直接提供 Clash YAML 配置或通用订阅转换入口，并确认内置规则能正确将国内域名与局域网段放行直连。',
          },
          {
            title: '步骤 3：区分 Rule 规则模式与 TUN 虚拟网卡模式',
            detail:
              '日常网页浏览建议优先使用系统代理配合 Rule 规则分流；需要终端 CLI、桌面开发工具或游戏联机同步代理时，再以管理员权限开启 TUN 模式并检查 DNS 防泄漏设置。',
          },
        ],
        troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
        pitfalls: [
          '继续使用过期未更新的旧版 Clash 客户端，导致导入订阅后 VLESS 节点全部隐身或报解析错误。',
          '未在开启新订阅前关闭原有全局代理开关，致使订阅配置文件拉取超时。',
          '忽略服务商在公开清单中未披露的在线设备数限制，多设备并发导入后被风控停用。',
        ],
        faqs: [
          {
            q: `Clash 机场推荐 ${site.default_year} 年最核心的筛选指标是什么？`,
            a: '优先看三项硬指标：是否公开标明 IEPL/IPLC 或 BGP 专线、是否具备两年以上连续运营记录以降低跑路风险、以及是否支持短周期月付先行验证晚高峰表现。',
          },
          {
            q: 'Clash Verge Rev 与 Clash Meta 内核是什么关系？',
            a: 'Clash Verge Rev 是跨平台图形界面客户端，底层默认驱动 Mihomo（原 Clash.Meta）开源内核，负责实际解析 VLESS、Trojan、Hysteria2 等协议与分流规则。',
          },
        ],
        references: [
          ...commonRefs,
          { label: 'Clash Verge Rev 客户端配置指南', href: '/clients/clash-verge/' },
        ],
        relatedTopicSlugs: ['iepl', 'veteran', 'trojan'],
      };

    case 'shadowrocket-airport-guide-2027':
      return {
        slug: post.slug,
        title: post.title,
        description: post.summary,
        category: post.category,
        isHowTo: true,
        updatedAt: post.updated_at,
        targetKeywords: post.target_keywords,
        shortConclusion: `简短结论：针对 iOS 与 Apple Silicon Mac 用户的 Shadowrocket 机场推荐（小火箭机场推荐），核心在于客户端对 VLESS/Trojan 的原生兼容性与移动端流量计费周期匹配。若日常移动使用频率较低，可优先比较提供不限时按量计费或低门槛月付试错的专线方案，并在客户端开启精准分流规则以防后台偷跑流量。`,
        steps: [
          {
            title: '步骤 1：检查 Shadowrocket 版本与协议兼容性',
            detail:
              '确保通过正规外区 App Store 更新至最新版本，以完整支持 VLESS Reality、XTLS 及 Trojan 等主流传输协议，避免旧版本无法握手。',
          },
          {
            title: '步骤 2：导入小火箭订阅并启用规则分流',
            detail:
              '复制服务商提供的通用或 Shadowrocket 订阅链接，在客户端首页添加 Subscribe 订阅；同时将全局路由切换为“配置（Config）”模式，确保国内 App 不消耗跨境流量。',
          },
          {
            title: '步骤 3：根据使用频次选择月付或按量计费周期',
            detail:
              '高频手机用户可先购入短周期月付验证移动蜂窝网络与 Wi-Fi 下的晚高峰稳定性；偶发查阅需求用户则适合关注不过期流量包专题以减少月底清零浪费。',
          },
        ],
        troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
        pitfalls: [
          '长期将 Shadowrocket 路由设为“代理（Proxy）”全局模式，导致国内视频和系统更新把流量迅速耗尽。',
          '在蜂窝网络下开启了“打开时自动更新订阅”与 iCloud 自动备份，产生预期外的大额消耗。',
          '误下载第三方来历不明的共享账号或修改版 IPA，引发订阅地址泄露。',
        ],
        faqs: [
          {
            q: '手机梯子推荐用 Shadowrocket 还是 Stash / Quantumult X？',
            a: '对大多数 iOS 用户而言，Shadowrocket 轻量直观且协议覆盖全面；若已在桌面端维护了一套 Clash 规则集并希望无缝复用，Stash 更为顺手；偏爱深度脚本重写的高阶用户则适合 Quantumult X。',
          },
          {
            q: '小火箭订阅更新失败或全部节点显示超时怎么办？',
            a: '先校验手机系统时间是否为自动同步，再依次排查订阅链接是否需要关闭全局代理后更新、以及本地 Wi-Fi 是否存在 DNS 劫持。',
          },
        ],
        references: [
          ...commonRefs,
          { label: 'Shadowrocket 客户端详情', href: '/clients/shadowrocket/' },
        ],
        relatedTopicSlugs: ['budget', 'non-expiring', 'backup'],
      };

    case 'v2rayn-airport-guide-2027':
      return {
        slug: post.slug,
        title: post.title,
        description: post.summary,
        category: post.category,
        isHowTo: true,
        updatedAt: post.updated_at,
        targetKeywords: post.target_keywords,
        shortConclusion: `简短结论：Windows 桌面端用户在挑选 v2rayN 机场推荐与电脑梯子推荐方案时，应重点评估客户端多内核调度能力（Xray-core / sing-box）与大流量场景下的单价稳定性。v2rayN 原生适配 VLESS 与 Trojan 协议，适合需要轻量驻留内存、同时兼顾浏览器代理与终端 TUN 代理的桌面办公人群。`,
        steps: [
          {
            title: '步骤 1：下载完整内核发行版并核对核心组件',
            detail:
              '获取包含 Xray-core 与 sing-box 核心的 v2rayN 发行包，解压至无中文与特殊权限限制的目录，避免核心进程被杀毒软件误拦截。',
          },
          {
            title: '步骤 2：配置订阅分组与安全分流路由',
            detail:
              '在“订阅分组设置”中填入服务商订阅链接并更新节点，随后将路由规则切换为绕过大陆地址与局域网模式，避免内网访问与国内传输绕行。',
          },
          {
            title: '步骤 3：按场景切换系统代理或启用 TUN 模式',
            detail:
              '仅需网页与常用桌面软件代理时开启“自动配置系统代理”；当涉及命令行终端、Git 拉取或不支持系统代理的应用程序时，以管理员身份启动 v2rayN 并启用 Tun 模式。',
          },
        ],
        troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
        pitfalls: [
          '浏览器内同时启用了第三方代理扩展（如 SwitchyOmega）与系统代理规则相互覆盖，造成网页全部无法打开。',
          '异常关机或强杀进程后未清除 Windows Internet 选项中的代理端口残留，导致关闭客户端后依然断网。',
        ],
        faqs: [
          {
            q: '2027 电脑梯子推荐场景中 v2rayN 相比 Clash Verge Rev 有何优势？',
            a: 'v2rayN 内存占用极低，支持在 Xray-core 与 sing-box 内核间灵活切换，对 VLESS 原生特性响应迅速；若需要复杂的图形化策略组调度则可选用 Clash Verge Rev。',
          },
          {
            q: '桌面端并发需求大，如何降低长期使用成本？',
            a: '建议先通过短周期月付核实本地宽带在晚高峰的丢包率与延迟，确认满足办公需求后再通过大流量专题或年付专题比较单位流量成本。',
          },
        ],
        references: [
          ...commonRefs,
          { label: 'v2rayN 客户端详情', href: '/clients/v2rayn/' },
        ],
        relatedTopicSlugs: ['high-traffic', 'iepl', 'veteran'],
      };

    case 'iplc-iepl-transit-difference':
      return {
        slug: post.slug,
        title: post.title,
        description: post.summary,
        category: post.category,
        isHowTo: false,
        updatedAt: post.updated_at,
        targetKeywords: post.target_keywords,
        shortConclusion: `简短结论：在 ${site.default_year} 年专线机场推荐与高速机场推荐评估中，线路架构直接决定晚高峰抗拥塞能力与低延迟上限。IPLC 与 IEPL 均属于跨境内网专线传输，比普通公网直连或单线中转具备更稳定的跨境路径；而 BGP 多线与专线组合则在境内多运营商接入均衡性上具有优势，同时线路信息是否公开本身也是风控评级的核心依据。`,
        steps: [
          {
            title: '架构对比 1：直连线路与公网中转线路',
            detail:
              '直连线路完全走三大运营商公网国际出口，晚高峰极易出现高丢包与剧烈延迟抖动；公网中转通过境内机房转发减少直连阻断，但跨境段仍可能受国际公网拥塞波动影响。',
          },
          {
            title: '架构对比 2：IPLC 与 IEPL 跨境内网专线',
            detail:
              'IPLC（国际私有租用线路）与 IEPL（国际以太网专线）在跨境段使用运营商级内网通道传输，绕开公网常规拥塞节点，是当前低延迟机场推荐与晚高峰稳定机场重点采用的架构。',
          },
          {
            title: '架构对比 3：BGP 多线入口 + 专线出口组合',
            detail:
              '部分服务商会在境内接入电信/联通/移动多线 BGP 入口并汇入跨境专线出口，兼顾跨网接入兼容性与跨境链路稳定性；而线路类型未公开的服务商则应在选购前谨慎核查。',
          },
        ],
        troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
        pitfalls: [
          '仅凭宣传文案中的“专线”二字下结论，忽略成立年限、公开来源透明度与本地宽带实际匹配度。',
          '忽视本地运营商到境内入口机房的第一跳路由质量，导致专线优势无法发挥。',
        ],
        faqs: [
          {
            q: 'IEPL 机场推荐与 IPLC 机场在实际使用中体感差别大吗？',
            a: '在跨境段二者均为物理或以太网层级的内网专线，日常网页、代码同步与音视频场景差距很小；真正拉开体验差距的是境内入口带宽冗余、超售控制与本地运营商兼容度。',
          },
          {
            q: '为什么信息未公开的线路在风险模型里会被重扣分？',
            a: '在 2027 靠谱机场推荐体系中，拒绝披露线路规格与上线年份意味着用户无法核验成本结构与运维历史，存在较高不确定性，应避免大额预付。',
          },
        ],
        references: [
          ...commonRefs,
          { label: 'IEPL/IPLC 专线专题', href: '/recommend/iepl/' },
        ],
        relatedTopicSlugs: ['iepl', 'veteran', 'budget'],
      };

    case 'chatgpt-ai-airport-guide':
      return {
        slug: post.slug,
        title: post.title,
        description: post.summary,
        category: post.category,
        isHowTo: false,
        updatedAt: post.updated_at,
        targetKeywords: post.target_keywords,
        shortConclusion: `简短结论：选择 ChatGPT 机场推荐与 AI 工作流适用服务时，决定可用性的首要因素是出口 IP 洁净度、ASN 归属与地区一致性，而非单纯追求跑分带宽。由于 AI 平台风控策略持续动态收紧，任何机构都不应提前做出“永久解锁”承诺，建议结合专线专题挑选低风险老牌方案并先通过短周期自测验证。`,
        steps: [
          {
            title: '步骤 1：理解 AI 工具封控与人机验证触发机制',
            detail:
              'ChatGPT、Claude、Gemini 等平台会对高并发共享数据中心 IP 段实施降级、频繁弹出 Cloudflare 人机校验或直接拒绝服务，因此出口 IP 质量比单纯峰值速度更关键。',
          },
          {
            title: '步骤 2：在客户端为 AI 域名锁定固定地区策略组',
            detail:
              '避免对 AI 服务使用“自动测速故障转移（url-test）”策略组。短时间内出口 IP 在不同国家或地区间来回切换极易触发账号异常风控，应绑定单一稳定支持地区的节点分组。',
          },
          {
            title: '步骤 3：采用短周期月付验证并准备容灾备用节点',
            detail:
              '在未获取本地实测结果前，先以最短周期月付验证日常编码、长文本交互与 API 请求连通性；生产力重度用户可配置一条轻量备用线路防止主节点临时调整影响工作。',
          },
        ],
        troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
        pitfalls: [
          '将全部海外网站共用的自动测速切换组用于 AI 登录，导致高频跳区引发账号锁定或降智。',
          '轻信无时间期限担保的“永久解锁 AI”口头宣传，一次性购入长周期后因出口 IP 变更陷入被动。',
        ],
        faqs: [
          {
            q: '2027 年访问 ChatGPT 与 Claude 对机场线路有哪些基础要求？',
            a: '建议优先考虑采用 IEPL/IPLC 或 BGP 专线的老牌服务商，晚高峰连接丢包率较低、WebSocket 流式输出不易中断，并通过客户端策略组固定地区出口。',
          },
          {
            q: '为什么评测档案里将所有品牌的 AI 解锁状态标为“未检测”？',
            a: 'AI 平台风控策略与出口 IP 池每天都在动态变化，在缺少实时自动化监测探针的条件下，不编造测试截图与虚假承诺是对用户负责的诚实口径。',
          },
        ],
        references: [
          ...commonRefs,
          { label: '老牌稳定推荐专题', href: '/recommend/veteran/' },
          { label: '备用搭配方案专题', href: '/recommend/backup/' },
        ],
        relatedTopicSlugs: ['veteran', 'iepl', 'backup'],
      };

    default:
      // streaming-netflix-disney-guide
      return {
        slug: post.slug,
        title: post.title,
        description: post.summary,
        category: post.category,
        isHowTo: false,
        updatedAt: post.updated_at,
        targetKeywords: post.target_keywords,
        shortConclusion: `简短结论：在流媒体解锁机场推荐与 TikTok 机场推荐场景中，除了核验出口是否适配目标平台地区版权库外，还必须提前评估视频码率带来的流量消耗并做好客户端直连分流。因流媒体解锁能力随 IP 池动态波动，本站严格将解锁状态标为“未检测”，建议优先核查大流量档位与专线稳定性后按月付实测。`,
        steps: [
          {
            title: '步骤 1：按画质码率合理规划月流量区间',
            detail:
              '通用估算下 1080p 高清视频每小时消耗约 3GB 流量，4K 超清视频每小时可达约 7GB。高频观影用户应根据每日观看时长选择适配的月付容量阶梯，避免小包配额提前耗尽。',
          },
          {
            title: '步骤 2：配置客户端分流确保国内音视频走直连',
            detail:
              '在 Clash Verge Rev、Shadowrocket 或 Stash 中启用完整国内媒体与 CDN 域名直连规则，防止本地追剧与系统缓冲误走跨境节点。',
          },
          {
            title: '步骤 3：短周期实测目标平台地区库与晚高峰缓冲表现',
            detail:
              '下单最短周期后，在常用播放器与移动端设备上连续覆盖晚高峰实测一周，确认 Netflix、Disney+ 或 TikTok 所需地区内容可正常加载后再考虑长期使用。',
          },
        ],
        troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
        pitfalls: [
          '未结合 4K 码率消耗估算配额，刚开启自动最高画质几天即用光整月流量。',
          '混淆“仅自制剧可用”与“全版权库解锁”，未先在本地实测即购买年付套餐。',
        ],
        faqs: [
          {
            q: 'TikTok 与流媒体场景为何看重低延迟机场推荐与大流量配额？',
            a: '短视频连续滑动加载与 4K 预缓存对节点带宽并发和首包响应敏感，专线架构配合充足的月流量配额能明显减少卡顿与中途断流。',
          },
          {
            q: '怎样区分服务商的“全平台解锁”宣传是否真实可靠？',
            a: '任何静态评测都无法替你保证未来某天的解锁状态，最稳妥的方法是通过低成本月付试错，在自己本地设备上亲自验证目标平台片库。',
          },
        ],
        references: [
          ...commonRefs,
          { label: '大流量套餐推荐专题', href: '/recommend/high-traffic/' },
        ],
        relatedTopicSlugs: ['high-traffic', 'iepl', 'veteran'],
      };
  }
}

export function buildTutorialGuideModel(tut: TutorialItem): GuideDetailModel {
  const clientName = tut.client_slug ?? '通用代理客户端';
  return {
    slug: tut.slug,
    title: tut.title,
    description: tut.summary,
    category: '入门教程',
    isHowTo: true,
    updatedAt: tut.updated_at,
    targetKeywords: tut.target_keywords,
    shortConclusion: `简短结论：${tut.summary} 本教程从 ${site.default_year} 年实用配置角度出发，帮助用户在选定服务商后安全完成客户端导入、规则分流核验与计费周期避坑；具体品牌参数对比请参考底部的选型转化推荐与排行榜。`,
    steps: tut.outline.map((item, idx) => ({
      title: `步骤 ${idx + 1}：${item}`,
      detail: `结合 ${clientName} 的基础运行要求逐项核对，确保协议版本、本地分流策略与系统时钟全部就绪后，再进入日常稳定性观察。`,
    })),
    troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
    pitfalls: [
      '忽略本机系统时间校对，导致 TLS / VLESS / Trojan 握手校验失败。',
      '购买年付套餐时未看清“按月重置”与“整年固定总量”的差异，造成年度配额误判。',
      '在未完成单周期本地晚高峰测试前直接预付多年费用。',
    ],
    faqs: [
      {
        q: `${tut.title} 涉及哪些主流协议与系统环境？`,
        a: '教程覆盖 VLESS 与 Trojan 等现代加密传输协议，适用于 Windows、macOS、iOS、Android 及 Linux 主流桌面与移动设备。',
      },
      {
        q: '新手第一次购买机场服务最稳妥的节奏是什么？',
        a: '优先通过排行榜与专题筛出低风险第一梯队方案，先选入门月付周期在本地常用宽带下试用一周，确认符合预期后再决定续费或长期方案。',
      },
    ],
    references: [
      { label: '全站品牌参数总库', href: '/providers/' },
      { label: '客户端适配总览', href: '/clients/' },
      { label: '常见故障排查中心', href: '/issues/' },
      { label: '6 维度客观排行榜', href: '/ranking/' },
    ],
    relatedTopicSlugs: ['budget', 'annual', 'veteran'],
  };
}

export function buildClientGuideModel(client: ClientGuideItem): GuideDetailModel {
  return {
    slug: client.slug,
    title: `${client.name} 机场订阅配置与选型指南（${site.default_year}）`,
    description: client.summary,
    category: '客户端指南',
    isHowTo: true,
    updatedAt: client.updated_at,
    targetKeywords: client.target_keywords,
    shortConclusion: `简短结论：${client.name} 原生覆盖 ${client.platforms.join(' / ')} 平台并支持 ${client.supported_protocols.join('、')} 协议。在挑选兼容服务商时，应先核对其公开协议字段（VLESS / Trojan）与订阅格式支持情况，具体品牌参数及直达入口可通过下方转化推荐模块与全部品牌索引库进一步筛选。`,
    steps: client.setup_steps_outline.map((step, idx) => ({
      title: `步骤 ${idx + 1}：${step}`,
      detail: `在 ${client.platforms[0] ?? '目标设备'} 环境下完成上述配置后，建议先关闭多余代理插件并执行一轮节点延迟连通性检测，确保国内分流规则正常生效。`,
    })),
    troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
    pitfalls: [
      `未核对服务商控制台是否提供适配 ${client.name} 的直接订阅格式或通用转换链接。`,
      '同一台设备同时运行多个代理软件并开启系统代理，引发本地监听端口冲突。',
    ],
    faqs: [
      {
        q: `如何判断一家机场是否适合搭配 ${client.name} 使用？`,
        a: `首先核对服务商公开的协议字段是否落在 ${client.name} 支持范围（如 ${client.supported_protocols.slice(0, 3).join('/')}），其次在购买前向官网确认后台是否输出对应客户端的托管配置或通用订阅链接。`,
      },
      {
        q: `使用 ${client.name} 时推荐搭配什么计费周期的套餐？`,
        a: '初次配对建议使用短周期月付完成导入与分流规则验证；对于仅需跨月低频使用的辅助设备，也可对比专题中的一次性不限时按量计费方案。',
      },
    ],
    references: [
      { label: '全部客户端列表', href: '/clients/' },
      { label: '全站品牌参数总库', href: '/providers/' },
      { label: '常见故障排查中心', href: '/issues/' },
      { label: '6 维度客观排行榜', href: '/ranking/' },
    ],
    relatedTopicSlugs: ['iepl', 'trojan', 'budget'],
  };
}

export function buildIssueGuideModel(issue: IssueItem): GuideDetailModel {
  return {
    slug: issue.slug,
    title: `${issue.title}（${site.default_year} 排查手册）`,
    description: issue.summary,
    category: issue.category,
    isHowTo: false,
    updatedAt: issue.updated_at,
    targetKeywords: [issue.category, '机场排障', '订阅异常', '科学上网软件推荐'],
    shortConclusion: `简短结论：遇到“${issue.title}”时切忌盲目卸载重装或立刻更换服务商，应严格遵循“账号 → 订阅 → 节点 → 本机 → 本地网络 → 服务商”六层隔离顺序定位根因；对于稳定性要求较高的日常工作流，也建议搭配低门槛或按量备用方案提升容灾能力。`,
    steps: [
      {
        title: '第一步：核验账号状态与流量配额口径',
        detail: '登录服务商控制面板确认订阅尚在有效期内、剩余流量充足且未触及同时在线设备限制，排除服务端主动鉴权拒绝。',
      },
      {
        title: '第二步：隔离本机配置、系统时间与代理冲突',
        detail: '关闭全局代理后再刷新订阅链接，同步本机系统时间并停用浏览器多余的代理插件或冲突 TUN 网卡。',
      },
      {
        title: '第三步：通过移动热点与备用链路交叉验证',
        detail: '切换手机 4G/5G 热点复现问题，迅速判断故障是源于公司/校园本地网络策略拦截，还是服务商入口线路临时维护。',
      },
    ],
    troubleshootingLayers: DEFAULT_TROUBLESHOOTING_LAYERS,
    pitfalls: [
      '在当前代理已经失效且开启全局系统代理的情况下点击“更新订阅”，导致订阅请求本身也超时失败。',
      '同时开启多个客户端或浏览器代理扩展抢占 7890/10808 等本地端口，造成连接彻底中断。',
    ],
    faqs: [
      {
        q: '为什么同一订阅在家庭宽带下正常，换到公司或校园网却全部超时？',
        a: '常见原因为内网防火墙拦截特定端口、限制非标 TLS 握手或存在内部 DNS 劫持，可通过切换不同协议端口或对比蜂窝热点快速确认。',
      },
      {
        q: '排查六层后仍未恢复，向服务商提工单应附带哪些信息？',
        a: '建议准备客户端名称与版本号、核心日志报错截图、本地系统时钟校准截图以及当前所在网络运营商，有助于技术支持迅速定位节点或入口问题。',
      },
    ],
    references: [
      { label: '全部排障手册', href: '/issues/' },
      { label: '客户端配置指南', href: '/clients/' },
      { label: '备用机场搭配专题', href: '/recommend/backup/' },
    ],
    relatedTopicSlugs: ['backup', 'budget', 'veteran'],
  };
}
