"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchFeaturedDesigns } from "@/lib/api";
import type { Design } from "@/lib/types";
import { RingPreview } from "@/components/RingPreview";
import { baseStyleFromSlug } from "@/lib/baseStyle";

export default function InspirationPage() {
  const router = useRouter();
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    fetchFeaturedDesigns()
      .then(setDesigns)
      .catch(() => setErr(true));
  }, []);

  function applyToWorkshop(d: Design) {
    sessionStorage.setItem(
      "beadlab:apply",
      JSON.stringify({
        beads: d.beads,
        wristCm: d.wristCm,
        productTypeSlug: d.productTypeSlug,
      })
    );
    router.push("/");
  }

  if (err) return <div className="empty">灵感加载失败，请确认后台已启动</div>;
  if (!designs)
    return (
      <div className="page-pad">
        <div className="page-title">INSPIRATION · 灵感广场</div>
        <div className="insp-list">
          {[0, 1, 2].map((i) => (
            <div className="insp-card skeleton-card" key={i}>
              <div className="sk sk-ring" />
              <div className="sk sk-line" />
              <div className="sk sk-line short" />
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <div className="page-pad">
      <div className="page-title">INSPIRATION · 灵感广场</div>
      <p className="insp-intro">精选搭配 · 一键套用或直接定制，懒人也能戴得高级</p>

      {designs.length === 0 ? (
        <div className="empty">暂无精选方案，可在后台标记 featured</div>
      ) : (
        <div className="insp-list">
          {designs.map((d) => (
            <div className="insp-card" key={d.documentId}>
              <div className="insp-ring">
                <RingPreview
                  beads={d.beads}
                  wristCm={d.wristCm}
                  baseStyle={baseStyleFromSlug(d.productTypeSlug)}
                  idPrefix={`insp-${d.documentId}`}
                />
                {d.tag && <span className="insp-tag">{d.tag}</span>}
              </div>
              <div className="insp-body">
                <div className="insp-name">{d.name}</div>
                {d.story && <p className="insp-story">{d.story}</p>}
                <div className="insp-foot">
                  <span className="insp-price">¥{Number(d.totalPrice).toFixed(0)}</span>
                  <div className="insp-actions">
                    <button className="btn ghost sm" onClick={() => applyToWorkshop(d)}>
                      套用改款
                    </button>
                    <button
                      className="btn primary sm"
                      onClick={() => router.push(`/designs/${d.documentId}`)}
                    >
                      立即定制
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
