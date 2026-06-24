import type { BaseStyle } from "./types";

/** 与种子数据的 product-type slug 对应；后台新增类型时按 slug 关键词推断 */
export function baseStyleFromSlug(slug: string): BaseStyle {
  if (slug.includes("cord") || slug.includes("rope")) return "cord";
  if (slug.includes("chain")) return "chain";
  return "beads";
}
