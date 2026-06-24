import Taro from "@tarojs/taro";
import type {
  Design,
  DesignBead,
  Material,
  MaterialCategory,
  Order,
  ProductType,
} from "./types";

// Strapi 后台地址。
// - 开发者工具模拟器：localhost 可用（勾选「不校验合法域名」）。
// - 真机预览：必须用电脑局域网 IP，且手机与电脑同一 WiFi。
// - 发布：改成 https 域名并配置服务器域名白名单。
const HOST = "http://192.168.40.212:41337";
const BASE = HOST + "/api";

export function toAbs(url?: string | null): string | null {
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : HOST + url;
}

async function request<T>(
  path: string,
  options: { method?: string; data?: unknown } = {}
): Promise<T> {
  const res = await Taro.request({
    url: BASE + path,
    method: (options.method || "GET") as never,
    data: options.data as never,
    header: { "Content-Type": "application/json" },
  });
  if (res.statusCode >= 200 && res.statusCode < 300) {
    return (res.data && (res.data as { data: T }).data) as T;
  }
  throw new Error(`API ${path} -> ${res.statusCode}`);
}

export function fetchProductTypes(): Promise<ProductType[]> {
  return request("/product-types?sort=sort&pagination[pageSize]=50");
}

export function fetchCategories(): Promise<MaterialCategory[]> {
  return request("/material-categories?sort=sort&pagination[pageSize]=50");
}

export async function fetchMaterials(): Promise<Material[]> {
  type Raw = Material & { photo?: { url?: string } | null };
  const raw = await request<Raw[]>(
    "/materials?populate[0]=category&populate[1]=photo&filters[active][$eq]=true&sort[0]=diameterMm:desc&sort[1]=price:desc&pagination[pageSize]=200"
  );
  return (raw || []).map((m) => ({
    ...m,
    imageUrl: toAbs(m.photo?.url || m.imageUrl || null),
  }));
}

function normalizeDesign(d: Design): Design {
  if (!d) return d;
  const beads = (d.beads || []).map((b: DesignBead) => ({
    ...b,
    imageUrl: toAbs(b.imageUrl),
  }));
  return { ...d, beads };
}

export async function fetchDesigns(): Promise<Design[]> {
  const l = await request<Design[]>(
    "/designs?filters[featured][$ne]=true&sort=createdAt:desc&pagination[pageSize]=100"
  );
  return (l || []).map(normalizeDesign);
}

export async function fetchFeaturedDesigns(): Promise<Design[]> {
  const l = await request<Design[]>(
    "/designs?filters[featured][$eq]=true&sort[0]=sort:asc&sort[1]=createdAt:desc&pagination[pageSize]=50"
  );
  return (l || []).map(normalizeDesign);
}

export async function fetchDesign(documentId: string): Promise<Design> {
  const d = await request<Design>(`/designs/${documentId}`);
  return normalizeDesign(d);
}

export function saveDesign(input: {
  name: string;
  wristCm: number;
  beads: DesignBead[];
  totalPrice: number;
  productTypeSlug: string;
  productTypeName: string;
  laborCost: number;
}): Promise<Design> {
  return request("/designs", { method: "POST", data: { data: input } }).then(
    (d) => normalizeDesign(d as Design)
  );
}

export function fetchOrders(): Promise<Order[]> {
  return request("/orders?sort=createdAt:desc&pagination[pageSize]=100");
}

export function createOrder(input: {
  designName: string;
  beads: DesignBead[];
  wristCm: number;
  totalPrice: number;
  contact: string;
  note?: string;
  productTypeName: string;
}): Promise<Order> {
  return request("/orders", {
    method: "POST",
    data: { data: { ...input, orderStatus: "pending" } },
  });
}

export { HOST };
