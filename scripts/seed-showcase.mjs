#!/usr/bin/env node
/**
 * 生成「灵感广场」精选方案（featured designs），从当前素材库构造带实拍图的橱窗方案。
 * 幂等：已存在同名精选方案则跳过。--reset 先清空所有精选方案再重建。
 *
 * 用法：
 *   node scripts/seed-showcase.mjs
 *   node scripts/seed-showcase.mjs --reset
 *
 * 需本地 Strapi 已启动（http://localhost:41337）。
 */

import { join } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STRAPI = process.env.STRAPI_URL || "http://localhost:41337";
const RESET = process.argv.includes("--reset");

const LABOR = 15;
const WRIST = 16;
const TARGET_MM = (WRIST + 1.2) * 10; // 成品周长

// 精选配方：main 主珠、alt 副珠、spacer 隔片、focal 点睛
const RECIPES = [
  {
    name: "招财进宝",
    tag: "招财旺事业",
    story: "黑发晶聚气、虎眼石招财，金棕与墨色交织，给野心一点底气。",
    main: "黑发晶 8mm",
    alt: "虎眼石 8mm",
    spacer: "鎏银隔片 4mm",
    focal: "琥珀随形",
  },
  {
    name: "温柔以待",
    tag: "招正缘暖人缘",
    story: "粉晶与月光的温柔渐变，招正缘、暖人缘，像春日初遇。",
    main: "粉水晶 8mm",
    alt: "灰月光 8mm",
    spacer: "鎏银隔片 4mm",
    focal: "白玉方珠 9mm",
  },
  {
    name: "海屿清风",
    tag: "平静好沟通",
    story: "海蓝与月光蓝晕，平复心绪、顺畅沟通，把大海戴在腕间。",
    main: "海蓝宝 8mm",
    alt: "白水晶 8mm",
    spacer: "黄铜隔片 4mm",
    focal: "拉长石 8mm",
  },
  {
    name: "禅意素白",
    tag: "净化守平安",
    story: "素白与墨灰，极简禅意，净化磁场、安住当下。",
    main: "白水晶 8mm",
    alt: "银曜石 8mm",
    spacer: "黑玛瑙隔珠 4mm",
    focal: "白玉方珠 9mm",
  },
  {
    name: "紫气东来",
    tag: "增智慧助学业",
    story: "深紫凝神、增益智慧，配鎏银小葫芦收纳福气，学业事业两相宜。",
    main: "紫水晶 8mm",
    alt: "白水晶 8mm",
    spacer: "鎏银隔片 4mm",
    focal: "鎏银小葫芦",
  },
  {
    name: "暖茶复古",
    tag: "聚财稳心神",
    story: "茶色与琥珀光，复古暖调，聚财守财、稳定情绪。",
    main: "茶水晶 8mm",
    alt: "虎眼石 8mm",
    spacer: "黄铜隔片 4mm",
    focal: "黑檀桶珠 9mm",
  },
];

function toBead(m) {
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

function buildBeads(recipe, byName) {
  const main = byName[recipe.main];
  const alt = byName[recipe.alt];
  const spacer = byName[recipe.spacer];
  const focal = byName[recipe.focal];
  if (!main || !alt || !spacer) {
    throw new Error(`配方缺素材: ${recipe.name}`);
  }
  const unit = [main, main, alt, spacer];
  const focalGroup = focal ? [spacer, focal, spacer] : [];
  const focalLen = focalGroup.reduce((s, m) => s + m.diameterMm, 0);

  const beads = [];
  let len = 0;
  let i = 0;
  while (len + focalLen < TARGET_MM - 4) {
    const m = unit[i % unit.length];
    beads.push(m);
    len += m.diameterMm;
    i++;
    if (i > 60) break;
  }
  // 点睛组插到中点
  if (focalGroup.length) {
    beads.splice(Math.floor(beads.length / 2), 0, ...focalGroup);
  }
  return beads.map(toBead);
}

async function main() {
  const res = await fetch(`${STRAPI}/api/materials?pagination[pageSize]=200`);
  if (!res.ok) {
    console.error(`✗ 无法访问 Strapi (${STRAPI})，请先启动后台`);
    process.exit(1);
  }
  const materials = (await res.json()).data;
  const byName = Object.fromEntries(materials.map((m) => [m.name, m]));

  if (RESET) {
    const require = createRequire(join(ROOT, "backend", "package.json"));
    const Database = require("better-sqlite3");
    const db = new Database(join(ROOT, "backend", ".tmp", "data.db"));
    const n = db.prepare("DELETE FROM designs WHERE featured = 1").run().changes;
    db.close();
    console.log(`已清空 ${n} 个旧精选方案`);
  }

  const existing = await fetch(
    `${STRAPI}/api/designs?filters[featured][$eq]=true&pagination[pageSize]=100`
  ).then((r) => r.json());
  const existingNames = new Set((existing.data || []).map((d) => d.name));

  let created = 0;
  for (let i = 0; i < RECIPES.length; i++) {
    const r = RECIPES[i];
    if (existingNames.has(r.name)) {
      console.log(`  ⏭  已存在，跳过：${r.name}`);
      continue;
    }
    const beads = buildBeads(r, byName);
    const totalPrice = beads.reduce((s, b) => s + b.price, 0) + LABOR;
    const body = {
      data: {
        name: r.name,
        wristCm: WRIST,
        beads,
        totalPrice,
        productTypeSlug: "crystal-beads",
        productTypeName: "水晶串珠",
        laborCost: LABOR,
        featured: true,
        story: r.story,
        tag: r.tag,
        sort: i,
      },
    };
    const cr = await fetch(`${STRAPI}/api/designs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (cr.ok) {
      created++;
      console.log(`  ✓ ${r.name}（${beads.length}颗 · ¥${totalPrice}）`);
    } else {
      console.log(`  ✗ ${r.name}: HTTP ${cr.status} ${await cr.text()}`);
    }
  }
  console.log(`\n完成：新建 ${created} 个精选方案。`);
}

main();
