import type { APIRoute } from 'astro';
import {
  allMetrics,
  clients,
  comparisonPairs,
  issues,
  posts,
  topics,
  tutorials,
} from '../lib/catalog.ts';
import { formatYuan } from '../lib/variants.ts';

export const GET: APIRoute = () => {
  const indexItems = [
    ...allMetrics.map((m) => ({
      type: '品牌评测',
      title: `${m.brand.name}评测（${m.brand.line_type_raw} · ${formatYuan(m.primary_monthly_plan?.price ?? null)}起）`,
      url: `/reviews/${m.brand.slug}/`,
      keywords: [
        m.brand.name,
        m.brand.id,
        m.brand.line_type_raw,
        m.brand.protocols_raw,
        m.brand.promo_code ?? '',
        m.brand.plans_summary,
      ].join(' '),
      meta: `参数指数 ${m.spec_score.total}/100 · ${m.risk.tier_label}`,
    })),
    ...comparisonPairs.map((pair) => ({
      type: '一对一对比',
      title: `${pair.brand_a_name} vs ${pair.brand_b_name}`,
      url: `/compare/${pair.slug}/`,
      keywords: `${pair.brand_a_name} ${pair.brand_b_name} ${pair.slug} ${pair.match_reasons.join(' ')}`,
      meta: `匹配度 ${pair.similarity_score}`,
    })),
    ...topics.map((topic) => ({
      type: '场景专题',
      title: topic.title,
      url: `/recommend/${topic.slug}/`,
      keywords: `${topic.title} ${topic.target_keywords.join(' ')} ${topic.summary}`,
      meta: topic.target_keywords.slice(0, 2).join(' · '),
    })),
    ...posts.map((post) => ({
      type: '深度指南',
      title: post.title,
      url: `/guides/${post.slug}/`,
      keywords: `${post.title} ${post.target_keywords.join(' ')} ${post.summary}`,
      meta: post.category,
    })),
    ...tutorials.map((tut) => ({
      type: '入门教程',
      title: tut.title,
      url: `/guides/${tut.slug}/`,
      keywords: `${tut.title} ${tut.target_keywords.join(' ')} ${tut.summary}`,
      meta: tut.difficulty === 'beginner' ? '新手教程' : '进阶教程',
    })),
    ...clients.map((client) => ({
      type: '客户端',
      title: client.name,
      url: `/clients/${client.slug}/`,
      keywords: `${client.name} ${client.aliases.join(' ')} ${client.platforms.join(' ')} ${client.supported_protocols.join(' ')} ${client.target_keywords.join(' ')}`,
      meta: client.platforms.join(' / '),
    })),
    ...issues.map((issue) => ({
      type: '故障排查',
      title: issue.title,
      url: `/issues/${issue.slug}/`,
      keywords: `${issue.title} ${issue.category} ${issue.summary}`,
      meta: issue.category,
    })),
  ];

  return new Response(JSON.stringify(indexItems), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
