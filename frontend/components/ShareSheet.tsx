"use client";

import { useMemo, useState } from "react";
import type { Design } from "@/lib/types";
import { RingPreview } from "./RingPreview";
import { baseStyleFromSlug } from "@/lib/baseStyle";
import { downloadShareCard } from "@/lib/shareCard";

export function ShareSheet({
  design,
  onClose,
}: {
  design: Design;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [tip, setTip] = useState<string | null>(null);
  const baseStyle = baseStyleFromSlug(design.productTypeSlug);
  const matNames = useMemo(
    () => [...new Set(design.beads.map((b) => b.name.split(" ")[0]))].slice(0, 5),
    [design.beads]
  );

  async function save() {
    if (busy) return;
    setBusy(true);
    setTip(null);
    try {
      await downloadShareCard(design);
      setTip("已保存到下载，分享给朋友吧 ✨");
    } catch {
      setTip("保存失败，可直接截图此卡片分享");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setTip("链接已复制");
    } catch {
      setTip("复制失败，请手动复制地址栏链接");
    }
  }

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 360 }}>
        <div className="share-card">
          <div className="share-brand">BEAD LAB · 串物研究所</div>
          <div className="share-sub">手作水晶 · 为你而选</div>
          <RingPreview
            beads={design.beads}
            wristCm={design.wristCm}
            baseStyle={baseStyle}
            idPrefix="share"
          />
          <div className="share-name">{design.name}</div>
          <div className="share-meta">
            {design.productTypeName} · 手围 {Number(design.wristCm).toFixed(1)}cm · 共{" "}
            {design.beads.length} 颗
          </div>
          {design.tag && <div className="share-tag">{design.tag}</div>}
          <div className="share-mats">选用 · {matNames.join(" · ")}</div>
          <div className="share-divider" />
          <div className="share-price">¥ {Number(design.totalPrice).toFixed(0)}</div>
          <div className="share-slogan">长按识别 · 到店定制同款</div>
        </div>

        {tip && <div className="share-tip">{tip}</div>}

        <div className="sheet-actions">
          <button className="btn ghost" onClick={copyLink}>
            复制链接
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? "生成中…" : "保存图片"}
          </button>
        </div>
        <button className="share-close" onClick={onClose}>
          关闭
        </button>
      </div>
    </div>
  );
}
