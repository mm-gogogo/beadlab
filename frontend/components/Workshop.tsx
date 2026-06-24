"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchCategories,
  fetchMaterials,
  fetchProductTypes,
} from "@/lib/api";
import { layoutRing } from "@/lib/ringLayout";
import { generateRandom, type GenResult } from "@/lib/generator";
import type {
  DesignBead,
  Material,
  MaterialCategory,
  ProductType,
} from "@/lib/types";
import { RingPreview, BeadThumb } from "./RingPreview";
import { DesignSheet } from "./DesignSheet";
import { MaterialInfoSheet } from "./MaterialInfoSheet";
import { WristGuide } from "./WristGuide";
import { materialToBead } from "@/lib/bead";

/** 价格滚动数字 */
function useCountUp(value: number, duration = 550): number {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = value;
    if (from === to) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setDisplay(from + (to - from) * eased);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return display;
}

export function Workshop() {
  const [types, setTypes] = useState<ProductType[]>([]);
  const [cats, setCats] = useState<MaterialCategory[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeSlug, setTypeSlug] = useState<string>("");
  const [catSlug, setCatSlug] = useState<string>("");
  const [wristCm, setWristCm] = useState(16);
  const [beads, setBeads] = useState<DesignBead[]>([]);
  const [selected, setSelected] = useState(-1);
  const [sheetOpen, setSheetOpen] = useState(false);

  // 生成动效
  const [animKey, setAnimKey] = useState(0);
  const [stagger, setStagger] = useState(false);
  const [sparkle, setSparkle] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetVal, setBudgetVal] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [tilt, setTilt] = useState("rotateX(0deg) rotateY(0deg)");
  const [infoMat, setInfoMat] = useState<Material | null>(null);
  const [wristGuideOpen, setWristGuideOpen] = useState(false);
  const [history, setHistory] = useState<DesignBead[][]>([]);
  const [dragIndex, setDragIndex] = useState(-1);
  const plateRef = useRef<HTMLDivElement>(null);
  const draggedRef = useRef(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    Promise.all([fetchProductTypes(), fetchCategories(), fetchMaterials()])
      .then(([t, c, m]) => {
        setTypes(t);
        setCats(c);
        setMaterials(m);
        if (c[0]) setCatSlug(c[0].slug);

        // 灵感广场「套用改款」：优先恢复传入的方案
        let applied = false;
        try {
          const raw = sessionStorage.getItem("beadlab:apply");
          if (raw) {
            sessionStorage.removeItem("beadlab:apply");
            const data = JSON.parse(raw);
            const slug = data.productTypeSlug;
            if (t.some((x) => x.slug === slug)) setTypeSlug(slug);
            else if (t[0]) setTypeSlug(t[0].slug);
            setWristCm(Number(data.wristCm) || 16);
            setBeads(data.beads || []);
            setHistory([]);
            setAnimKey((k) => k + 1);
            setStagger(true);
            setSparkle(true);
            setTimeout(() => setStagger(false), (data.beads?.length || 0) * 45 + 750);
            setTimeout(() => setSparkle(false), 2000);
            applied = true;
          }
        } catch {
          /* ignore */
        }
        if (!applied && t[0]) {
          setTypeSlug(t[0].slug);
          setWristCm(t[0].defaultWristCm || 16);
        }
      })
      .catch(() =>
        setError("素材库加载失败 —— 请确认后台服务 (localhost:41337) 已启动")
      )
      .finally(() => setLoading(false));
  }, []);

  const type = types.find((t) => t.slug === typeSlug);
  const baseStyle = type?.baseStyle || "beads";
  const laborCost = type?.laborCost ?? 0;

  const layout = useMemo(
    () => layoutRing(beads, wristCm, baseStyle, 360),
    [beads, wristCm, baseStyle]
  );

  const beadsPrice = beads.reduce((s, b) => s + b.price, 0);
  const total = beads.length ? beadsPrice + laborCost : 0;
  const displayTotal = useCountUp(total);

  const shownMaterials = materials.filter(
    (m) => m.category?.slug === catSlug
  );

  const overflow = baseStyle === "beads" && layout.fillRatio > 1.06;
  const fitOk =
    baseStyle !== "beads" ||
    (layout.fillRatio >= 0.93 && layout.fillRatio <= 1.06);

  // 记录历史后再改 beads（撤销用）。next 可为数组或基于 prev 的函数。
  function commit(
    next: DesignBead[] | ((prev: DesignBead[]) => DesignBead[])
  ) {
    setHistory((h) => [...h.slice(-49), beads]);
    setBeads(next);
  }

  function undo() {
    if (!history.length) return;
    setBeads(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSelected(-1);
  }

  // 指针在 SVG viewBox(360) 坐标系下的位置
  function svgPoint(e: React.PointerEvent) {
    const svg = plateRef.current?.querySelector("svg");
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 360,
      y: ((e.clientY - r.top) / r.height) * 360,
    };
  }

  function onPlatePointerDown(e: React.PointerEvent) {
    if (!beads.length) return;
    const p = svgPoint(e);
    if (!p) return;
    let hit = -1;
    for (const pl of layout.placed) {
      if (Math.hypot(p.x - pl.cx, p.y - pl.cy) < pl.rPx * 1.5) hit = pl.index;
    }
    if (hit < 0) return;
    setHistory((h) => [...h.slice(-49), beads]); // 拖拽前存档
    setDragIndex(hit);
    setSelected(hit);
    draggedRef.current = false;
    setTilt("rotateX(0deg) rotateY(0deg)");
  }

  function onPlatePointerMove(e: React.PointerEvent) {
    if (dragIndex < 0) return;
    const p = svgPoint(e);
    if (!p) return;
    const pa = Math.atan2(p.y - 180, p.x - 180);
    let best = -1;
    let bestD = Infinity;
    for (const pl of layout.placed) {
      const ba = Math.atan2(pl.cy - 180, pl.cx - 180);
      const d = Math.abs(Math.atan2(Math.sin(pa - ba), Math.cos(pa - ba)));
      if (d < bestD) {
        bestD = d;
        best = pl.index;
      }
    }
    if (best >= 0 && best !== dragIndex) {
      setBeads((prev) => {
        const next = [...prev];
        const [m] = next.splice(dragIndex, 1);
        next.splice(best, 0, m);
        return next;
      });
      setSelected(best);
      setDragIndex(best);
      draggedRef.current = true;
    }
  }

  function onPlatePointerUp() {
    setDragIndex(-1);
  }

  function addBead(m: Material) {
    if (overflow) return;
    const b = materialToBead(m);
    commit((prev) => {
      if (selected >= 0) {
        const next = [...prev];
        next.splice(selected + 1, 0, b);
        return next;
      }
      return [...prev, b];
    });
  }

  function removeSelected() {
    if (selected < 0) return;
    commit((prev) => prev.filter((_, i) => i !== selected));
    setSelected(-1);
  }

  function moveSelected(dir: -1 | 1) {
    if (selected < 0) return;
    const j = selected + dir;
    if (j < 0 || j >= beads.length) return;
    commit((prev) => {
      const next = [...prev];
      [next[selected], next[j]] = [next[j], next[selected]];
      return next;
    });
    setSelected(j);
  }

  function duplicateSelected() {
    if (selected < 0 || overflow) return;
    commit((prev) => {
      const next = [...prev];
      next.splice(selected + 1, 0, { ...prev[selected] });
      return next;
    });
  }

  function applyGenerated(r: GenResult | null, budget?: number) {
    if (!r || !r.beads.length) {
      setToast("素材不足，先在后台补充素材吧");
      return;
    }
    commit(r.beads);
    setSelected(-1);
    setBudgetOpen(false);
    setAnimKey((k) => k + 1);
    setStagger(true);
    setSparkle(true);
    const settle = r.beads.length * 45 + 750;
    setTimeout(() => setStagger(false), settle);
    setTimeout(() => setSparkle(false), settle + 1200);
    if (budget) {
      setToast(
        r.overBudget
          ? `预算 ¥${budget} 略紧，已给出最接近的 ¥${r.total.toFixed(0)}`
          : `已为你配好 ¥${r.total.toFixed(0)} 的一串，预算内`
      );
    }
  }

  function handleRandom() {
    applyGenerated(generateRandom(materials, baseStyle, wristCm, laborCost));
  }

  function handleBudget() {
    const budget = Number(budgetVal);
    if (!budget || budget <= 0) return;
    applyGenerated(
      generateRandom(materials, baseStyle, wristCm, laborCost, budget),
      budget
    );
  }

  if (loading) return <div className="loading">素材准备中 ···</div>;
  if (error) return <div className="empty">{error}</div>;

  return (
    <>
      <div className="type-tabs">
        {types.map((t) => (
          <button
            key={t.slug}
            className={`type-tab ${t.slug === typeSlug ? "active" : ""}`}
            onClick={() => {
              setTypeSlug(t.slug);
              setWristCm(t.defaultWristCm || 16);
              setBeads([]);
              setSelected(-1);
            }}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="fitline">
        WRIST GUIDE · 手围{" "}
        <b>
          <select
            value={wristCm}
            onChange={(e) => setWristCm(Number(e.target.value))}
            style={{
              border: "none",
              background: "transparent",
              fontFamily: "inherit",
              fontSize: 13,
              color: "inherit",
            }}
          >
            {Array.from({ length: 17 }, (_, i) => 12 + i * 0.5).map((v) => (
              <option key={v} value={v}>
                {v.toFixed(1)} cm
              </option>
            ))}
          </select>
        </b>
        <button
          className="wrist-help"
          onClick={() => setWristGuideOpen(true)}
          title="如何测量手围"
        >
          如何测量?
        </button>
        {baseStyle === "beads" && beads.length > 0 && (
          <>
            {" · "}
            {overflow ? (
              <span className="fit-warn">已超长，请移除珠子</span>
            ) : fitOk ? (
              <span className="fit-ok">
                适配手围 {layout.fitMinCm.toFixed(1)}–{layout.fitMaxCm.toFixed(1)} cm
              </span>
            ) : (
              <span>
                已串 {layout.beadLengthCm.toFixed(1)} /{" "}
                {layout.targetCircumferenceCm.toFixed(1)} cm
              </span>
            )}
          </>
        )}
      </div>

      <div
        className="plate-wrap tilt-stage"
        ref={plateRef}
        onClick={() => {
          if (draggedRef.current) {
            draggedRef.current = false;
            return;
          }
          setSelected(-1);
        }}
        onPointerDown={onPlatePointerDown}
        onPointerMove={onPlatePointerMove}
        onPointerUp={onPlatePointerUp}
        onPointerCancel={onPlatePointerUp}
        onMouseMove={(e) => {
          if (dragIndex >= 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width - 0.5;
          const y = (e.clientY - rect.top) / rect.height - 0.5;
          setTilt(
            `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`
          );
        }}
        onMouseLeave={() => setTilt("rotateX(0deg) rotateY(0deg)")}
      >
        <div
          className="tilt-inner"
          style={{ transform: tilt, position: "relative" }}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className="float-dot"
              style={{ "--i": i } as React.CSSProperties}
            />
          ))}
          <RingPreview
            key={typeSlug}
            beads={beads}
            wristCm={wristCm}
            baseStyle={baseStyle}
            selectedIndex={selected}
            onBeadClick={(i) => setSelected(i === selected ? -1 : i)}
            centerLabel={beads.length ? undefined : "BEAD LAB"}
            idPrefix="ws"
            animKey={animKey}
            animate
            stagger={stagger}
            sparkle={sparkle}
          />
        </div>
        {selected >= 0 && (
          <div className="bead-toolbar" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => moveSelected(-1)}>← 前移</button>
            <button onClick={duplicateSelected}>+1 同款</button>
            <button onClick={removeSelected}>移除</button>
            <button onClick={() => moveSelected(1)}>后移 →</button>
          </div>
        )}
      </div>

      {!beads.length && (
        <div className="empty-hint">
          点下方素材开始 · 或试试 ✨ 随心一串 / 按预算配
        </div>
      )}

      <div className="workshop-actions" style={{ paddingBottom: 0 }}>
        <button className="btn magic" onClick={handleRandom}>
          ✨ 随心一串
        </button>
        <div style={{ position: "relative" }}>
          <button className="btn" onClick={() => setBudgetOpen((o) => !o)}>
            按预算配
          </button>
          {budgetOpen && (
            <div className="budget-pop" onClick={(e) => e.stopPropagation()}>
              <input
                type="number"
                min={1}
                placeholder="输入预算（元）"
                value={budgetVal}
                onChange={(e) => setBudgetVal(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleBudget()}
                autoFocus
              />
              <div className="budget-chips">
                {[108, 168, 268, 388].map((v) => (
                  <button key={v} onClick={() => setBudgetVal(String(v))}>
                    ¥{v}
                  </button>
                ))}
              </div>
              <button
                className="btn primary"
                style={{ width: "100%" }}
                disabled={!Number(budgetVal)}
                onClick={handleBudget}
              >
                生成搭配
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="workshop-actions">
        <span className="price-pill">
          ¥ <b>{displayTotal.toFixed(0)}</b>
          {laborCost > 0 && beads.length > 0 && (
            <span style={{ fontSize: 10, color: "var(--ink-soft)" }}>
              {" "}
              (含工费 {laborCost})
            </span>
          )}
        </span>
        <button
          className="btn ghost sm"
          disabled={!history.length}
          onClick={undo}
          title="撤销上一步"
        >
          ↩ 撤销
        </button>
        <button
          className="btn ghost sm"
          disabled={!beads.length}
          onClick={() => {
            commit([]);
            setSelected(-1);
          }}
        >
          清空
        </button>
        <button
          className={`btn primary ${beads.length && fitOk ? "breathe" : ""}`}
          disabled={!beads.length || !fitOk}
          onClick={() => setSheetOpen(true)}
        >
          生成方案
        </button>
      </div>

      {toast && <div className="toast">{toast}</div>}

      <div className="drawer">
        <div className="cat-tabs">
          {cats.map((cat) => (
            <button
              key={cat.slug}
              className={cat.slug === catSlug ? "active" : ""}
              onClick={() => setCatSlug(cat.slug)}
            >
              {cat.name}
            </button>
          ))}
        </div>
        <div className="mat-row">
          {shownMaterials.length === 0 && (
            <div style={{ fontSize: 11, color: "var(--ink-soft)", padding: 10 }}>
              该分类暂无素材，可在后台添加
            </div>
          )}
          {shownMaterials.map((m) => (
            <div
              key={m.documentId}
              className="mat-card"
              role="button"
              tabIndex={0}
              onClick={() => addBead(m)}
              onKeyDown={(e) => e.key === "Enter" && addBead(m)}
              title={`点击添加 ${m.name}`}
            >
              <span className="m-price">¥{m.price}</span>
              {m.hot && <span className="m-hot">热销</span>}
              <button
                className="m-info"
                title="查看寓意"
                onClick={(e) => {
                  e.stopPropagation();
                  setInfoMat(m);
                }}
              >
                i
              </button>
              <BeadThumb bead={materialToBead(m)} uid={`mat-${m.documentId}`} />
              <div className="m-name">{m.name}</div>
              <div className="m-size">
                {m.benefit ? m.benefit.split(" · ")[0] : `${m.diameterMm}mm`}
              </div>
            </div>
          ))}
        </div>
      </div>

      {sheetOpen && type && (
        <DesignSheet
          beads={beads}
          wristCm={wristCm}
          productType={type}
          total={total}
          fitText={
            baseStyle === "beads"
              ? `${layout.fitMinCm.toFixed(1)} – ${layout.fitMaxCm.toFixed(1)} cm`
              : `${wristCm.toFixed(1)} cm`
          }
          onClose={() => setSheetOpen(false)}
        />
      )}

      {infoMat && (
        <MaterialInfoSheet
          material={infoMat}
          onAdd={(m) => addBead(m)}
          onClose={() => setInfoMat(null)}
        />
      )}

      {wristGuideOpen && <WristGuide onClose={() => setWristGuideOpen(false)} />}
    </>
  );
}
