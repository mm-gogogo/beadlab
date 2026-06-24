import Taro, { useLoad, useDidShow } from "@tarojs/taro";
import { useRef, useState } from "react";
import {
  View,
  Text,
  Canvas,
  ScrollView,
  Picker,
  Input,
  Image,
} from "@tarojs/components";
import { layoutRing } from "../../utils/ringLayout";
import { materialToBead, groupBeads } from "../../utils/bead";
import { generateRandom } from "../../utils/generator";
import { BeadCanvas } from "../../utils/beadCanvas";
import * as api from "../../utils/api";
import { store } from "../../utils/store";
import type { DesignBead, Material, ProductType } from "../../utils/types";
import "./index.css";

const WRIST_OPTIONS: number[] = [];
for (let w = 12; w <= 20; w += 0.5) WRIST_OPTIONS.push(w);
const WRIST_LABELS = WRIST_OPTIONS.map((v) => v.toFixed(1) + " cm");

const NAME_POOL = [
  "墨居仁", "山月白", "栖云", "枕流", "拾穗", "暮山紫",
  "青梧", "雪满杯", "拙石", "鹿鸣", "霜序", "渡口",
];
const SIZE_ROWS = [
  ["13 – 14", "约 15", "纤细 · 女生小手"],
  ["14 – 15", "约 16", "偏细 · 女生"],
  ["15 – 16", "约 17", "标准 · 多数女生"],
  ["16 – 17", "约 18", "偏大女生 · 男生小手"],
  ["17 – 18", "约 19", "标准 · 男生"],
  ["18 – 20", "约 21", "大手 · 男生偏大"],
];

