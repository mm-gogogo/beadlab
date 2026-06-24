import React from "react";
import type { DesignBead } from "@/lib/types";

/**
 * 程序化绘制一颗珠子（SVG）。
 * 用 radial 渐变 + 高光模拟水晶/金属/磨砂质感；后台只需配两个颜色和质感枚举。
 * 若素材带实拍图 imageUrl，则用圆形裁切贴图。
 */
export function Bead({
  bead,
  cx,
  cy,
  r,
  angleDeg = 0,
  uid,
  selected = false,
}: {
  bead: DesignBead;
  cx: number;
  cy: number;
  r: number;
  angleDeg?: number;
  uid: string;
  selected?: boolean;
}) {
  const gid = `g-${uid}`;
  const transform = `rotate(${angleDeg} ${cx} ${cy})`;

  // 实拍图素材：照片本身是透明底的真实珠子，直接贴图（不走形状裁切）。
  // 照片中珠体约占画幅 85%，放大补偿使视觉尺寸≈珠径。
  if (bead.imageUrl) {
    const s = r * 2.35;
    return (
      <g>
        {selected && (
          <>
            <circle
              cx={cx}
              cy={cy}
              r={r + 5}
              fill="none"
              stroke="rgba(233,205,143,0.55)"
              strokeWidth={6}
              className="sel-ring"
              style={{ animationDelay: "-0.8s" }}
            />
            <circle
              cx={cx}
              cy={cy}
              r={r + 4}
              fill="none"
              stroke="#44584a"
              strokeWidth={2}
              strokeDasharray="6 5"
              className="sel-ring"
            />
          </>
        )}
        <image
          href={bead.imageUrl}
          x={cx - s / 2}
          y={cy - s / 2}
          width={s}
          height={s}
          transform={transform}
          preserveAspectRatio="xMidYMid meet"
        />
      </g>
    );
  }

  const gradient =
    bead.finish === "metal" ? (
      <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
        <stop offset="35%" stopColor={bead.colorA} />
        <stop offset="70%" stopColor={bead.colorB} />
        <stop offset="100%" stopColor={bead.colorA} />
      </linearGradient>
    ) : (
      <radialGradient id={gid} cx="0.35" cy="0.3" r="0.9">
        <stop
          offset="0%"
          stopColor={bead.finish === "clear" ? "#ffffff" : bead.colorA}
          stopOpacity={bead.finish === "clear" ? 0.95 : 1}
        />
        <stop offset="45%" stopColor={bead.colorA} />
        <stop offset="100%" stopColor={bead.colorB} />
      </radialGradient>
    );

  let shapeEl: React.ReactElement;
  const common = {
    fill: `url(#${gid})`,
    stroke: "rgba(60,50,40,0.18)",
    strokeWidth: r * 0.04,
  };

  switch (bead.shape) {
    case "square": {
      const s = r * 1.7;
      shapeEl = (
        <rect
          x={cx - s / 2}
          y={cy - s / 2}
          width={s}
          height={s}
          rx={s * 0.18}
          transform={transform}
          {...common}
        />
      );
      break;
    }
    case "barrel": {
      shapeEl = (
        <rect
          x={cx - r * 0.62}
          y={cy - r}
          width={r * 1.24}
          height={r * 2}
          rx={r * 0.5}
          transform={transform}
          {...common}
        />
      );
      break;
    }
    case "rondelle": {
      // 隔片：扁圆
      shapeEl = (
        <ellipse
          cx={cx}
          cy={cy}
          rx={r}
          ry={r * 0.45}
          transform={transform}
          {...common}
        />
      );
      break;
    }
    case "drop": {
      shapeEl = (
        <path
          d={`M ${cx} ${cy - r * 1.1}
              C ${cx + r * 0.95} ${cy - r * 0.2}, ${cx + r * 0.8} ${cy + r * 0.9}, ${cx} ${cy + r}
              C ${cx - r * 0.8} ${cy + r * 0.9}, ${cx - r * 0.95} ${cy - r * 0.2}, ${cx} ${cy - r * 1.1} Z`}
          transform={transform}
          {...common}
        />
      );
      break;
    }
    case "charm": {
      // 吊饰：小环 + 主体
      shapeEl = (
        <g transform={transform}>
          <circle
            cx={cx}
            cy={cy - r * 0.95}
            r={r * 0.28}
            fill="none"
            stroke="#9a8f7d"
            strokeWidth={r * 0.12}
          />
          <ellipse cx={cx} cy={cy + r * 0.18} rx={r * 0.78} ry={r} {...common} />
        </g>
      );
      break;
    }
    default:
      shapeEl = <circle cx={cx} cy={cy} r={r} {...common} />;
  }

  return (
    <g>
      <defs>{gradient}</defs>
      {selected && (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={r + 5}
            fill="none"
            stroke="rgba(233,205,143,0.55)"
            strokeWidth={6}
            className="sel-ring"
            style={{ animationDelay: "-0.8s" }}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r + 4}
            fill="none"
            stroke="#44584a"
            strokeWidth={2}
            strokeDasharray="6 5"
            className="sel-ring"
          />
        </>
      )}
      {shapeEl}
      {/* 高光 */}
      {bead.shape !== "charm" && bead.finish !== "matte" && (
        <ellipse
          cx={cx - r * 0.3}
          cy={cy - r * 0.38}
          rx={r * 0.26}
          ry={r * 0.16}
          fill="#ffffff"
          opacity={bead.finish === "metal" ? 0.75 : 0.55}
          transform={`rotate(-30 ${cx - r * 0.3} ${cy - r * 0.38})`}
        />
      )}
    </g>
  );
}
