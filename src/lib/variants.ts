import { site } from './catalog.ts';
import type { LayoutVariant } from '../types/seo.ts';

export interface VariantPhrasing {
  gridCardsClass: string;
  sectionSurfaceClass: string;
  tableHeaderClass: string;
  heroBadgePrefix: string;
  reviewIntroPrefix: string;
  compareIntroPrefix: string;
}

const VARIANT_MAP: Record<LayoutVariant, VariantPhrasing> = {
  classic: {
    gridCardsClass: 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3',
    sectionSurfaceClass:
      'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6',
    tableHeaderClass:
      'bg-[var(--bg-subtle)] text-left text-xs font-semibold text-[var(--text-secondary)]',
    heroBadgePrefix: '年度实证测评',
    reviewIntroPrefix: '基于公开套餐与线路规格深度解析',
    compareIntroPrefix: '基于统一计算模型并排横向对比',
  },
  compact: {
    gridCardsClass: 'grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3',
    sectionSurfaceClass:
      'rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5',
    tableHeaderClass:
      'bg-[var(--bg-page)] text-left text-xs font-semibold text-[var(--text-primary)]',
    heroBadgePrefix: '高性价比对比',
    reviewIntroPrefix: '按公开资费与架构指标梳理',
    compareIntroPrefix: '依据统一折算口径生成差异对照',
  },
  editorial: {
    gridCardsClass: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
    sectionSurfaceClass:
      'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6',
    tableHeaderClass:
      'bg-[var(--bg-subtle)] text-left text-xs font-medium tracking-wide text-[var(--text-secondary)]',
    heroBadgePrefix: '年度深度评测',
    reviewIntroPrefix: '围绕公开定价、专线类型与风险规则拆解',
    compareIntroPrefix: '围绕定价门槛、单价与专线规格进行横向核对',
  },
};

export function getVariantConfig(): VariantPhrasing {
  return VARIANT_MAP[site.ui_config.layout_variant] ?? VARIANT_MAP.classic;
}

/**
 * Formats CNY amounts cleanly (integer without .00 when exact, otherwise 2 decimals).
 */
export function formatYuan(value: number | null): string {
  if (value === null) return '未公开';
  return Number.isInteger(value) ? `${value} 元` : `${value.toFixed(2)} 元`;
}

/**
 * Formats per-GB unit price to 4 decimal places.
 */
export function formatPerGb(value: number | null): string {
  if (value === null) return '未公开';
  return `${value.toFixed(4)} 元/GB`;
}
