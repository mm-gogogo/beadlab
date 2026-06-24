/** 与 Strapi 内容模型对应的前端类型 */

export type BeadShape =
  | "round" // 圆珠
  | "square" // 方珠
  | "barrel" // 桶珠
  | "rondelle" // 隔片
  | "drop" // 随形/水滴
  | "charm"; // 吊饰

export type Finish = "glossy" | "matte" | "metal" | "clear";

export interface MaterialCategory {
  id: number;
  documentId: string;
  name: string;
  slug: string;
  sort: number;
}

export interface Material {
  id: number;
  documentId: string;
  name: string;
  price: number; // 单颗价格（元）
  diameterMm: number; // 珠径
  shape: BeadShape;
  colorA: string; // 渐变主色
  colorB: string; // 渐变辅色
  finish: Finish;
  stock: number;
  active: boolean;
  category?: MaterialCategory | null;
  imageUrl?: string | null; // 后台可上传实拍图，优先于程序绘制
  meaning?: string | null; // 寓意/功效描述
  benefit?: string | null; // 一句话主功效
  tags?: string[] | null; // 寓意标签
  hot?: boolean; // 热销
}

export type BaseStyle = "beads" | "cord" | "chain";

export interface ProductType {
  id: number;
  documentId: string;
  name: string;
  slug: string;
  baseStyle: BaseStyle; // beads=满珠串 cord=编绳 chain=链条
  laborCost: number; // 工费
  minWristCm: number;
  maxWristCm: number;
  defaultWristCm: number;
  description?: string;
  sort: number;
}

/** 设计中的一颗珠子 —— 保存素材快照，后台改价不影响已存方案 */
export interface DesignBead {
  materialDocId: string;
  name: string;
  price: number;
  diameterMm: number;
  shape: BeadShape;
  colorA: string;
  colorB: string;
  finish: Finish;
  imageUrl?: string | null;
}

export interface Design {
  id: number;
  documentId: string;
  name: string;
  wristCm: number;
  beads: DesignBead[];
  totalPrice: number;
  productTypeSlug: string;
  productTypeName: string;
  laborCost: number;
  createdAt: string;
  featured?: boolean;
  story?: string | null;
  tag?: string | null;
  sort?: number;
}

export interface Order {
  id: number;
  documentId: string;
  designName: string;
  beads: DesignBead[];
  wristCm: number;
  totalPrice: number;
  contact: string;
  note?: string;
  orderStatus: string;
  productTypeName: string;
  createdAt: string;
}
