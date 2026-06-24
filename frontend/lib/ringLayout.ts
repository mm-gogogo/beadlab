import type { DesignBead, BaseStyle } from "./types";

export interface PlacedBead {
  bead: DesignBead;
  index: number;
  cx: number;
  cy: number;
  rPx: number; // 珠子半径（像素）
  angleDeg: number; // 切向角，用于非圆珠的旋转
}

export interface RingLayout {
  placed: PlacedBead[];
  ringRadiusPx: number;
  /** 珠子占据的总弧长 / 目标周长 */
  fillRatio: number;
  /** 当前串起来的实际周长 (cm)，即所有珠径之和 */
  beadLengthCm: number;
  /** 目标周长 (cm) = 手围 + 松紧余量 */
  targetCircumferenceCm: number;
  /** 适配手围范围 */
  fitMinCm: number;
  fitMaxCm: number;
}

/** 手链内周长 ≈ 手围 + 1.2cm 松量 */
const EASE_CM = 1.2;

/**
 * 把珠子串到圆环上。
 * beads 满珠串：从顶部 (-90°) 顺时针依次排，珠心间弧长 = 相邻珠半径之和。
 * cord/chain：珠子簇居中排在正下方（手链正面），其余部分是绳/链。
 */
export function layoutRing(
  beads: DesignBead[],
  wristCm: number,
  baseStyle: BaseStyle,
  viewSize: number
): RingLayout {
  const targetCm = wristCm + EASE_CM;
  const beadLengthCm = beads.reduce((s, b) => s + b.diameterMm / 10, 0);
  const fillRatio = beadLengthCm / targetCm;

  // 像素比例：环直径占视图的 ~62%
  const ringRadiusPx = (viewSize * 0.62) / 2;
  const pxPerCm = (2 * Math.PI * ringRadiusPx) / targetCm;

  // 每颗珠占的角度（弧长近似 = 珠径）
  const angles = beads.map(
    (b) => ((b.diameterMm / 10) * pxPerCm) / ringRadiusPx
  );
  const totalAngle = angles.reduce((s, a) => s + a, 0);

  // 满珠串从顶部开始；绳/链款让珠簇以底部 (90°) 为中心
  let cursor: number;
  if (baseStyle === "beads") {
    cursor = -Math.PI / 2;
  } else {
    cursor = Math.PI / 2 - totalAngle / 2;
  }

  const cx0 = viewSize / 2;
  const cy0 = viewSize / 2;
  const placed: PlacedBead[] = beads.map((bead, index) => {
    const a = angles[index];
    const center = cursor + a / 2;
    cursor += a;
    const cx = cx0 + ringRadiusPx * Math.cos(center);
    const cy = cy0 + ringRadiusPx * Math.sin(center);
    return {
      bead,
      index,
      cx,
      cy,
      rPx: ((bead.diameterMm / 10) * pxPerCm) / 2,
      angleDeg: (center * 180) / Math.PI + 90,
    };
  });

  // 适配手围：以当前珠长为周长反推（满珠串）；绳款手围由绳长决定，给目标值
  const fitCenter =
    baseStyle === "beads" && beads.length > 0 ? beadLengthCm - EASE_CM : wristCm;
  return {
    placed,
    ringRadiusPx,
    fillRatio,
    beadLengthCm,
    targetCircumferenceCm: targetCm,
    fitMinCm: Math.max(0, fitCenter - 0.4),
    fitMaxCm: fitCenter + 0.4,
  };
}
