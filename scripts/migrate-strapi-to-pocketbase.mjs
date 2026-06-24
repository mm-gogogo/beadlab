#!/usr/bin/env node
/**
 * 数据迁移：把旧 Strapi 的「用户方案 designs」和「订单 orders」导入新 PocketBase。
 * 素材 / 分类 / 手链类型 / 灵感广场精选 由 PocketBase 迁移种子负责，这里不迁。
 *
 * 需要旧 Strapi 与新 PocketBase 同时可访问（迁移期间别删旧容器）。
 *
 * 用法（按实际地址改 env）：
 *   STRAPI_URL=http://localhost:1337 PB_URL=http://localhost:8090 \
 *   node scripts/migrate-strapi-to-pocketbase.mjs
 *
 *   --dry   只统计不写入
 *   --reset 先清空 PocketBase 里的非精选方案与全部订单再导入
 */

const STRAPI = process.env.STRAPI_URL || "http://localhost:1337";
const PB = process.env.PB_URL || "http://localhost:8090";
const DRY = process.argv.includes("--dry");
const RESET = process.argv.includes("--reset");

const j = async (url, opts) => {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${opts?.method || "GET"} ${url} -> ${r.status} ${await r.text()}`);
  return r.json();
};

// 拉取 Strapi 全部分页
async function strapiAll(path) {
  const out = [];
  let page = 1;
  for (;;) {
    const u = `${STRAPI}/api/${path}${path.includes("?") ? "&" : "?"}pagination[page]=${page}&pagination[pageSize]=100`;
    const res = await j(u);
    out.push(...(res.data || []));
    const pc = res.meta?.pagination?.pageCount || 1;
    if (page >= pc) break;
    page++;
  }
  return out;
}

const pbList = (col, filter) =>
  j(`${PB}/api/collections/${col}/records?perPage=500${filter ? `&filter=${encodeURIComponent(filter)}` : ""}`).then((r) => r.items || []);
const pbCreate = (col, data) =>
  j(`${PB}/api/collections/${col}/records`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
const pbDelete = (col, id) => fetch(`${PB}/api/collections/${col}/records/${id}`, { method: "DELETE" });

async function main() {
  // 连通性
  await j(`${PB}/api/health`).catch(() => { throw new Error(`PocketBase 不可达：${PB}`); });
  await fetch(`${STRAPI}/api/orders?pagination[pageSize]=1`).then((r) => { if (!r.ok) throw 0; }).catch(() => { throw new Error(`Strapi 不可达：${STRAPI}`); });

  if (RESET && !DRY) {
    for (const d of await pbList("designs", "featured=false")) await pbDelete("designs", d.id);
    for (const o of await pbList("orders")) await pbDelete("orders", o.id);
    console.log("已清空 PocketBase 非精选方案与订单");
  }

  // ---- designs（仅非精选，精选由种子负责）----
  const sDesigns = (await strapiAll("designs?filters[featured][$ne]=true")).filter((d) => !d.featured);
  const existDesignNames = new Set((await pbList("designs")).map((d) => d.name));
  let dOk = 0, dSkip = 0;
  for (const d of sDesigns) {
    if (existDesignNames.has(d.name)) { dSkip++; continue; }
    const body = {
      name: d.name, wristCm: d.wristCm, beads: d.beads, totalPrice: d.totalPrice,
      productTypeSlug: d.productTypeSlug || "", productTypeName: d.productTypeName || "",
      laborCost: d.laborCost || 0, featured: false, story: d.story || "", tag: d.tag || "", sort: d.sort || 0,
    };
    if (DRY) { dOk++; continue; }
    try { await pbCreate("designs", body); dOk++; } catch (e) { console.log("  ✗ design", d.name, String(e).slice(0, 120)); }
  }

  // ---- orders ----
  const sOrders = await strapiAll("orders");
  const existOrderKeys = new Set((await pbList("orders")).map((o) => `${o.designName}|${o.contact}|${o.totalPrice}`));
  let oOk = 0, oSkip = 0;
  for (const o of sOrders) {
    const key = `${o.designName}|${o.contact}|${o.totalPrice}`;
    if (existOrderKeys.has(key)) { oSkip++; continue; }
    const body = {
      designName: o.designName, beads: o.beads, wristCm: o.wristCm, totalPrice: o.totalPrice,
      contact: o.contact, note: o.note || "", orderStatus: o.orderStatus || "pending", productTypeName: o.productTypeName || "",
    };
    if (DRY) { oOk++; continue; }
    try { await pbCreate("orders", body); oOk++; } catch (e) { console.log("  ✗ order", o.designName, String(e).slice(0, 120)); }
  }

  console.log(`\n${DRY ? "[DRY] " : ""}方案：导入 ${dOk}，跳过(已存在) ${dSkip}，源共 ${sDesigns.length}`);
  console.log(`${DRY ? "[DRY] " : ""}订单：导入 ${oOk}，跳过(已存在) ${oSkip}，源共 ${sOrders.length}`);
  console.log("⚠️ 素材实拍图(uploads)如有手动上传，需另行从 Strapi 的 uploads 卷拷到 PocketBase 后台重传。");
}

main().catch((e) => { console.error("✗", e.message || e); process.exit(1); });
