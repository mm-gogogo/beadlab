import type { BaseStyle, DesignBead, Material } from "./types";

/**
 * 随机搭配 / 按预算搭配生成器。
 * 思路：先用色彩和谐规则选「主珠 + 辅珠 + 隔片 + 点睛珠」，
 * 再套节奏模板填满目标周长（满珠串）或组成对称珠簇（绳/链款），
 * 多次采样打分，预算模式下取「不超预算且最接近预算」的一组。
 */

export interface GenResult {
  beads: DesignBead[];
  total: number;
  overBudget: boolean;
}

const EASE_CM = 1.2;

function toBead(m: Material): DesignBead {
  return {
    materialDocId: m.documentId,
    name: m.name,
    price: m.price,
    diameterMm: m.diameterMm,
    shape: m.shape,
    colorA: m.colorA,
    colorB: m.colorB,
    finish: m.finish,
    imageUrl: m.imageUrl || null,
  };
}

/* ---------- 颜色工具 ---------- */

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const m = hex.replace("#", "");
  const r = parseInt(m.slice(0, 2), 16) / 255;
  const g = parseInt(m.slice(2, 4), 16) / 255;
  const b = parseInt(m.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

const isNeutral = (m: Material) => hexToHsl(m.colorB).s < 0.22;

function hueDistance(a: Material, b: Material): number {
  const d = Math.abs(hexToHsl(a.colorB).h - hexToHsl(b.colorB).h);
  return Math.min(d, 360 - d);
}

/** 两颗珠是否色彩和谐：双中性 / 同色系 / 中性+彩色点缀 */
function harmonious(a: Material, b: Material): boolean {
  if (isNeutral(a) || isNeutral(b)) return true;
  return hueDistance(a, b) < 45;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/* ---------- 单次采样 ---------- */

function sampleBeadsRing(
  pool: {
    mains: Material[];
    spacers: Material[];
    focals: Material[];
  },
  wristCm: number
): DesignBead[] | null {
  const { mains, spacers, focals } = pool;
  if (!mains.length) return null;

  const mainA = pick(mains);
  const harmonicMains = mains.filter(
    (m) => m.documentId !== mainA.documentId && harmonious(mainA, m)
  );
  const mainB = harmonicMains.length ? pick(harmonicMains) : null;
  const spacer = spacers.length ? pick(spacers) : null;
  const harmonicFocals = focals.filter((f) => harmonious(mainA, f));
  const focal =
    harmonicFocals.length && Math.random() < 0.75 ? pick(harmonicFocals) : null;

  // 节奏模板：以 mainA 为基底的一节珠
  const styles: Material[][] = [
    [mainA], // 纯色
    mainB ? [mainA, mainA, mainB] : [mainA], // 三一节奏
    spacer ? [mainA, spacer] : [mainA], // 隔片律动
    mainB && spacer ? [mainA, spacer, mainB, spacer] : [mainA], // 双色衬隔片
    mainB ? [mainA, mainB] : [mainA], // 交替
  ];
  const unit = pick(styles);

  const targetCm = wristCm + EASE_CM;
  const beads: DesignBead[] = [];
  let len = 0;

  // 点睛珠放在序列中点（视觉正面），两侧用隔片护住
  const focalGroup: DesignBead[] = focal
    ? spacer
      ? [toBead(spacer), toBead(focal), toBead(spacer)]
      : [toBead(focal)]
    : [];
  const focalLen = focalGroup.reduce((s, b) => s + b.diameterMm / 10, 0);

  let i = 0;
  while (len + focalLen < targetCm - 0.25) {
    const m = unit[i % unit.length];
    const next = m.diameterMm / 10;
    if (len + focalLen + next > targetCm + 0.3) break;
    beads.push(toBead(m));
    len += next;
    i++;
    if (i > 80) break;
  }

  // 不够一圈则用小珠补齐
  const fillers = [...spacers, ...mains.filter((m) => m.diameterMm <= 6)].sort(
    (a, b) => a.diameterMm - b.diameterMm
  );
  let guard = 0;
  while (len + focalLen < targetCm - 0.45 && fillers.length && guard < 20) {
    beads.push(toBead(fillers[0]));
    len += fillers[0].diameterMm / 10;
    guard++;
  }

  const ratio = (len + focalLen) / targetCm;
  if (ratio < 0.93 || ratio > 1.06) return null;

  // 把点睛组插到中点
  if (focalGroup.length) {
    beads.splice(Math.floor(beads.length / 2), 0, ...focalGroup);
  }
  return beads;
}

function sampleCluster(pool: {
  mains: Material[];
  spacers: Material[];
  focals: Material[];
}): DesignBead[] | null {
  const { mains, spacers, focals } = pool;
  if (!mains.length) return null;
  const mainA = pick(mains);
  const harmonicFocals = focals.filter((f) => harmonious(mainA, f));
  const center = harmonicFocals.length && Math.random() < 0.7
    ? pick(harmonicFocals)
    : mainA;
  const spacer = spacers.length ? pick(spacers) : null;
  const side = Math.random() < 0.5 ? 1 : 2; // 每侧主珠数

  const left: DesignBead[] = [];
  for (let i = 0; i < side; i++) {
    left.push(toBead(mainA));
    if (spacer) left.push(toBead(spacer));
  }
  const right = [...left].reverse();
  return [...left, toBead(center), ...right];
}

/* ---------- 入口 ---------- */

export function generateRandom(
  materials: Material[],
  baseStyle: BaseStyle,
  wristCm: number,
  laborCost: number,
  budget?: number
): GenResult | null {
  const usable = materials.filter((m) => m.active && m.stock > 0);
  const pool = {
    mains: usable.filter(
      (m) => m.category?.slug === "main" && m.shape === "round"
    ),
    spacers: usable.filter((m) => m.category?.slug === "spacer"),
    focals: usable.filter(
      (m) =>
        m.category?.slug === "shaped" ||
        m.category?.slug === "charm" ||
        m.category?.slug === "pendant"
    ),
  };

  // 预算模式：按「单位长度价格」过滤掉明显买不起的素材，便于贴近预算
  let budgetPool = pool;
  if (budget) {
    const perCm = Math.max(1, (budget - laborCost) / (wristCm + EASE_CM));
    const mains = pool.mains.filter(
      (m) => m.price / (m.diameterMm / 10) <= perCm * 1.35
    );
    const focals = pool.focals.filter((f) => f.price <= budget * 0.3);
    budgetPool = {
      mains: mains.length ? mains : pool.mains,
      spacers: pool.spacers,
      focals,
    };
  }

  const attempts = budget ? 80 : 24;
  let best: GenResult | null = null;
  let cheapest: GenResult | null = null;

  for (let i = 0; i < attempts; i++) {
    // 一半尝试用预算过滤池，一半用全量池（允许少量贵珠点缀）
    const p = budget && i % 2 === 0 ? budgetPool : pool;
    const beads =
      baseStyle === "beads"
        ? sampleBeadsRing(p, wristCm)
        : sampleCluster(p);
    if (!beads || !beads.length) continue;
    const total = beads.reduce((s, b) => s + b.price, 0) + laborCost;
    const r: GenResult = { beads, total, overBudget: false };

    if (!cheapest || total < cheapest.total) cheapest = r;

    if (budget) {
      if (total <= budget && (!best || total > best.total)) best = r;
    } else {
      // 无预算：随机给一组（保留最后一组合格的即可，增加多样性）
      if (!best || Math.random() < 0.5) best = r;
    }
  }

  if (budget && !best && cheapest) {
    return { ...cheapest, overBudget: true };
  }
  return best || cheapest;
}
