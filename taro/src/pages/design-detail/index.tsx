import Taro, { useLoad } from "@tarojs/taro";
import { useRef, useState } from "react";
import { View, Text, Canvas, Image, Picker, Input, Textarea } from "@tarojs/components";
import { fetchDesign, createOrder } from "../../utils/api";
import { groupBeads, baseStyleFromSlug } from "../../utils/bead";
import { layoutRing } from "../../utils/ringLayout";
import * as bc from "../../utils/beadCanvas";
import type { Design } from "../../utils/types";
import "./index.css";

const WRIST: number[] = [];
for (let w = 13; w <= 20; w += 0.5) WRIST.push(w);
const WRIST_LABELS = WRIST.map((v) => v.toFixed(1) + " cm");

function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default function DesignDetail() {
  const [design, setDesign] = useState<Design | null>(null);
  const [error, setError] = useState(false);
  const [wristIndex, setWristIndex] = useState(6);
  const [grouped, setGrouped] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [baseStyle, setBaseStyle] = useState("beads");
  const [canvasSize, setCanvasSize] = useState(300);
  const [ordering, setOrdering] = useState(false);
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareW, setShareW] = useState(0);
  const [shareH, setShareH] = useState(0);

  const idRef = useRef("");
  const plateRef = useRef<any>(null);
  const shareNodeRef = useRef<any>(null);
  const wristIndexRef = useRef(6);

  useLoad((options: any) => {
    idRef.current = options.id;
    const sys = Taro.getSystemInfoSync();
    const plate = Math.round(Math.min(sys.windowWidth - 72, sys.windowHeight * 0.42));
    const sw = Math.round(Math.min(sys.windowWidth * 0.78, (sys.windowHeight * 0.62 * 640) / 940));
    setCanvasSize(plate);
    setShareW(sw);
    setShareH(Math.round((sw * 940) / 640));
    load();
  });

  function load() {
    fetchDesign(idRef.current)
      .then((d) => {
        const g = groupBeads(d.beads).map((x: any) => ({
          name: x.bead.name, diameterMm: x.bead.diameterMm, count: x.count,
          sub: (x.bead.price * x.count).toFixed(0), imageUrl: x.bead.imageUrl,
          colorA: x.bead.colorA, colorB: x.bead.colorB,
        }));
        const beadsPrice = d.beads.reduce((s, b) => s + b.price, 0);
        const tot = beadsPrice + Number(d.laborCost || 0);
        const wi = WRIST.indexOf(Number(d.wristCm));
        setDesign(d);
        setGrouped(g);
        setTotal(tot);
        setBaseStyle(baseStyleFromSlug(d.productTypeSlug));
        wristIndexRef.current = wi < 0 ? 6 : wi;
        setWristIndex(wi < 0 ? 6 : wi);
        Taro.nextTick(() => initPlate(d));
      })
      .catch(() => setError(true));
  }

  function initPlate(d: Design) {
    Taro.createSelectorQuery()
      .select("#detailPlate")
      .fields({ node: true, size: true })
      .exec((res: any) => {
        if (!res[0]) return;
        const node = res[0].node;
        plateRef.current = new bc.BeadCanvas({
          canvas: node, ctx: node.getContext("2d"), size: res[0].width,
          dpr: Taro.getSystemInfoSync().pixelRatio,
        });
        plateRef.current.setData({
          beads: d.beads, wristCm: WRIST[wristIndexRef.current], baseStyle: baseStyleFromSlug(d.productTypeSlug),
        });
        plateRef.current.playEnter(true);
        plateRef.current.playSparkle();
      });
  }

  function onWristChange(e: any) {
    const idx = Number(e.detail.value);
    wristIndexRef.current = idx;
    setWristIndex(idx);
    if (plateRef.current) plateRef.current.setData({ wristCm: WRIST[idx] });
  }

  function submitOrder() {
    if (!design) return;
    if (!contact.trim()) { Taro.showToast({ title: "请填写联系方式", icon: "none" }); return; }
    Taro.showLoading({ title: "提交中" });
    createOrder({
      designName: design.name, beads: design.beads, wristCm: WRIST[wristIndexRef.current],
      totalPrice: total, contact: contact.trim(), note: note.trim() || undefined, productTypeName: design.productTypeName,
    }).then(() => { Taro.hideLoading(); Taro.switchTab({ url: "/pages/orders/index" }); })
      .catch(() => { Taro.hideLoading(); Taro.showToast({ title: "下单失败", icon: "none" }); });
  }

  // ---------- 分享卡 ----------
  function openShare() {
    setShareOpen(true);
    Taro.nextTick(() => drawShareCard());
  }
  function drawShareCard() {
    Taro.createSelectorQuery()
      .select("#shareCanvas")
      .fields({ node: true, size: true })
      .exec((res: any) => {
        if (!res[0] || !design) return;
        const node = res[0].node;
        const W = res[0].width;
        const H = shareH;
        const dpr = Taro.getSystemInfoSync().pixelRatio;
        node.width = W * dpr;
        node.height = H * dpr;
        const ctx = node.getContext("2d");
        ctx.scale(dpr, dpr);
        shareNodeRef.current = node;

        const urls: string[] = [];
        design.beads.forEach((b) => { if (b.imageUrl && urls.indexOf(b.imageUrl) < 0) urls.push(b.imageUrl); });
        const cache: Record<string, any> = {};
        let pending = urls.length;
        const paint = () => paintShareCard(ctx, W, H, cache);
        if (!pending) { paint(); return; }
        urls.forEach((u) => {
          const img = node.createImage();
          img.onload = () => { cache[u] = img; if (--pending === 0) paint(); };
          img.onerror = () => { cache[u] = null; if (--pending === 0) paint(); };
          img.src = u;
        });
      });
  }

  function paintShareCard(ctx: any, W: number, H: number, cache: Record<string, any>) {
    if (!design) return;
    const k = W / 640;
    const bg = ctx.createRadialGradient(W * 0.4, H * 0.28, 20, W * 0.5, H * 0.4, H * 0.7);
    bg.addColorStop(0, "#faf7f1"); bg.addColorStop(0.7, "#f1ece0"); bg.addColorStop(1, "#e7e0d0");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#d8d0bf"; ctx.lineWidth = 1.5; ctx.strokeRect(10 * k, 10 * k, W - 20 * k, H - 20 * k);

    ctx.textAlign = "center";
    ctx.fillStyle = "#6f685a"; ctx.font = 20 * k + "px serif";
    ctx.fillText("BEAD LAB · 串物研究所", W / 2, H * 0.06);
    ctx.fillStyle = "#a89e8a"; ctx.font = 12 * k + "px serif";
    ctx.fillText("手作水晶 · 为你而选", W / 2, H * 0.092);

    const viewSize = W * 0.82;
    const ringCy = H * 0.33;
    const layout = layoutRing(design.beads, WRIST[wristIndexRef.current], baseStyle, viewSize);
    const offX = W / 2 - viewSize / 2;
    const offY = ringCy - viewSize / 2;

    ctx.beginPath(); ctx.arc(W / 2, ringCy + 4, viewSize * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(90,75,50,0.06)"; ctx.fill();
    if (baseStyle === "cord") {
      ctx.beginPath(); ctx.arc(W / 2, ringCy, layout.ringRadiusPx, 0, Math.PI * 2);
      ctx.strokeStyle = "#8a6f55"; ctx.lineWidth = 5; ctx.stroke();
    } else if (baseStyle === "chain") {
      bc.drawChain(ctx, W / 2, ringCy, layout.ringRadiusPx);
    }
    layout.placed.forEach((p: any) => {
      bc.drawBeadStatic(ctx, p.bead, offX + p.cx, offY + p.cy, p.rPx, p.angleDeg, cache);
    });

    ctx.fillStyle = "#2f3a33"; ctx.font = "600 " + 34 * k + "px serif";
    ctx.fillText(design.name, W / 2, H * 0.61);
    ctx.fillStyle = "#6f685a"; ctx.font = 14 * k + "px serif";
    ctx.fillText(`${design.productTypeName} · 手围 ${WRIST[wristIndexRef.current].toFixed(1)}cm · 共 ${design.beads.length} 颗`, W / 2, H * 0.655);

    const matNames: string[] = [];
    design.beads.forEach((b) => { const n = b.name.split(" ")[0]; if (matNames.indexOf(n) < 0 && matNames.length < 5) matNames.push(n); });
    const yTag = H * 0.7;
    if (design.tag) {
      ctx.fillStyle = "rgba(68,88,74,0.12)"; const tw = 180 * k;
      roundRect(ctx, W / 2 - tw / 2, yTag - 18 * k, tw, 30 * k, 15 * k); ctx.fill();
      ctx.fillStyle = "#44584a"; ctx.font = 14 * k + "px serif";
      ctx.fillText(design.tag, W / 2, yTag + 3 * k);
    }
    ctx.fillStyle = "#8a8170"; ctx.font = 13 * k + "px serif";
    ctx.fillText("选用 · " + matNames.join(" · "), W / 2, design.tag ? H * 0.755 : H * 0.72);

    ctx.strokeStyle = "#d8d0bf"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(80 * k, H * 0.86); ctx.lineTo(W - 80 * k, H * 0.86); ctx.stroke();
    ctx.fillStyle = "#2f3a33"; ctx.font = "600 " + 40 * k + "px serif";
    ctx.fillText("¥ " + Number(total).toFixed(0), W / 2, H * 0.915);
    ctx.fillStyle = "#a89e8a"; ctx.font = 13 * k + "px serif";
    ctx.fillText("长按识别 · 到店定制同款", W / 2, H * 0.955);
  }

  function saveShareImage() {
    if (!shareNodeRef.current) return;
    Taro.canvasToTempFilePath({
      canvas: shareNodeRef.current,
      success: (res: any) => {
        if ((Taro as any).showShareImageMenu) {
          (Taro as any).showShareImageMenu({ path: res.tempFilePath, fail: () => saveAlbum(res.tempFilePath) });
        } else {
          saveAlbum(res.tempFilePath);
        }
      },
      fail: () => Taro.showToast({ title: "生成失败，可直接截图", icon: "none" }),
    });
  }
  function saveAlbum(path: string) {
    Taro.saveImageToPhotosAlbum({
      filePath: path,
      success: () => Taro.showToast({ title: "已保存到相册" }),
      fail: () => Taro.showToast({ title: "可直接截图分享", icon: "none" }),
    });
  }

  if (error) return <View className="empty">方案不存在或后台未启动</View>;
  if (!design) return <View className="loading">加载中 ···</View>;

  return (
    <View className="detail-wrap">
      <View className="detail-plate">
        <Canvas type="2d" id="detailPlate" className="detail-canvas" style={{ width: canvasSize + "px", height: canvasSize + "px" }} />
      </View>

      <View className="detail-title">{design.name}</View>
      <View className="detail-sub">DESIGN DETAIL · {design.productTypeName} · ¥ {total}</View>

      <View className="wrist-slider">
        <Picker mode="selector" range={WRIST_LABELS} value={wristIndex} onChange={onWristChange}>
          <View className="wrist-row">
            <Text>定制手围</Text>
            <Text className="wrist-val">{WRIST_LABELS[wristIndex]} ▾</Text>
          </View>
        </Picker>
      </View>

      <View className="struct">
        <View className="struct-head">STRUCTURE · 组成材料</View>
        {grouped.map((g) => (
          <View key={g.name} className="struct-row">
            {g.imageUrl
              ? <Image className="s-img" src={g.imageUrl} mode="aspectFit" />
              : <View className="s-dot" style={{ background: `radial-gradient(circle at 35% 30%, ${g.colorA}, ${g.colorB})` }} />}
            <Text className="s-name">{g.name}</Text>
            <Text className="s-meta">{g.diameterMm}mm ×{g.count}</Text>
            <Text className="s-meta">¥{g.sub}</Text>
          </View>
        ))}
        {Number(design.laborCost) > 0 && (
          <View className="struct-row"><Text className="s-name soft">制作工费</Text><Text className="s-meta">¥{design.laborCost}</Text></View>
        )}
      </View>

      <View className="total-line"><Text>合计</Text><Text className="total-num">¥ {total}</Text></View>

      {!ordering ? (
        <View className="sheet-actions">
          <View className="btn ghost" onClick={openShare}>分享卡片</View>
          <View className="btn primary" onClick={() => setOrdering(true)}>按此方案下单</View>
        </View>
      ) : (
        <View className="order-form">
          <Input className="field" placeholder="联系方式（手机 / 微信）" value={contact} onInput={(e) => setContact(e.detail.value)} maxlength={40} />
          <Textarea className="field" placeholder="备注（可选）" value={note} onInput={(e) => setNote(e.detail.value)} maxlength={200} />
          <View className="sheet-actions">
            <View className="btn ghost" onClick={() => setOrdering(false)}>取消</View>
            <View className="btn primary" onClick={submitOrder}>提交订单</View>
          </View>
        </View>
      )}

      {shareOpen && (
        <View className="modal-mask" onClick={() => setShareOpen(false)}>
          <View className="share-wrap" onClick={(e) => e.stopPropagation()}>
            <Canvas type="2d" id="shareCanvas" className="share-canvas" style={{ width: shareW + "px", height: shareH + "px" }} />
            <View className="share-actions">
              <View className="btn ghost sm" onClick={() => setShareOpen(false)}>关闭</View>
              <View className="btn primary sm" onClick={saveShareImage}>保存 / 转发</View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
