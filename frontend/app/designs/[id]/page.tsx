"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createOrder, fetchDesign } from "@/lib/api";
import type { Design } from "@/lib/types";
import { RingPreview, BeadThumb } from "@/components/RingPreview";
import { groupBeads } from "@/components/DesignSheet";
import { baseStyleFromSlug } from "@/lib/baseStyle";
import { ShareSheet } from "@/components/ShareSheet";

export default function DesignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [design, setDesign] = useState<Design | null>(null);
  const [err, setErr] = useState(false);
  const [wristCm, setWristCm] = useState(16);
  const [ordering, setOrdering] = useState(false);
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderErr, setOrderErr] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    fetchDesign(id)
      .then((d) => {
        setDesign(d);
        setWristCm(Number(d.wristCm));
      })
      .catch(() => setErr(true));
  }, [id]);

  const grouped = useMemo(
    () => (design ? groupBeads(design.beads) : []),
    [design]
  );

  if (err) return <div className="empty">方案不存在或后台未启动</div>;
  if (!design) return <div className="loading">加载中 ···</div>;

  const baseStyle = baseStyleFromSlug(design.productTypeSlug);
  const beadsPrice = design.beads.reduce((s, b) => s + b.price, 0);
  const total = beadsPrice + Number(design.laborCost || 0);

  async function submitOrder() {
    if (!design || !contact.trim() || submitting) return;
    setSubmitting(true);
    setOrderErr(null);
    try {
      await createOrder({
        designName: design.name,
        beads: design.beads,
        wristCm,
        totalPrice: total,
        contact: contact.trim(),
        note: note.trim() || undefined,
        productTypeName: design.productTypeName,
      });
      router.push("/orders");
    } catch {
      setOrderErr("下单失败，请稍后再试");
      setSubmitting(false);
    }
  }

  return (
    <div className="detail-wrap">
      <div className="detail-plate">
        <RingPreview
          beads={design.beads}
          wristCm={wristCm}
          baseStyle={baseStyle}
          idPrefix="dd"
        />
      </div>

      <div className="detail-title">{design.name}</div>
      <div className="detail-sub">
        DESIGN DETAIL · {design.productTypeName} · ¥ {total.toFixed(0)}
      </div>

      <div className="wrist-slider">
        <input
          type="range"
          min={13}
          max={20}
          step={0.5}
          value={wristCm}
          onChange={(e) => setWristCm(Number(e.target.value))}
        />
        <div className="wrist-labels">
          <span>13 cm</span>
          <span>定制手围：{wristCm.toFixed(1)} cm</span>
          <span>20 cm</span>
        </div>
      </div>

      <div className="struct">
        <div className="struct-head">STRUCTURE · 组成材料</div>
        {grouped.map((g) => (
          <div className="struct-row" key={g.bead.materialDocId}>
            <BeadThumb bead={g.bead} size={30} uid={`dd-${g.bead.materialDocId}`} />
            <span className="s-name">{g.bead.name}</span>
            <span className="s-meta">{g.bead.diameterMm}mm</span>
            <span className="s-meta">×{g.count}</span>
            <span className="s-meta">¥{(g.bead.price * g.count).toFixed(0)}</span>
          </div>
        ))}
        {Number(design.laborCost) > 0 && (
          <div className="struct-row">
            <span className="s-name" style={{ color: "var(--ink-soft)" }}>
              制作工费
            </span>
            <span className="s-meta">¥{Number(design.laborCost).toFixed(0)}</span>
          </div>
        )}
      </div>

      <div className="total-line">
        <span>合计</span>
        <b>¥ {total.toFixed(0)}</b>
      </div>

      {!ordering ? (
        <div className="sheet-actions">
          <button className="btn ghost" onClick={() => setShareOpen(true)}>
            分享卡片
          </button>
          <button className="btn primary" onClick={() => setOrdering(true)}>
            按此方案下单
          </button>
        </div>
      ) : (
        <div className="sheet" style={{ padding: "14px 0 0", background: "transparent" }}>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="联系方式（手机 / 微信）"
            maxLength={40}
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注（可选）"
            rows={2}
            maxLength={200}
          />
          {orderErr && (
            <div style={{ color: "var(--danger)", fontSize: 12, marginTop: 6 }}>
              {orderErr}
            </div>
          )}
          <div className="sheet-actions">
            <button className="btn ghost" onClick={() => setOrdering(false)}>
              取消
            </button>
            <button
              className="btn primary"
              disabled={!contact.trim() || submitting}
              onClick={submitOrder}
            >
              {submitting ? "提交中…" : "提交订单"}
            </button>
          </div>
        </div>
      )}

      {shareOpen && (
        <ShareSheet design={design} onClose={() => setShareOpen(false)} />
      )}
    </div>
  );
}
