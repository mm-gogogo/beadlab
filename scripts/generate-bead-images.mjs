#!/usr/bin/env node
/**
 * 用 gpt-image-2 为素材库批量生成「透明底珠子实拍图」，
 * 存到 backend/public/uploads/beads/，并把 imageUrl 回写到素材记录。
 * 前端会优先用实拍图渲染（素材卡 + 圆盘排珠）。
 *
 * 用法：
 *   export OPENAI_API_KEY=sk-...
 *   node scripts/generate-bead-images.mjs            # 只补缺图的素材
 *   node scripts/generate-bead-images.mjs --force    # 全部重新生成
 *   node scripts/generate-bead-images.mjs --only 黑发晶   # 只生成名称匹配的
 *   node scripts/generate-bead-images.mjs --quality high  # low|medium|high (默认 medium)
 *
 * 需要本地 Strapi 已启动（http://localhost:41337）。
 */

import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "backend", "public", "uploads", "beads");
const DB_PATH = join(ROOT, "backend", ".tmp", "data.db");
const STRAPI = process.env.STRAPI_URL || "http://localhost:41337";

const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const QUALITY = args.includes("--quality")
  ? args[args.indexOf("--quality") + 1]
  : "medium";

function fromBackendEnv(key) {
  try {
    const env = readFileSync(join(ROOT, "backend", ".env"), "utf8");
    return env.match(new RegExp(`^${key}=(.+)$`, "m"))?.[1]?.trim();
  } catch {
    return undefined;
  }
}

const API_KEY = process.env.OPENAI_API_KEY || fromBackendEnv("OPENAI_API_KEY");
// 支持 OpenAI 官方或任意兼容中转（如自备渠道）
const API_BASE = (
  process.env.OPENAI_BASE_URL ||
  fromBackendEnv("OPENAI_BASE_URL") ||
  "https://api.openai.com"
).replace(/\/+$/, "");

if (!API_KEY) {
  console.error(
    "✗ 未找到 OPENAI_API_KEY。请先 `export OPENAI_API_KEY=...`，或写入 backend/.env"
  );
  process.exit(1);
}

const SHAPE_DESC = {
  round: "perfectly round polished bead",
  square: "rounded-corner square cube bead",
  barrel: "cylindrical barrel-shaped bead",
  rondelle: "thin flat rondelle spacer bead",
  drop: "freeform organic drop-shaped polished stone bead",
  charm: "tiny metal charm pendant with a small hanging loop",
};

const FINISH_DESC = {
  glossy: "glossy polished surface with soft reflections",
  matte: "matte frosted surface",
  metal: "polished metal surface with bright specular highlights",
  clear: "translucent crystal with natural inclusions, light passing through",
};

function buildPrompt(m) {
  // 注意：该渠道不支持真透明背景，提示词写 transparent 会画出假棋盘格；
  // 这里要求纯白底，下载后用 sharp 洪水填充抠成真透明。
  return [
    `Macro product photo of a single ${SHAPE_DESC[m.shape] || "bead"} used in handmade bracelets.`,
    `Material: ${m.name} (gemstone/crystal bead).`,
    `Colors: gradient from ${m.colorA} to ${m.colorB}. ${FINISH_DESC[m.finish] || ""}.`,
    `Centered, the bead fills 85% of the frame, photorealistic, soft studio lighting,`,
    `e-commerce jewelry photography, isolated subject on a solid pure white background (#FFFFFF),`,
    `no shadow, no reflection on the ground, no text, no watermark, no checkerboard pattern.`,
  ].join(" ");
}

/**
 * 白底 → 真透明：从四边做洪水填充，把与边缘连通的近白色像素抠掉，
 * 珠子内部的白色高光因不与边缘连通而保留；边缘做一圈羽化。
 */
