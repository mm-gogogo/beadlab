import Taro, { useLoad, useDidShow } from "@tarojs/taro";
import { useRef, useState } from "react";
import { View, Text, Canvas } from "@tarojs/components";
import { fetchFeaturedDesigns } from "../../utils/api";
import { baseStyleFromSlug } from "../../utils/bead";
import { BeadCanvas } from "../../utils/beadCanvas";
import { store } from "../../utils/store";
import type { Design } from "../../utils/types";
import "./index.css";

export default function Inspiration() {
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [error, setError] = useState(false);
  const [canvasSize, setCanvasSize] = useState(220);
  const designsRef = useRef<Design[]>([]);
  const animatedRef = useRef(false); // 飞入动画只首次播，避免返回时突兀重播

  useLoad(() => {
    setCanvasSize(Math.round(Taro.getSystemInfoSync().windowWidth * 0.72));
  });

  useDidShow(() => {
    fetchFeaturedDesigns()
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
    const animate = !animatedRef.current;
    animatedRef.current = true;
    list.forEach((d, i) => {
      Taro.createSelectorQuery()
        .select("#c" + i)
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
          if (animate) bc.playEnter(true);
        });
    });
  }

  function applyToWorkshop(d: Design) {
    store.applyDesign = {
      beads: d.beads,
      wristCm: d.wristCm,
      productTypeSlug: d.productTypeSlug,
    };
    Taro.switchTab({ url: "/pages/workshop/index" });
  }
  function goDetail(id: string) {
    Taro.navigateTo({ url: "/pages/design-detail/index?id=" + id });
  }

  return (
    <View className="page-pad">
      <View className="page-title">INSPIRATION · 灵感广场</View>
      <View className="insp-intro">精选搭配 · 一键套用或直接定制，懒人也能戴得高级</View>

      {error && <View className="empty">灵感加载失败，请确认后台已启动</View>}

      {!error && !designs && (
        <View className="insp-list">
          {[0, 1, 2].map((i) => (
            <View key={i} className="insp-card">
              <View className="insp-ring">
                <View className="sk sk-ring" style={{ width: canvasSize + "px", height: canvasSize + "px" }} />
              </View>
              <View className="insp-body">
                <View className="sk sk-line" style={{ width: "42%" }} />
                <View className="sk sk-line" style={{ width: "84%", marginTop: "14px" }} />
              </View>
            </View>
          ))}
        </View>
      )}

      {designs && designs.length === 0 && <View className="empty">暂无精选方案</View>}

      {designs && designs.length > 0 && (
        <View className="insp-list">
          {designs.map((d, index) => (
            <View key={d.documentId} className="insp-card">
              <View className="insp-ring">
                <Canvas type="2d" id={"c" + index} className="insp-canvas" style={{ width: canvasSize + "px", height: canvasSize + "px" }} />
                {d.tag ? <Text className="insp-tag">{d.tag}</Text> : null}
              </View>
              <View className="insp-body">
                <View className="insp-name">{d.name}</View>
                {d.story ? <View className="insp-story">{d.story}</View> : null}
                <View className="insp-foot">
                  <Text className="insp-price">¥{d.totalPrice}</Text>
                  <View className="insp-actions">
                    <View className="btn ghost sm" onClick={() => applyToWorkshop(d)}>套用改款</View>
                    <View className="btn primary sm" onClick={() => goDetail(d.documentId)}>立即定制</View>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
