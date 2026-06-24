"use client";

import React from "react";
import { Bead } from "./Bead";
import { layoutRing } from "@/lib/ringLayout";
import type { BaseStyle, DesignBead } from "@/lib/types";

const VIEW = 360;

/**
 * 托盘 + 圆环排珠预览。
 * baseStyle: beads=细绳满珠串；cord=粗编绳，珠簇在正面；chain=金属链。
 */
/** 四角星 path（用于生成时的星光特效） */
function starPath(cx: number, cy: number, s: number): string {
  return `M ${cx} ${cy - s} Q ${cx + s * 0.12} ${cy - s * 0.12} ${cx + s} ${cy}
          Q ${cx + s * 0.12} ${cy + s * 0.12} ${cx} ${cy + s}
          Q ${cx - s * 0.12} ${cy + s * 0.12} ${cx - s} ${cy}
          Q ${cx - s * 0.12} ${cy - s * 0.12} ${cx} ${cy - s} Z`;
}

export function RingPreview({
  beads,
  wristCm,
  baseStyle,
  selectedIndex = -1,
  onBeadClick,
  showPlate = true,
  centerLabel,
  idPrefix = "rp",
  animKey = 0,
  animate = false,
  stagger = false,
  sparkle = false,
}: {
  beads: DesignBead[];
  wristCm: number;
  baseStyle: BaseStyle;
  selectedIndex?: number;
  onBeadClick?: (index: number) => void;
  showPlate?: boolean;
  centerLabel?: string;
  idPrefix?: string;
  /** 变更时整串珠重新弹入 */
  animKey?: number;
  animate?: boolean;
  /** true 时按珠序错峰弹入（随心配/按预算生成后） */
  stagger?: boolean;
  sparkle?: boolean;
}) {
  const layout = layoutRing(beads, wristCm, baseStyle, VIEW);
  const c = VIEW / 2;
  const R = layout.ringRadiusPx;

  return (
    <svg
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      className="plate-svg"
      role="img"
      aria-label="手链预览"
    >
      <defs>
        <radialGradient id={`${idPrefix}-plate`} cx="0.42" cy="0.36" r="0.85">
          <stop offset="0%" stopColor="#fbf8f2" />
          <stop offset="78%" stopColor="#f3eee3" />
          <stop offset="100%" stopColor="#e7e0d0" />
        </radialGradient>
      </defs>

      {showPlate && (
        <>
          <circle cx={c} cy={c + 4} r={VIEW * 0.46} fill="rgba(90,75,50,0.16)" />
          <circle cx={c} cy={c} r={VIEW * 0.46} fill={`url(#${idPrefix}-plate)`} />
          <circle
            cx={c}
            cy={c}
            r={VIEW * 0.38}
            fill="none"
            stroke="rgba(120,105,80,0.12)"
            strokeWidth={1}
          />
        </>
      )}

      {/* 基底：绳 / 链 / 串珠引导线 */}
      {baseStyle === "cord" && (
        <>
          <circle cx={c} cy={c} r={R} fill="none" stroke="#8a6f55" strokeWidth={5} />
          <circle
            cx={c}
            cy={c}
            r={R}
            fill="none"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth={1.6}
            strokeDasharray="3 4"
          />
        </>
      )}
      {baseStyle === "chain" &&
        (() => {
          // 金属链：沿圆环排一串「竖立」椭圆金属环，长轴沿切线（朝向相邻珠子）
          const spacing = 15;
          const n = Math.max(10, Math.round((2 * Math.PI * R) / spacing));
          const rl = spacing * 0.62;
          const rs = spacing * 0.3;
          return Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            const x = c + R * Math.cos(a);
            const y = c + R * Math.sin(a);
            const deg = (a * 180) / Math.PI + 90;
            return (
              <g key={`ch-${i}`} transform={`rotate(${deg} ${x} ${y})`}>
                <ellipse cx={x} cy={y} rx={rl} ry={rs} fill="none" stroke="#a99668" strokeWidth={2.6} />
                <ellipse cx={x} cy={y} rx={rl} ry={rs} fill="none" stroke="rgba(255,248,225,0.7)" strokeWidth={0.9} />
              </g>
            );
          });
        })()}
      {baseStyle === "beads" && (
        <circle
          cx={c}
          cy={c}
          r={R}
          fill="none"
          stroke="rgba(120,105,80,0.35)"
          strokeWidth={1}
          strokeDasharray={beads.length ? "0" : "4 5"}
        />
      )}

      {centerLabel && (
        <text
          x={c}
          y={c}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={13}
          letterSpacing={3}
          fill="rgba(110,95,70,0.55)"
          style={{ fontFamily: "inherit" }}
        >
          {centerLabel}
        </text>
      )}

      {layout.placed.map((p) => (
        <g
          key={`${animKey}-${p.index}`}
          className={[
            animate ? (stagger ? "bead-fly" : "bead-pop") : "",
            onBeadClick ? "bead-hit" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={
            {
              ...(animate
                ? {
                    animationDelay: stagger ? `${p.index * 45}ms` : "0ms",
                    // 径向飞入的起点向量：从盘心飞到各自位置
                    "--dx": `${c - p.cx}px`,
                    "--dy": `${c - p.cy}px`,
                  }
                : null),
              ...(onBeadClick ? { cursor: "pointer" } : null),
            } as React.CSSProperties
          }
          onClick={
            onBeadClick
              ? (e) => {
                  e.stopPropagation();
                  onBeadClick(p.index);
                }
              : undefined
          }
        >
          <Bead
            bead={p.bead}
            cx={p.cx}
            cy={p.cy}
            r={p.rPx}
            angleDeg={p.angleDeg}
            uid={`${idPrefix}-${p.index}`}
            selected={p.index === selectedIndex}
          />
        </g>
      ))}

      {sparkle && (
        <g key={`fx-${animKey}`}>
          {/* 光波涟漪 ×2 */}
          {[0, 1].map((i) => (
            <circle
              key={`rp-${i}`}
              className="ripple"
              style={{ animationDelay: `${i * 220}ms` }}
              cx={c}
              cy={c}
              r={R}
              fill="none"
              stroke="rgba(214,186,120,0.8)"
            />
          ))}

          {/* 金色粒子从盘心爆出 */}
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i * 137.5 * Math.PI) / 180;
            const dist = R * (0.8 + (i % 4) * 0.16);
            return (
              <circle
                key={`bd-${i}`}
                className="burst-dot"
                style={
                  {
                    animationDelay: `${(i % 5) * 55}ms`,
                    "--bx": `${dist * Math.cos(a)}px`,
                    "--by": `${dist * Math.sin(a)}px`,
                  } as React.CSSProperties
                }
                cx={c}
                cy={c}
                r={2.2 + (i % 3)}
                fill={i % 3 === 0 ? "#fff" : "#e9cd8f"}
              />
            );
          })}

          {/* 星光闪烁 */}
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i * 137.5 * Math.PI) / 180;
            const rr = R * (0.55 + (i % 3) * 0.32);
            const sx = c + rr * Math.cos(a);
            const sy = c + rr * Math.sin(a);
            const size = 5 + (i % 3) * 4;
            return (
              <path
                key={`sp-${i}`}
                className="sparkle"
                style={{ animationDelay: `${120 + i * 110}ms` }}
                d={starPath(sx, sy, size)}
                fill="#fff"
                stroke="rgba(200,180,120,0.5)"
                strokeWidth={0.6}
              />
            );
          })}

          {/* 流光扫过整串手链一圈 */}
          <defs>
            <mask id={`${idPrefix}-ringmask`}>
              <circle
                cx={c}
                cy={c}
                r={R}
                fill="none"
                stroke="#fff"
                strokeWidth={R * 0.35}
              />
            </mask>
            <linearGradient id={`${idPrefix}-shimg`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,245,0)" />
              <stop offset="50%" stopColor="rgba(255,255,245,0.9)" />
              <stop offset="100%" stopColor="rgba(255,255,245,0)" />
            </linearGradient>
          </defs>
          <g mask={`url(#${idPrefix}-ringmask)`}>
            <path
              className="shimmer-wedge"
              d={`M ${c} ${c} L ${c + R * 1.45} ${c - R * 0.42} A ${R * 1.51} ${R * 1.51} 0 0 1 ${c + R * 1.45} ${c + R * 0.42} Z`}
              fill={`url(#${idPrefix}-shimg)`}
            />
          </g>
        </g>
      )}
    </svg>
  );
}

/** 素材卡上的单珠缩略图 */
export function BeadThumb({
  bead,
  size = 44,
  uid,
}: {
  bead: DesignBead;
  size?: number;
  uid: string;
}) {
  const r = size / 2 - 6;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Bead bead={bead} cx={size / 2} cy={size / 2} r={r} uid={uid} />
    </svg>
  );
}
