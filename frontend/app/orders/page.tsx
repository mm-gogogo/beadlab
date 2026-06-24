"use client";

import { useEffect, useState } from "react";
import { fetchOrders } from "@/lib/api";
import type { Order } from "@/lib/types";
import { EmptyState } from "@/components/EmptyState";

const STATUS_LABEL: Record<string, string> = {
  pending: "待确认",
  confirmed: "制作中",
  shipped: "已发货",
  done: "已完成",
  cancelled: "已取消",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    fetchOrders()
      .then(setOrders)
      .catch(() => setErr(true));
  }, []);

  if (err) return <div className="empty">订单加载失败，请确认后台已启动</div>;
  if (!orders)
    return (
      <div className="page-pad">
        <div className="page-title">ORDERS · 我的订单</div>
        {[0, 1].map((i) => (
          <div className="order-card skeleton-card" key={i}>
            <div className="sk sk-line" style={{ width: "60%" }} />
            <div className="sk sk-line short" />
          </div>
        ))}
      </div>
    );

  return (
    <div className="page-pad">
      <div className="page-title">ORDERS · 我的订单</div>
      {orders.length === 0 ? (
        <EmptyState
          title="还没有订单"
          desc="挑一条心仪的方案，下单定制专属手链"
          actions={[
            { label: "逛灵感", href: "/inspiration", primary: true },
            { label: "去工坊", href: "/" },
          ]}
        />
      ) : (
        orders.map((o) => (
          <div className="order-card" key={o.documentId}>
            <div className="o-head">
              <span>
                {o.designName} · {o.productTypeName}
              </span>
              <span className="status-tag">
                {STATUS_LABEL[o.orderStatus] || o.orderStatus}
              </span>
            </div>
            <div className="o-meta">
              手围 {Number(o.wristCm).toFixed(1)} cm · 共 {o.beads?.length ?? 0} 颗 · ¥{" "}
              {Number(o.totalPrice).toFixed(0)}
              <br />
              {new Date(o.createdAt).toLocaleString("zh-CN")} · 联系：{o.contact}
              {o.note ? ` · 备注：${o.note}` : ""}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
