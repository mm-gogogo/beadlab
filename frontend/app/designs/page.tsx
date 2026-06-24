"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchDesigns } from "@/lib/api";
import type { Design } from "@/lib/types";
import { RingPreview } from "@/components/RingPreview";
import { baseStyleFromSlug } from "@/lib/baseStyle";
import { EmptyState } from "@/components/EmptyState";

export default function DesignsPage() {
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    fetchDesigns()
      .then(setDesigns)
      .catch(() => setErr(true));
  }, []);

  if (err) return <div className="empty">方案加载失败，请确认后台已启动</div>;
  if (!designs)
    return (
      <div className="page-pad">
        <div className="page-title">MY DESIGNS · 我的方案</div>
        <div className="design-grid">
          {[0, 1, 2, 3].map((i) => (
            <div className="design-card skeleton-card" key={i}>
              <div className="sk sk-ring" style={{ width: "100%", aspectRatio: "1" }} />
              <div className="sk sk-line" />
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <div className="page-pad">
      <div className="page-title">MY DESIGNS · 我的方案</div>
      {designs.length === 0 ? (
        <EmptyState
          title="还没有方案"
          desc="去工坊亲手串一条，或从灵感广场挑个喜欢的改款"
          actions={[
            { label: "去工坊", href: "/", primary: true },
            { label: "逛灵感", href: "/inspiration" },
          ]}
        />
      ) : (
        <div className="design-grid">
          {designs.map((d) => (
            <Link
              href={`/designs/${d.documentId}`}
              className="design-card"
              key={d.documentId}
            >
              <RingPreview
                beads={d.beads}
                wristCm={d.wristCm}
                baseStyle={baseStyleFromSlug(d.productTypeSlug)}
                idPrefix={`dl-${d.documentId}`}
              />
              <div className="d-name">{d.name}</div>
              <div className="d-meta">
                {d.productTypeName} · ¥{Number(d.totalPrice).toFixed(0)}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
