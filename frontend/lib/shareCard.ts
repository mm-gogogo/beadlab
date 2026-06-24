import { layoutRing } from "./ringLayout";
import { baseStyleFromSlug } from "./baseStyle";
import type { Design, DesignBead } from "./types";

const W = 640;
const H = 940;
const RING_VIEW = 460;
const RING_OFFX = (W - RING_VIEW) / 2;
const RING_OFFY = 96;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** 同源图片 → base64 data URI（内联进 SVG 才能被 canvas 安全导出，不污染） */
async function toDataUri(url: string): Promise<string> {
  const res = await fetch(url, { cache: "force-cache" });
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

function beadSvg(
  b: DesignBead,
  cx: number,
  cy: number,
  r: number,
  uid: string,
  dataMap: Record<string, string>
): string {
  const img = b.imageUrl ? dataMap[b.imageUrl] : null;
  if (img) {
    const s = r * 2.35;
    return `<image href="${img}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  const gid = `g${uid}`;
  return `
    <defs><radialGradient id="${gid}" cx="0.35" cy="0.3" r="0.9">
      <stop offset="0%" stop-color="${b.colorA}"/>
      <stop offset="45%" stop-color="${b.colorA}"/>
      <stop offset="100%" stop-color="${b.colorB}"/>
    </radialGradient></defs>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${gid})" stroke="rgba(60,50,40,0.18)" stroke-width="${r * 0.04}"/>
    <ellipse cx="${cx - r * 0.3}" cy="${cy - r * 0.38}" rx="${r * 0.26}" ry="${r * 0.16}" fill="#fff" opacity="0.5"/>`;
}

export async function buildShareSvg(design: Design): Promise<string> {
  const baseStyle = baseStyleFromSlug(design.productTypeSlug);
  const layout = layoutRing(design.beads, Number(design.wristCm), baseStyle, RING_VIEW);

  const urls = [
    ...new Set(design.beads.map((b) => b.imageUrl).filter(Boolean) as string[]),
  ];
  const dataMap: Record<string, string> = {};
  await Promise.all(
    urls.map(async (u) => {
      try {
        dataMap[u] = await toDataUri(u);
      } catch {
        /* 该珠降级为程序绘制 */
      }
    })
  );

  const cx0 = RING_OFFX + RING_VIEW / 2;
  const cy0 = RING_OFFY + RING_VIEW / 2;

  // 基底环（绳/链款）—— 用 RING_VIEW 相对坐标，下方会被 translate 包裹
  const rc = RING_VIEW / 2;
  const Rr = layout.ringRadiusPx;
  let baseRing = "";
  if (baseStyle === "cord") {
    baseRing = `<circle cx="${rc}" cy="${rc}" r="${Rr}" fill="none" stroke="#8a6f55" stroke-width="5"/>`;
  } else if (baseStyle === "chain") {
    // 金属链：竖立椭圆环，长轴沿切线（朝向相邻珠子）
    const spacing = 15;
    const n = Math.max(10, Math.round((2 * Math.PI * Rr) / spacing));
    const rl = spacing * 0.62;
    const rs = spacing * 0.3;
    let links = "";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = rc + Rr * Math.cos(a);
      const y = rc + Rr * Math.sin(a);
      const deg = (a * 180) / Math.PI + 90;
      links += `<g transform="rotate(${deg} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="${rl}" ry="${rs}" fill="none" stroke="#a99668" stroke-width="2.6"/><ellipse cx="${x}" cy="${y}" rx="${rl}" ry="${rs}" fill="none" stroke="rgba(255,248,225,0.7)" stroke-width="0.9"/></g>`;
    }
    baseRing = links;
  }

  const beadsSvg = layout.placed
    .map(
      (p) =>
        `<g transform="translate(${RING_OFFX} ${RING_OFFY})">${beadSvg(
          p.bead,
          p.cx,
          p.cy,
          p.rPx,
          `b${p.index}`,
          dataMap
        )}</g>`
    )
    .join("");

  // baseRing 也要偏移
  if (baseRing) baseRing = `<g transform="translate(${RING_OFFX} ${RING_OFFY})">${baseRing}</g>`;

  // 材料种类（去重，最多 5 种）
  const matNames = [...new Set(design.beads.map((b) => b.name.split(" ")[0]))].slice(0, 5);
  const matLine = matNames.join(" · ");

  const total = Number(design.totalPrice).toFixed(0);
  const fontStack = "'Songti SC','Noto Serif SC',serif";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${fontStack}">
    <defs>
      <radialGradient id="bg" cx="0.4" cy="0.32" r="0.95">
        <stop offset="0%" stop-color="#faf7f1"/>
        <stop offset="70%" stop-color="#f1ece0"/>
        <stop offset="100%" stop-color="#e7e0d0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="22" fill="none" stroke="#d8d0bf" stroke-width="1.5"/>

    <text x="${W / 2}" y="58" text-anchor="middle" font-size="20" letter-spacing="6" fill="#6f685a">BEAD LAB · 串物研究所</text>
    <text x="${W / 2}" y="84" text-anchor="middle" font-size="12" letter-spacing="4" fill="#a89e8a">手 作 水 晶 · 为 你 而 选</text>

    <ellipse cx="${cx0}" cy="${cy0 + 4}" rx="${RING_VIEW * 0.44}" ry="${RING_VIEW * 0.44}" fill="rgba(90,75,50,0.06)"/>
    ${baseRing}
    ${beadsSvg}

    <text x="${W / 2}" y="${RING_OFFY + RING_VIEW + 44}" text-anchor="middle" font-size="34" letter-spacing="6" fill="#2f3a33" font-weight="600">${esc(design.name)}</text>
    <text x="${W / 2}" y="${RING_OFFY + RING_VIEW + 76}" text-anchor="middle" font-size="14" letter-spacing="2" fill="#6f685a">${esc(design.productTypeName)} · 手围 ${Number(design.wristCm).toFixed(1)}cm · 共 ${design.beads.length} 颗</text>

    ${design.tag ? `<rect x="${W / 2 - 90}" y="${RING_OFFY + RING_VIEW + 92}" width="180" height="30" rx="15" fill="rgba(68,88,74,0.12)"/><text x="${W / 2}" y="${RING_OFFY + RING_VIEW + 112}" text-anchor="middle" font-size="14" letter-spacing="2" fill="#44584a">${esc(design.tag)}</text>` : ""}

    <text x="${W / 2}" y="${RING_OFFY + RING_VIEW + (design.tag ? 152 : 116)}" text-anchor="middle" font-size="13" letter-spacing="1" fill="#8a8170">选用 · ${esc(matLine)}</text>

    <line x1="80" y1="${H - 132}" x2="${W - 80}" y2="${H - 132}" stroke="#d8d0bf" stroke-width="1"/>
    <text x="${W / 2}" y="${H - 92}" text-anchor="middle" font-size="40" fill="#2f3a33" font-weight="600">¥ ${total}</text>
    <text x="${W / 2}" y="${H - 52}" text-anchor="middle" font-size="13" letter-spacing="3" fill="#a89e8a">长按识别 · 到店定制同款</text>
  </svg>`;
}

/** 生成分享卡 PNG Blob（2x 高清） */
export async function renderShareCardBlob(design: Design): Promise<Blob> {
  const svg = await buildShareSvg(design);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, W, H);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      "image/png"
    );
  });
}

export async function downloadShareCard(design: Design): Promise<void> {
  const blob = await renderShareCardBlob(design);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `串物研究所-${design.name}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
