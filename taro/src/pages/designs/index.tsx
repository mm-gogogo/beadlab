import Taro, { useLoad, useDidShow } from "@tarojs/taro";
import { useRef, useState } from "react";
import { View, Canvas } from "@tarojs/components";
import { fetchDesigns } from "../../utils/api";
import { baseStyleFromSlug } from "../../utils/bead";
import { BeadCanvas } from "../../utils/beadCanvas";
import type { Design } from "../../utils/types";
import "./index.css";

export default function Designs() {
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [error, setError] = useState(false);
  const [canvasSize, setCanvasSize] = useState(150);
  const designsRef = useRef<Design[]>([]);

  useLoad(() => {
    const w = Taro.getSystemInfoSync().windowWidth;
    const px = (rpx: number) => (rpx * w) / 750;
    setCanvasSize(Math.floor((w - px(64) - px(24)) / 2 - px(40)));
  });

  useDidShow(() => {
    fetchDesigns()
      .then((list) => {
        designsRef.current = list || [];
        setDesigns(list || []);
        Taro.nextTick(() => renderCards());
      })
      .catch(() => setError(true));
  });

  function renderCards() {
    const list = designsRef.current;
    const info = Taro.getSystemInfoSync();
    list.forEach((d, i) => {
      Taro.createSelectorQuery()
        .select("#d" + i)
        .fields({ node: true, size: true })
        .exec((res: any) => {
          if (!res[0]) return;
          const node = res[0].node;
          const bc = new BeadCanvas({
            canvas: node,
            ctx: node.getContext("2d"),
            size: res[0].width,
            dpr: info.pixelRatio,
          });
          bc.setData({
            beads: d.beads,
            wristCm: d.wristCm,
            baseStyle: baseStyleFromSlug(d.productTypeSlug),
            showPlate: true,
          });
        });
    });
  }

  function goDetail(id: string) {
    Taro.navigateTo({ url: "/pages/design-detail/index?id=" + id });
  }
  function goWorkshop() { Taro.switchTab({ url: "/pages/workshop/index" }); }
  function goInspiration() { Taro.switchTab({ url: "/pages/inspiration/index" }); }

  return (
    <View className="page-pad">
      <View className="page-title">MY DESIGNS · 我的方案</View>

      {error && <View className="empty">方案加载失败，请确认后台已启动</View>}

      {!error && !designs && (
        <View className="design-grid">
          {[0, 1, 2, 3].map((i) => (
            <View key={i} className="design-card">
              <View className="sk sk-ring" style={{ width: canvasSize + "px", height: canvasSize + "px", borderRadius: "12px" }} />
              <View className="sk sk-line" style={{ marginTop: "12px" }} />
            </View>
          ))}
        </View>
      )}

      {designs && designs.length === 0 && (
        <View className="empty-state">
          <View className="empty-title">还没有方案</View>
          <View className="empty-desc">去工坊亲手串一条，或从灵感广场挑个改款</View>
          <View className="empty-actions">
            <View className="btn primary sm" onClick={goWorkshop}>去工坊</View>
            <View className="btn ghost sm" onClick={goInspiration}>逛灵感</View>
          </View>
        </View>
      )}

      {designs && designs.length > 0 && (
        <View className="design-grid">
          {designs.map((d, index) => (
            <View key={d.documentId} className="design-card" onClick={() => goDetail(d.documentId)}>
              <Canvas type="2d" id={"d" + index} className="design-canvas" style={{ width: canvasSize + "px", height: canvasSize + "px" }} />
              <View className="d-name">{d.name}</View>
              <View className="d-meta">{d.productTypeName} · ¥{d.totalPrice}</View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
