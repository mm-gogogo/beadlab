import type { DesignBead, Material } from "./types";

/** 素材 → 设计珠快照（保存当下价格/外观，后台改价不影响已存方案） */
export function materialToBead(m: Material): DesignBead {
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
