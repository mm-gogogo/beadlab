import Taro, { useDidShow } from "@tarojs/taro";
import { useState } from "react";
import { View, Text } from "@tarojs/components";
import { fetchOrders } from "../../utils/api";
import type { Order } from "../../utils/types";
import "./index.css";

const STATUS: Record<string, string> = {
  pending: "待确认",
  confirmed: "制作中",
  shipped: "已发货",
  done: "已完成",
  cancelled: "已取消",
};

function fmt(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => (n < 10 ? "0" + n : "" + n);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function Orders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [error, setError] = useState(false);

  useDidShow(() => {
    fetchOrders()
      .then((list: Order[]) => {
        setOrders(
          (list || []).map((o) => ({
            documentId: o.documentId,
            designName: o.designName,
            productTypeName: o.productTypeName,
            statusText: STATUS[o.orderStatus] || o.orderStatus,
            wristCm: Number(o.wristCm).toFixed(1),
            count: (o.beads || []).length,
            totalPrice: o.totalPrice,
            contact: o.contact,
            note: o.note,
            time: fmt(o.createdAt),
          }))
        );
      })
      .catch(() => setError(true));
  });

  return (
    <View className="page-pad">
      <View className="page-title">ORDERS · 我的订单</View>

      {error && <View className="empty">订单加载失败，请确认后台已启动</View>}
      {!error && !orders && <View className="loading">加载中 ···</View>}

      {orders && orders.length === 0 && (
        <View className="empty-state">
          <View className="empty-title">还没有订单</View>
          <View className="empty-desc">挑一条心仪的方案，下单定制专属手链</View>
          <View className="empty-actions">
            <View className="btn primary sm" onClick={() => Taro.switchTab({ url: "/pages/inspiration/index" })}>逛灵感</View>
            <View className="btn ghost sm" onClick={() => Taro.switchTab({ url: "/pages/workshop/index" })}>去工坊</View>
          </View>
        </View>
      )}

      {orders && orders.length > 0 && orders.map((o) => (
        <View key={o.documentId} className="order-card">
          <View className="o-head">
            <Text className="o-title">{o.designName} · {o.productTypeName}</Text>
            <Text className="status-tag">{o.statusText}</Text>
          </View>
          <View className="o-meta">手围 {o.wristCm} cm · 共 {o.count} 颗 · ¥ {o.totalPrice}</View>
          <View className="o-meta">{o.time} · 联系：{o.contact}{o.note ? ` · 备注：${o.note}` : ""}</View>
        </View>
      ))}
    </View>
  );
}
