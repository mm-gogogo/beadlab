"use client";

import type { Material } from "@/lib/types";
import { materialToBead } from "@/lib/bead";
import { BeadThumb } from "./RingPreview";

/** 素材寓意/功效卡片：种草 + 一键加入设计 */
export function MaterialInfoSheet({
  material,
  onAdd,
  onClose,
}: {
  material: Material;
  onAdd: (m: Material) => void;
  onClose: () => void;
}) {
  const tags = material.tags || [];
  return (
    <div className="modal-mask" onClick={onClose}>
      <div
        className="sheet info-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 360 }}
      >
        <div className="info-hero">
          <BeadThumb
            bead={materialToBead(material)}
            size={96}
            uid={`info-${material.documentId}`}
          />
        </div>
        <h2 style={{ marginTop: 4 }}>{material.name}</h2>
        <div className="sub">
          {material.diameterMm}mm · {material.category?.name || "素材"} · ¥
          {material.price}
        </div>

        {material.benefit && <div className="benefit-badge">{material.benefit}</div>}

        {tags.length > 0 && (
          <div className="tag-row">
            {tags.map((t) => (
              <span className="meaning-tag" key={t}>
                {t}
              </span>
            ))}
          </div>
        )}

        {material.meaning && <p className="meaning-text">{material.meaning}</p>}

        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>
            关闭
          </button>
          <button
            className="btn primary"
            onClick={() => {
              onAdd(material);
              onClose();
            }}
          >
            加入设计
          </button>
        </div>
      </div>
    </div>
  );
}