export default function Workshop() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [types, setTypes] = useState<ProductType[]>([]);
  const [cats, setCats] = useState<{ slug: string; name: string }[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [typeSlug, setTypeSlug] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [wristIndex, setWristIndex] = useState(8);
  const [shownMaterials, setShownMaterials] = useState<Material[]>([]);
  const [beadCount, setBeadCount] = useState(0);
  const [selected, setSelected] = useState(-1);
  const [canHistory, setCanHistory] = useState(false);
  const [displayTotal, setDisplayTotal] = useState(0);
  const [fitText, setFitText] = useState("");
  const [fitClass, setFitClass] = useState("");
  const [canGenerate, setCanGenerate] = useState(false);
  const [laborCost, setLaborCost] = useState(0);
  const [baseStyle, setBaseStyle] = useState("beads");
  const [canvasSize, setCanvasSize] = useState(320);
  const [sheetCanvasSize, setSheetCanvasSize] = useState(240);
  const [pageMinHeight, setPageMinHeight] = useState(0);
  const [infoMat, setInfoMat] = useState<Material | null>(null);
  const [wristGuideOpen, setWristGuideOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetVal, setBudgetVal] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetShift, setSheetShift] = useState(0);
  const [sheet, setSheet] = useState<any>(null);

  // 非渲染状态用 ref
  const beadsRef = useRef<DesignBead[]>([]);
  const historyRef = useRef<DesignBead[][]>([]);
  const bcRef = useRef<any>(null);
  const sheetBcRef = useRef<any>(null);
  const dragIndexRef = useRef(-1);
  const draggedRef = useRef(false);
  const overflowRef = useRef(false);
  const fitOkRef = useRef(true);
  const layoutRef = useRef<any>(null);
  const priceTimerRef = useRef<any>(null);
  const dataRef = useRef({ typeSlug: "", baseStyle: "beads", wristCm: 16, laborCost: 0 });
  const pendingAnimRef = useRef(false);
  // 收拢到 hooks 顶部，避免 TDZ（函数声明虽被提升，const ref 不会）
  const wristIndexRef = useRef(8);
  const typesRef = useRef<ProductType[]>([]);
  const selectedRef = useRef(-1);
  const displayTotalRef = useRef(0);

  useLoad(() => {
    const sys = Taro.getSystemInfoSync();
    const size = Math.round(Math.min(sys.windowWidth * 0.9, sys.windowHeight * 0.4));
    setCanvasSize(size);
    setSheetCanvasSize(Math.round(sys.windowWidth * 0.6));
    setPageMinHeight(sys.windowHeight);
    loadData();
  });

  useDidShow(() => {
    maybeApply();
  });

  function wristToIndex(w: number) {
    const i = WRIST_OPTIONS.indexOf(w);
    return i < 0 ? 8 : i;
  }
  function curWrist() {
    return WRIST_OPTIONS[wristIndexRef.current];
  }
  function setWrist(idx: number) {
    wristIndexRef.current = idx;
    setWristIndex(idx);
  }

  function loadData() {
    Promise.all([api.fetchProductTypes(), api.fetchCategories(), api.fetchMaterials()])
      .then(([t, c, m]) => {
        typesRef.current = t || [];
        setTypes(t || []);
        setCats((c as any) || []);
        setMaterials(m || []);
        const slug = t && t[0] ? t[0].slug : "";
        const wrist = t && t[0] ? t[0].defaultWristCm || 16 : 16;
        setTypeSlug(slug);
        setCatSlug(c && c[0] ? c[0].slug : "");
        setWrist(wristToIndex(wrist));
        dataRef.current.typeSlug = slug;
        applyType(slug, t || []);
        refreshShown(c && c[0] ? c[0].slug : "", m || []);
        recompute(t || []);
        setLoading(false);
        Taro.nextTick(() => initCanvas());
        maybeApply();
      })
      .catch(() => {
        setError(
          "素材库加载失败 —— 请确认后台 (192.168.40.212:41337) 已启动、手机与电脑同一 WiFi，并在开发者工具勾选「不校验合法域名」"
        );
        setLoading(false);
      });
  }

  function applyType(slug: string, ts: ProductType[]) {
    const t = ts.find((x) => x.slug === slug);
    dataRef.current.baseStyle = t ? t.baseStyle : "beads";
    dataRef.current.laborCost = t ? t.laborCost : 0;
    setBaseStyle(t ? t.baseStyle : "beads");
    setLaborCost(t ? t.laborCost : 0);
  }

  function maybeApply() {
    const apply = store.applyDesign;
    if (!apply || !typesRef.current.length) return;
    store.applyDesign = null;
    const slug = typesRef.current.some((t: ProductType) => t.slug === apply.productTypeSlug)
      ? apply.productTypeSlug
      : dataRef.current.typeSlug;
    setTypeSlug(slug);
    dataRef.current.typeSlug = slug;
    applyType(slug, typesRef.current);
    setWrist(wristToIndex(Number(apply.wristCm) || 16));
    beadsRef.current = apply.beads || [];
    historyRef.current = [];
    setSelected(-1);
    recompute(typesRef.current);
    if (bcRef.current) {
      redraw();
      bcRef.current.playEnter(true);
      bcRef.current.playSparkle();
    } else {
      pendingAnimRef.current = true;
    }
  }

  function initCanvas() {
    Taro.createSelectorQuery()
      .select("#plate")
      .fields({ node: true, size: true })
      .exec((res: any) => {
        if (!res[0]) return;
        const node = res[0].node;
        const ctx = node.getContext("2d");
        const info = Taro.getSystemInfoSync();
        bcRef.current = new BeadCanvas({
          canvas: node,
          ctx,
          size: res[0].width,
          dpr: info.pixelRatio,
        });
        bcRef.current.setData({
          beads: beadsRef.current,
          wristCm: curWrist(),
          baseStyle: dataRef.current.baseStyle,
          selectedIndex: -1,
          centerLabel: "BEAD LAB",
        });
        if (pendingAnimRef.current) {
          pendingAnimRef.current = false;
          bcRef.current.playEnter(true);
          bcRef.current.playSparkle();
        }
      });
  }

  function redraw() {
    if (!bcRef.current) return;
    bcRef.current.setData({
      beads: beadsRef.current,
      wristCm: curWrist(),
      baseStyle: dataRef.current.baseStyle,
      selectedIndex: selectedRef.current,
      centerLabel: "BEAD LAB",
    });
  }
  function setSel(v: number) {
    selectedRef.current = v;
    setSelected(v);
  }

  function refreshShown(slug: string, mats: Material[]) {
    setShownMaterials(mats.filter((m) => m.category && m.category.slug === slug));
  }

  function recompute(ts?: ProductType[]) {
    const tsList = ts || typesRef.current;
    const t = tsList.find((x) => x.slug === dataRef.current.typeSlug);
    const bs = t ? t.baseStyle : "beads";
    const labor = t ? t.laborCost : 0;
    dataRef.current.baseStyle = bs;
    dataRef.current.laborCost = labor;
    const beads = beadsRef.current;
    const layout = layoutRing(beads, curWrist(), bs, 360);
    layoutRef.current = layout;
    const beadsPrice = beads.reduce((s, b) => s + b.price, 0);
    const total = beads.length ? beadsPrice + labor : 0;
    const overflow = bs === "beads" && layout.fillRatio > 1.06;
    const fitOk = bs !== "beads" || (layout.fillRatio >= 0.93 && layout.fillRatio <= 1.06);
    overflowRef.current = overflow;
    fitOkRef.current = fitOk;

    let ft = "", fc = "";
    if (bs === "beads" && beads.length) {
      if (overflow) { ft = "已超长，请移除珠子"; fc = "fit-warn"; }
      else if (fitOk) { ft = `适配手围 ${layout.fitMinCm.toFixed(1)}–${layout.fitMaxCm.toFixed(1)} cm`; fc = "fit-ok"; }
      else { ft = `已串 ${layout.beadLengthCm.toFixed(1)} / ${layout.targetCircumferenceCm.toFixed(1)} cm`; }
    }
    setBaseStyle(bs);
    setLaborCost(labor);
    setBeadCount(beads.length);
    setCanGenerate(beads.length > 0 && fitOk);
    setFitText(ft);
    setFitClass(fc);
    setCanHistory(historyRef.current.length > 0);
    tweenPrice(total);
  }

  function tweenPrice(to: number) {
    if (priceTimerRef.current) clearInterval(priceTimerRef.current);
    const from = displayTotalRef.current;
    if (from === to) { displayTotalRef.current = to; setDisplayTotal(to); return; }
    const t0 = Date.now();
    const dur = 450;
    priceTimerRef.current = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / dur);
      const v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      displayTotalRef.current = v;
      setDisplayTotal(v);
      if (k >= 1) { clearInterval(priceTimerRef.current); priceTimerRef.current = null; }
    }, 16);
  }

  // ---------- 历史 ----------
  function commit(next: DesignBead[]) {
    historyRef.current.push(beadsRef.current.map((b) => ({ ...b })));
    if (historyRef.current.length > 50) historyRef.current.shift();
    beadsRef.current = next;
  }
  function undo() {
    if (!historyRef.current.length) return;
    beadsRef.current = historyRef.current.pop()!;
    setSel(-1);
    recompute();
    redraw();
  }
  function clearAll() {
    if (!beadsRef.current.length) return;
    commit([]);
    setSel(-1);
    recompute();
    redraw();
  }

  // ---------- 类型 / 手围 / 分类 ----------
  function onSelectType(slug: string) {
    const t = typesRef.current.find((x) => x.slug === slug);
    beadsRef.current = [];
    historyRef.current = [];
    setTypeSlug(slug);
    dataRef.current.typeSlug = slug;
    applyType(slug, typesRef.current);
    setWrist(wristToIndex(t ? t.defaultWristCm || 16 : 16));
    setSel(-1);
    recompute();
    redraw();
  }
  function onWristChange(e: any) {
    setWrist(Number(e.detail.value));
    recompute();
    redraw();
  }
  function onSelectCat(slug: string) {
    setCatSlug(slug);
    refreshShown(slug, materials);
  }

  // ---------- 加珠 ----------
  function addBead(m: Material) {
    if (overflowRef.current) { Taro.showToast({ title: "已串满一圈", icon: "none" }); return; }
    const b = materialToBead(m);
    const next = beadsRef.current.slice();
    const sel = selectedRef.current;
    if (sel >= 0) next.splice(sel + 1, 0, b); else next.push(b);
    commit(next);
    recompute();
    redraw();
    if (bcRef.current) bcRef.current.popBead(sel >= 0 ? sel + 1 : next.length - 1);
  }
  function removeSelected() {
    const sel = selectedRef.current;
    if (sel < 0) return;
    commit(beadsRef.current.filter((_, i) => i !== sel));
    setSel(-1);
    recompute();
    redraw();
  }
  function moveSelected(dir: number) {
    const sel = selectedRef.current;
    if (sel < 0) return;
    const j = sel + dir;
    if (j < 0 || j >= beadsRef.current.length) return;
    const next = beadsRef.current.slice();
    const tmp = next[sel]; next[sel] = next[j]; next[j] = tmp;
    commit(next);
    setSel(j);
    recompute();
    redraw();
  }
  function duplicateSelected() {
    const sel = selectedRef.current;
    if (sel < 0 || overflowRef.current) return;
    const next = beadsRef.current.slice();
    next.splice(sel + 1, 0, { ...beadsRef.current[sel] });
    commit(next);
    recompute();
    redraw();
  }

  // ---------- canvas 触摸 ----------
  function svgHit(e: any) {
    return bcRef.current ? e.touches[0] : null;
  }
  function onTouchStart(e: any) {
    if (!bcRef.current) return;
    const t = e.touches[0];
    const hit = bcRef.current.hitTest(t.x, t.y);
    draggedRef.current = false;
    if (hit >= 0) {
      commit(beadsRef.current.slice());
      dragIndexRef.current = hit;
      setSel(hit);
      redraw();
    } else {
      dragIndexRef.current = -1;
    }
  }
  function onTouchMove(e: any) {
    if (dragIndexRef.current < 0 || !bcRef.current) return;
    const t = e.touches[0];
    const best = bcRef.current.nearestByAngle(t.x, t.y);
    if (best >= 0 && best !== dragIndexRef.current) {
      const next = beadsRef.current.slice();
      const m = next.splice(dragIndexRef.current, 1)[0];
      next.splice(best, 0, m);
      beadsRef.current = next;
      dragIndexRef.current = best;
      draggedRef.current = true;
      setSel(best);
      recompute();
      redraw();
    }
  }
  function onTouchEnd() {
    if (dragIndexRef.current >= 0) {
      if (!draggedRef.current) { historyRef.current.pop(); recompute(); }
    } else {
      if (selectedRef.current >= 0) { setSel(-1); redraw(); }
    }
    dragIndexRef.current = -1;
    draggedRef.current = false;
  }

  // ---------- 智能搭配 ----------
  function applyGenerated(r: any, budget?: number) {
    if (!r || !r.beads.length) { Taro.showToast({ title: "素材不足，先在后台补充", icon: "none" }); return; }
    commit(r.beads);
    setSel(-1);
    setBudgetOpen(false);
    recompute();
    redraw();
    if (bcRef.current) { bcRef.current.playEnter(true); bcRef.current.playSparkle(); }
    if (budget) {
      Taro.showToast({
        title: r.overBudget ? `预算偏紧，已给最接近的 ¥${r.total.toFixed(0)}` : `已配好 ¥${r.total.toFixed(0)}，预算内`,
        icon: "none",
      });
    }
  }
  function handleRandom() {
    applyGenerated(generateRandom(materials, dataRef.current.baseStyle, curWrist(), dataRef.current.laborCost));
  }
  function doBudget() {
    const b = Number(budgetVal);
    if (!b || b <= 0) return;
    applyGenerated(generateRandom(materials, dataRef.current.baseStyle, curWrist(), dataRef.current.laborCost, b), b);
  }

  // ---------- 生成方案卡 ----------
  function openSheet() {
    if (!fitOkRef.current || !beadsRef.current.length) return;
    const grouped = groupBeads(beadsRef.current).map((g: any) => ({
      name: g.bead.name, diameterMm: g.bead.diameterMm, count: g.count,
      sub: (g.bead.price * g.count).toFixed(0), imageUrl: g.bead.imageUrl,
      colorA: g.bead.colorA, colorB: g.bead.colorB,
    }));
    const palette: string[] = [];
    grouped.forEach((g: any) => { if (palette.indexOf(g.colorB) < 0 && palette.length < 8) palette.push(g.colorB); });
    const t = typesRef.current.find((x) => x.slug === dataRef.current.typeSlug);
    const name = NAME_POOL[(beadsRef.current.length * 7 + grouped.length * 3) % NAME_POOL.length];
    const layout = layoutRef.current;
    const ft = dataRef.current.baseStyle === "beads"
      ? `${layout.fitMinCm.toFixed(1)} – ${layout.fitMaxCm.toFixed(1)} cm`
      : `${curWrist().toFixed(1)} cm`;
    setSheet({
      grouped, palette, name, total: displayTotalRef.current, fitText: ft,
      typeName: t ? t.name : "", laborCost: dataRef.current.laborCost,
    });
    setSheetOpen(true);
    Taro.nextTick(() => {
      Taro.createSelectorQuery().select("#sheetPlate").fields({ node: true, size: true }).exec((res: any) => {
        if (!res[0]) return;
        const node = res[0].node;
        sheetBcRef.current = new BeadCanvas({
          canvas: node, ctx: node.getContext("2d"), size: res[0].width, dpr: Taro.getSystemInfoSync().pixelRatio,
        });
        sheetBcRef.current.setData({
          beads: beadsRef.current, wristCm: curWrist(), baseStyle: dataRef.current.baseStyle, showPlate: false,
        });
        sheetBcRef.current.playEnter(true);
        sheetBcRef.current.playSparkle();
      });
    });
  }
  function onSheetName(e: any) { setSheet({ ...sheet, name: e.detail.value }); }
  function onSheetFocus(e: any) {
    const h = (e.detail && e.detail.height) || 260;
    setSheetShift(Math.min(Math.round(h * 0.55), 240));
  }
  function onSheetBlur() { setSheetShift(0); }
  function closeSheet() { setSheetOpen(false); setSheetShift(0); }
  function saveDesign() {
    if (!sheet || !sheet.name) { Taro.showToast({ title: "起个名字吧", icon: "none" }); return; }
    const t = typesRef.current.find((x) => x.slug === dataRef.current.typeSlug);
    Taro.showLoading({ title: "保存中" });
    api.saveDesign({
      name: sheet.name, wristCm: curWrist(), beads: beadsRef.current, totalPrice: sheet.total,
      productTypeSlug: dataRef.current.typeSlug, productTypeName: t ? t.name : "", laborCost: dataRef.current.laborCost,
    }).then((d) => {
      Taro.hideLoading();
      setSheetOpen(false);
      Taro.navigateTo({ url: "/pages/design-detail/index?id=" + d.documentId });
    }).catch(() => { Taro.hideLoading(); Taro.showToast({ title: "保存失败", icon: "none" }); });
  }

  if (loading) return <View className="loading">素材准备中 ···</View>;
  if (error) return <View className="empty">{error}</View>;

  return (
    <View className="workshop" style={{ minHeight: pageMinHeight + "px" }}>
      <View className="brand">BEAD LAB · 串物研究所</View>

      <View className="type-tabs">
        {types.map((t) => (
          <View key={t.slug} className={`type-tab ${t.slug === typeSlug ? "active" : ""}`} onClick={() => onSelectType(t.slug)}>
            {t.name}
          </View>
        ))}
      </View>

      <View className="fitline">
        <Text>WRIST · 手围</Text>
        <Picker mode="selector" range={WRIST_LABELS} value={wristIndex} onChange={onWristChange}>
          <Text className="wrist-pick">{WRIST_LABELS[wristIndex]} ▾</Text>
        </Picker>
        <Text className="wrist-help" onClick={() => setWristGuideOpen(true)}>如何测量?</Text>
        {fitText ? <Text className={fitClass}> · {fitText}</Text> : null}
      </View>

      {beadCount === 0 && <View className="empty-hint">点下方素材开始 · 或试试 ✨ 随心一串 / 按预算配</View>}

      <View className="plate-wrap">
        <Canvas
          type="2d"
          id="plate"
          className="plate-canvas"
          style={{ width: canvasSize + "px", height: canvasSize + "px" }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          disableScroll
        />
        {selected >= 0 && (
          <View className="bead-toolbar" onClick={(e) => e.stopPropagation()}>
            <Text onClick={() => moveSelected(-1)}>← 前移</Text>
            <Text onClick={duplicateSelected}>+1 同款</Text>
            <Text onClick={removeSelected}>移除</Text>
            <Text onClick={() => moveSelected(1)}>后移 →</Text>
          </View>
        )}
      </View>

      <View className="row gen-row">
        <View className="btn magic" onClick={handleRandom}>✨ 随心一串</View>
        <View className="budget-anchor">
          <View className="btn" onClick={() => setBudgetOpen(!budgetOpen)}>按预算配</View>
          {budgetOpen && (
            <View className="budget-pop" onClick={(e) => e.stopPropagation()}>
              <Input className="field" type="number" placeholder="输入预算（元）" value={budgetVal}
                onInput={(e) => setBudgetVal(e.detail.value)} />
              <View className="budget-chips">
                {[108, 168, 268, 388].map((v) => (
                  <View key={v} onClick={() => setBudgetVal(String(v))}>¥{v}</View>
                ))}
              </View>
              <View className="btn primary block" onClick={doBudget}>生成搭配</View>
            </View>
          )}
        </View>
      </View>

      <View className="row action-row">
        <View className="price-pill">¥ <Text className="price-num">{displayTotal}</Text>
          {laborCost > 0 && beadCount > 0 ? <Text className="labor"> (含工费 {laborCost})</Text> : null}
        </View>
        <View className={`btn ghost sm ${canHistory ? "" : "disabled"}`} onClick={undo}>↩ 撤销</View>
        <View className={`btn ghost sm ${beadCount ? "" : "disabled"}`} onClick={clearAll}>清空</View>
        <View className={`btn primary ${canGenerate ? "breathe" : "disabled"}`} onClick={openSheet}>生成方案</View>
      </View>

      <View className="drawer">
        <View className="cat-tabs">
          {cats.map((c) => (
            <View key={c.slug} className={`cat-tab ${c.slug === catSlug ? "active" : ""}`} onClick={() => onSelectCat(c.slug)}>
              {c.name}
            </View>
          ))}
        </View>
        <ScrollView scrollX showScrollbar={false} enhanced className="mat-row" enableFlex>
          {shownMaterials.length === 0 && <View className="mat-empty">该分类暂无素材</View>}
          {shownMaterials.map((m) => (
            <View key={m.documentId} className="mat-card" onClick={() => addBead(m)}>
              <Text className="m-price">¥{m.price}</Text>
              {m.hot && <Text className="m-hot">热销</Text>}
              <View className="m-info" onClick={(e) => { e.stopPropagation(); setInfoMat(m); }}>i</View>
              {m.imageUrl
                ? <Image className="m-img" src={m.imageUrl} mode="aspectFit" />
                : <View className="m-dot" style={{ background: `radial-gradient(circle at 35% 30%, ${m.colorA}, ${m.colorB})` }} />}
              <Text className="m-name">{m.name}</Text>
              <Text className="m-sub">{m.benefit || m.diameterMm + "mm"}</Text>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* 素材寓意卡 */}
      {infoMat && (
        <View className="modal-mask" onClick={() => setInfoMat(null)}>
          <View className="sheet info-sheet" onClick={(e) => e.stopPropagation()}>
            <View className="info-hero">
              {infoMat.imageUrl
                ? <Image className="info-img" src={infoMat.imageUrl} mode="aspectFit" />
                : <View className="info-dot" style={{ background: `radial-gradient(circle at 35% 30%, ${infoMat.colorA}, ${infoMat.colorB})` }} />}
            </View>
            <View className="sheet-h2">{infoMat.name}</View>
            <View className="sheet-sub">{infoMat.diameterMm}mm · {infoMat.category?.name} · ¥{infoMat.price}</View>
            {infoMat.benefit ? <View className="benefit-badge">{infoMat.benefit}</View> : null}
            {infoMat.tags ? (
              <View className="tag-row">
                {infoMat.tags.map((tg) => <Text key={tg} className="meaning-tag">{tg}</Text>)}
              </View>
            ) : null}
            {infoMat.meaning ? <View className="meaning-text">{infoMat.meaning}</View> : null}
            <View className="sheet-actions">
              <View className="btn ghost" onClick={() => setInfoMat(null)}>关闭</View>
              <View className="btn primary" onClick={() => { const m = infoMat; setInfoMat(null); addBead(m); }}>加入设计</View>
            </View>
          </View>
        </View>
      )}

      {/* 手围引导 */}
      {wristGuideOpen && (
        <View className="modal-mask" onClick={() => setWristGuideOpen(false)}>
          <View className="sheet" onClick={(e) => e.stopPropagation()}>
            <View className="sheet-h2">如 何 测 量 手 围</View>
            <View className="sheet-sub">WRIST SIZE GUIDE</View>
            <View className="guide-step"><Text className="b">软尺法</Text>：贴皮肤绕手腕骨头下方最细处一圈，读数即手围。</View>
            <View className="guide-step"><Text className="b">纸条法</Text>：纸条绕一圈做记号，摊平用直尺量记号间长度。</View>
            <View className="size-table">
              <View className="st-head"><Text>手围(cm)</Text><Text>建议周长</Text><Text>适合</Text></View>
              {SIZE_ROWS.map((r, i) => (
                <View key={i} className="st-row"><Text>{r[0]}</Text><Text>{r[1]} cm</Text><Text>{r[2]}</Text></View>
              ))}
            </View>
            <View className="guide-tip">💡 水晶弹力线建议比手围多留约 1cm 松量（系统已自动计算）；编绳可调节，链条带延长链。</View>
            <View className="sheet-actions"><View className="btn primary block" onClick={() => setWristGuideOpen(false)}>知道了</View></View>
          </View>
        </View>
      )}

      {/* 生成方案卡 */}
      {sheetOpen && sheet && (
        <View className="modal-mask" onClick={closeSheet}>
          <View className="sheet-shift" style={{ transform: `translateY(-${sheetShift}px)` }} onClick={(e) => e.stopPropagation()}>
            <View className="sheet">
              <View className="sheet-h2">设 计 方 案</View>
              <View className="sheet-sub">DESIGN SHEET · {sheet.typeName} · 适配 {sheet.fitText}</View>
              <Canvas type="2d" id="sheetPlate" className="sheet-canvas" style={{ width: sheetCanvasSize + "px", height: sheetCanvasSize + "px" }} />
              <View className="palette">
                {sheet.palette.map((c: string) => <View key={c} className="pal-dot" style={{ background: c }} />)}
              </View>
              <View className="struct">
                <View className="struct-head">STRUCTURE · 组成材料</View>
                {sheet.grouped.map((g: any) => (
                  <View key={g.name} className="struct-row">
                    {g.imageUrl
                      ? <Image className="s-img" src={g.imageUrl} mode="aspectFit" />
                      : <View className="s-dot" style={{ background: `radial-gradient(circle at 35% 30%, ${g.colorA}, ${g.colorB})` }} />}
                    <Text className="s-name">{g.name}</Text>
                    <Text className="s-meta">{g.diameterMm}mm ×{g.count}</Text>
                    <Text className="s-meta">¥{g.sub}</Text>
                  </View>
                ))}
                {sheet.laborCost > 0 && (
                  <View className="struct-row"><Text className="s-name soft">制作工费（{sheet.typeName}）</Text><Text className="s-meta">¥{sheet.laborCost}</Text></View>
                )}
              </View>
              <View className="total-line"><Text>合计</Text><Text className="total-num">¥ {sheet.total}</Text></View>
              <Input className="field" placeholder="给这条手链起个名字" value={sheet.name} maxlength={12}
                onInput={onSheetName} onFocus={onSheetFocus} onBlur={onSheetBlur} adjustPosition={false} />
              <View className="sheet-actions">
                <View className="btn ghost" onClick={closeSheet}>返回修改</View>
                <View className="btn primary" onClick={saveDesign}>保存方案</View>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