async function whiteToAlpha(buf, sharp) {
  const W = 512; // 前端展示用不到 1024，顺便减小体积
  const { data, info } = await sharp(buf)
    .resize(W, W, { fit: "contain", background: "#ffffff" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const nearWhite = (i) =>
    data[i] > 232 && data[i + 1] > 232 && data[i + 2] > 232;

  const visited = new Uint8Array(width * height);
  const stack = [];
  for (let x = 0; x < width; x++) {
    stack.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    stack.push(y * width, y * width + width - 1);
  }
  while (stack.length) {
    const p = stack.pop();
    if (visited[p]) continue;
    visited[p] = 1;
    const i = p * channels;
    if (!nearWhite(i)) continue;
    data[i + 3] = 0; // 抠掉
    visited[p] = 2;
    const x = p % width;
    const y = (p / width) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < width - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - width);
    if (y < height - 1) stack.push(p + width);
  }
  // 羽化：与透明区相邻的偏白像素降低不透明度
  for (let p = 0; p < width * height; p++) {
    const i = p * channels;
    if (data[i + 3] === 0) continue;
    const x = p % width;
    const y = (p / width) | 0;
    const nbTransparent =
      (x > 0 && data[(p - 1) * channels + 3] === 0) ||
      (x < width - 1 && data[(p + 1) * channels + 3] === 0) ||
      (y > 0 && data[(p - width) * channels + 3] === 0) ||
      (y < height - 1 && data[(p + width) * channels + 3] === 0);
    if (nbTransparent) {
      const whiteness = Math.min(data[i], data[i + 1], data[i + 2]);
      if (whiteness > 200) data[i + 3] = Math.round(255 * (1 - (whiteness - 200) / 55) * 0.85);
    }
  }
  return sharp(data, { raw: { width, height, channels } })
    .png()
    .toBuffer();
}

async function callImagesApi(body) {
  const res = await fetch(`${API_BASE}/v1/images/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 160)}`);
  }
  if (!res.ok) {
    const msg = json?.error?.message || res.statusText;
    const err = new Error(`HTTP ${res.status}: ${msg}`);
    err.code = json?.error?.code || "";
    err.msg = msg;
    throw err;
  }
  return json;
}

async function generateImage(prompt, model) {
  // 该渠道只认最小参数集；background:"transparent" 会直接 400
  let json;
  try {
    json = await callImagesApi({ model, prompt, n: 1, size: "1024x1024" });
  } catch (e) {
    const err = new Error(`${model}: ${e.message}`);
    err.modelMissing =
      /model/i.test(e.msg || "") &&
      /not found|does not exist|invalid/i.test(e.msg || "");
    throw err;
  }
  const item = json.data?.[0];
  if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
  if (item?.url) {
    const imgRes = await fetch(item.url);
    if (!imgRes.ok) throw new Error(`下载图片失败 HTTP ${imgRes.status}`);
    return Buffer.from(await imgRes.arrayBuffer());
  }
  throw new Error("响应中没有 b64_json 或 url");
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  const listRes = await fetch(
    `${STRAPI}/api/materials?pagination[pageSize]=200`
  );
  if (!listRes.ok) {
    console.error(`✗ 无法访问 Strapi (${STRAPI})，请先启动后台`);
    process.exit(1);
  }
  let materials = (await listRes.json()).data;
  if (ONLY) materials = materials.filter((m) => m.name.includes(ONLY));
  if (!FORCE) materials = materials.filter((m) => !m.imageUrl);

  if (!materials.length) {
    console.log("✓ 没有需要生成的素材（用 --force 可全部重生成）");
    return;
  }
  console.log(`将为 ${materials.length} 个素材生成图片（quality=${QUALITY}）…`);

  // 直接写 SQLite 回填 imageUrl，避免需要 Strapi API Token
  const require = createRequire(join(ROOT, "backend", "package.json"));
  const Database = require("better-sqlite3");
  const sharp = require("sharp");
  const db = new Database(DB_PATH);
  const update = db.prepare("UPDATE materials SET image_url = ? WHERE id = ?");

  let model = "gpt-image-2";
  let ok = 0;
  let failed = 0;
  let done = 0;
  const total = materials.length;

  async function processOne(m) {
    const file = `${m.id}-${m.documentId}.png`;
    const outPath = join(OUT_DIR, file);
    const url = `/uploads/beads/${file}`;
    try {
      if (FORCE || !existsSync(outPath)) {
        let buf;
        try {
          buf = await generateImage(buildPrompt(m), model);
        } catch (e) {
          if (e.modelMissing && model === "gpt-image-2") {
            console.log(`  (gpt-image-2 不可用，降级 gpt-image-1)`);
            model = "gpt-image-1";
            buf = await generateImage(buildPrompt(m), model);
          } else throw e;
        }
        buf = await whiteToAlpha(buf, sharp); // 白底 → 真透明
        writeFileSync(outPath, buf);
      }
      update.run(url, m.id);
      ok++;
      console.log(`  ✓ [${++done}/${total}] ${m.name} → ${url}`);
    } catch (e) {
      failed++;
      console.log(`  ✗ [${++done}/${total}] ${m.name}: ${e.message}`);
    }
  }

  // 小并发池（单张约 2 分钟，串行太慢）
  const CONCURRENCY = 3;
  const queue = [...materials];
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      while (queue.length) await processOne(queue.shift());
    })
  );

  db.close();
  console.log(`\n完成：${ok} 成功，${failed} 失败（模型：${model}）`);
  if (failed) console.log("失败的素材重跑本脚本即可补齐（已成功的会跳过）。");
  console.log("刷新前端页面即可看到实拍图替换程序绘制的珠子。");
}

main();
