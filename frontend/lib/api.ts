import type {
  Design,
  DesignBead,
  Material,
  MaterialCategory,
  Order,
  ProductType,
} from "./types";

// PocketBase REST，经 next.config 的 /pb 代理转发到后端（默认 http://127.0.0.1:8090）。
// 这一层负责把 PocketBase 记录「重塑」成应用期望的形状（documentId / createdAt / category / imageUrl），
// 于是 types.ts 与所有组件无需改动。
const PB = "/pb";
const COL = `${PB}/api/collections`;

type PBRecord = Record<string, unknown> & {
  id: string;
  created?: string;
  updated?: string;
  expand?: Record<string, unknown>;
};

interface PBList<T> {
  items: T[];
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
}

/** PocketBase 列表查询；q 为查询串（filter/sort/expand/perPage 等，已 encode） */
async function list(collection: string, q: string): Promise<PBRecord[]> {
  const res = await fetch(`${COL}/${collection}/records?${q}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`PB list ${collection} -> ${res.status}`);
  const json = (await res.json()) as PBList<PBRecord>;
  return json.items || [];
}

async function getOne(collection: string, id: string, q = ""): Promise<PBRecord> {
  const res = await fetch(`${COL}/${collection}/records/${id}${q ? `?${q}` : ""}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`PB get ${collection}/${id} -> ${res.status}`);
  return (await res.json()) as PBRecord;
}

async function create(collection: string, data: unknown): Promise<PBRecord> {
  const res = await fetch(`${COL}/${collection}/records`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`PB create ${collection} -> ${res.status}`);
  return (await res.json()) as PBRecord;
}

const qs = (params: Record<string, string | number | undefined>) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");

/** PocketBase 的素材图：photo（上传文件）优先，否则 imageUrl 字段 */
function materialImage(r: PBRecord): string | null {
  const photo = r.photo as string | undefined;
  if (photo) return `${PB}/api/files/materials/${r.id}/${photo}`;
  const url = r.imageUrl as string | undefined;
  return url || null;
}

// ---- 重塑器：PocketBase record → 应用类型（补 documentId / createdAt 等）----

function toCategory(r: PBRecord): MaterialCategory {
  return {
    id: 0,
    documentId: r.id,
    name: r.name as string,
    slug: r.slug as string,
    sort: (r.sort as number) ?? 0,
  };
}

function toProductType(r: PBRecord): ProductType {
  return {
    id: 0,
    documentId: r.id,
    name: r.name as string,
    slug: r.slug as string,
    baseStyle: r.baseStyle as ProductType["baseStyle"],
    laborCost: (r.laborCost as number) ?? 0,
    minWristCm: (r.minWristCm as number) ?? 13,
    maxWristCm: (r.maxWristCm as number) ?? 20,
    defaultWristCm: (r.defaultWristCm as number) ?? 16,
    description: (r.description as string) || undefined,
    sort: (r.sort as number) ?? 0,
  };
}

function toMaterial(r: PBRecord): Material {
  const cat = r.expand?.category as PBRecord | undefined;
  return {
    id: 0,
    documentId: r.id,
    name: r.name as string,
    price: r.price as number,
    diameterMm: r.diameterMm as number,
    shape: r.shape as Material["shape"],
    colorA: (r.colorA as string) || "#e8e4da",
    colorB: (r.colorB as string) || "#8d857a",
    finish: (r.finish as Material["finish"]) || "glossy",
    stock: (r.stock as number) ?? 999,
    active: (r.active as boolean) ?? true,
    category: cat ? toCategory(cat) : null,
    imageUrl: materialImage(r),
    meaning: (r.meaning as string) || null,
    benefit: (r.benefit as string) || null,
    tags: (r.tags as string[]) || null,
    hot: (r.hot as boolean) || false,
  };
}

function toDesign(r: PBRecord): Design {
  return {
    id: 0,
    documentId: r.id,
    name: r.name as string,
    wristCm: r.wristCm as number,
    beads: (r.beads as DesignBead[]) || [],
    totalPrice: r.totalPrice as number,
    productTypeSlug: (r.productTypeSlug as string) || "",
    productTypeName: (r.productTypeName as string) || "",
    laborCost: (r.laborCost as number) ?? 0,
    createdAt: (r.created as string) || "",
    featured: (r.featured as boolean) || false,
    story: (r.story as string) || null,
    tag: (r.tag as string) || null,
    sort: (r.sort as number) ?? 0,
  };
}

function toOrder(r: PBRecord): Order {
  return {
    id: 0,
    documentId: r.id,
    designName: r.designName as string,
    beads: (r.beads as DesignBead[]) || [],
    wristCm: r.wristCm as number,
    totalPrice: r.totalPrice as number,
    contact: r.contact as string,
    note: (r.note as string) || undefined,
    orderStatus: (r.orderStatus as string) || "pending",
    productTypeName: (r.productTypeName as string) || "",
    createdAt: (r.created as string) || "",
  };
}

// ---- 公开 API（签名与返回类型保持不变）----

export async function fetchProductTypes(): Promise<ProductType[]> {
  const rows = await list("product_types", qs({ sort: "sort", perPage: 50 }));
  return rows.map(toProductType);
}

export async function fetchCategories(): Promise<MaterialCategory[]> {
  const rows = await list("material_categories", qs({ sort: "sort", perPage: 50 }));
  return rows.map(toCategory);
}

export async function fetchMaterials(): Promise<Material[]> {
  const rows = await list(
    "materials",
    qs({
      filter: "active=true",
      sort: "-diameterMm,-price",
      expand: "category",
      perPage: 200,
    })
  );
  return rows.map(toMaterial);
}

export async function fetchDesigns(): Promise<Design[]> {
  const rows = await list(
    "designs",
    qs({ filter: "featured=false", sort: "-created", perPage: 100 })
  );
  return rows.map(toDesign);
}

/** 灵感广场：运营标记为精选的方案 */
export async function fetchFeaturedDesigns(): Promise<Design[]> {
  const rows = await list(
    "designs",
    qs({ filter: "featured=true", sort: "sort,-created", perPage: 50 })
  );
  return rows.map(toDesign);
}

export async function fetchDesign(documentId: string): Promise<Design> {
  return toDesign(await getOne("designs", documentId));
}

export async function saveDesign(input: {
  name: string;
  wristCm: number;
  beads: DesignBead[];
  totalPrice: number;
  productTypeSlug: string;
  productTypeName: string;
  laborCost: number;
}): Promise<Design> {
  return toDesign(await create("designs", input));
}

export async function fetchOrders(): Promise<Order[]> {
  const rows = await list("orders", qs({ sort: "-created", perPage: 100 }));
  return rows.map(toOrder);
}

export async function createOrder(input: {
  designName: string;
  beads: DesignBead[];
  wristCm: number;
  totalPrice: number;
  contact: string;
  note?: string;
  productTypeName: string;
}): Promise<Order> {
  return toOrder(await create("orders", { ...input, orderStatus: "pending" }));
}
