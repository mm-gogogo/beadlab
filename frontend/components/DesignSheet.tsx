"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveDesign } from "@/lib/api";
import type { DesignBead, ProductType } from "@/lib/types";
import { RingPreview, BeadThumb } from "./RingPreview";

/** 把珠序列按素材聚合成材料清单 */
export function groupBeads(beads: DesignBead[]) {
  const map = new Map<string, { bead: DesignBead; count: number }>();
  for (const b of beads) {
    const key = b.materialDocId;
    const cur = map.get(key);
    if (cur) cur.count += 1;
    else map.set(key, { bead: b, count: 1 });
  }
  return [...map.values()];
}

const NAME_POOL = [
  "墨居仁", "山月白", "栖云", "枕流", "拾穗", "暮山紫",
  "青梧", "雪满杯", "拙石", "鹿鸣", "霜序", "渡口",
];

export function DesignSheet({
  beads,
  wristCm,
  productType,
  total,
  fitText,
  onClose,
}: {
  beads: DesignBead[];
  wristCm: number;
  productType: ProductType;
  total: number;
  fitText: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const grouped = useMemo(() => groupBeads(beads), [beads]);
  const palette = useMemo(
    () => [...new Set(grouped.map((g) => g.bead.colorB))].slice(0, 8),
    [grouped]
  );
  const [name, setName] = useState(
    () => NAME_POOL[(beads.length * 7 + grouped.length * 3) % NAME_POOL.length]
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sheetSparkle, setSheetSparkle] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setSheetSparkle(false), 2200);
    return () => clearTimeout(t);
  }, []);

  async function handleSave() {
    if (!name.trim() || saving) return;
    setSaving(true);
    setErr(null);
    try {
      const d = await saveDesign({
        name: name.trim(),
        wristCm,
        beads,
        totalPrice: total,
        productTypeSlug: productType.slug,
        productTypeName: productType.name,
        laborCost: productType.laborCost,
      });
      router.push(`/designs/${d.documentId}`);
    } catch {
      setErr("保存失败，请确认后台服务已启动");
      setSaving(false);
    }
  }

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>设 计 方 案</h2>
        <div className="sub">
          DESIGN SHEET · {productType.name} · 适配手围 {fitText}
        </div>

        <RingPreview
          beads={beads}
          wristCm={wristCm}
          baseStyle={productType.baseStyle}
          showPlate={false}
          idPrefix="sheet"
          animate
          stagger
          sparkle={sheetSparkle}
        />

        <div className="palette">
          {palette.map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
        </div>

        <div className="struct">
          <div className="struct-head">STRUCTURE · 组成材料</div>
          {grouped.map((g, gi) => (
            <div
              className="struct-row cascade"
              style={{ "--row": gi } as React.CSSProperties}
              key={g.bead.materialDocId}
            >
              <BeadThumb
                bead={g.bead}
                size={30}
                uid={`st-${g.bead.materialDocId}`}
              />
              <span className="s-name">{g.bead.name}</span>
              <span className="s-meta">{g.bead.diameterMm}mm</span>
              <span className="s-meta">×{g.count}</span>
              <span className="s-meta">¥{(g.bead.price * g.count).toFixed(0)}</span>
            </div>
          ))}
          {productType.laborCost > 0 && (
            <div className="struct-row">
              <span className="s-name" style={{ color: "var(--ink-soft)" }}>
                制作工费（{productType.name}）
              </span>
              <span className="s-meta">¥{productType.laborCost}</span>
            </div>
          )}
        </div>

        <div className="total-line">
          <span>合计</span>
          <b>¥ {total.toFixed(0)}</b>
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="给这条手链起个名字"
          maxLength={12}
        />
        {err && (
          <div style={{ color: "var(--danger)", fontSize: 12, marginTop: 6 }}>
            {err}
          </div>
        )}

        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>
            返回修改
          </button>
          <button className="btn primary" onClick={handleSave} disabled={saving}>
            {saving ? "保存中…" : "保存方案"}
          </button>
        </div>
      </div>
    </div>
  );
}
