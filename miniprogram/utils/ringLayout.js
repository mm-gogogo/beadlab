// 排珠算法 —— 与 Web 版 frontend/lib/ringLayout.ts 完全一致
var EASE_CM = 1.2;

/**
 * 把珠子串到圆环上。
 * beads 满珠串：从顶部 (-90°) 顺时针依次排，珠心间弧长 = 相邻珠半径之和。
 * cord/chain：珠子簇居中排在正下方（手链正面），其余部分是绳/链。
 */
function layoutRing(beads, wristCm, baseStyle, viewSize) {
  var targetCm = wristCm + EASE_CM;
  var beadLengthCm = beads.reduce(function (s, b) {
    return s + b.diameterMm / 10;
  }, 0);
  var fillRatio = beadLengthCm / targetCm;

  var ringRadiusPx = (viewSize * 0.62) / 2;
  var pxPerCm = (2 * Math.PI * ringRadiusPx) / targetCm;

  var angles = beads.map(function (b) {
    return ((b.diameterMm / 10) * pxPerCm) / ringRadiusPx;
  });
  var totalAngle = angles.reduce(function (s, a) {
    return s + a;
  }, 0);

  var cursor;
  if (baseStyle === "beads") {
    cursor = -Math.PI / 2;
  } else {
    cursor = Math.PI / 2 - totalAngle / 2;
  }

  var cx0 = viewSize / 2;
  var cy0 = viewSize / 2;
  var placed = beads.map(function (bead, index) {
    var a = angles[index];
    var center = cursor + a / 2;
    cursor += a;
    var cx = cx0 + ringRadiusPx * Math.cos(center);
    var cy = cy0 + ringRadiusPx * Math.sin(center);
    return {
      bead: bead,
      index: index,
      cx: cx,
      cy: cy,
      rPx: ((bead.diameterMm / 10) * pxPerCm) / 2,
      angleDeg: (center * 180) / Math.PI + 90,
    };
  });

  var fitCenter =
    baseStyle === "beads" && beads.length > 0
      ? beadLengthCm - EASE_CM
      : wristCm;

  return {
    placed: placed,
    ringRadiusPx: ringRadiusPx,
    fillRatio: fillRatio,
    beadLengthCm: beadLengthCm,
    targetCircumferenceCm: targetCm,
    fitMinCm: Math.max(0, fitCenter - 0.4),
    fitMaxCm: fitCenter + 0.4,
  };
}

module.exports = { layoutRing: layoutRing, EASE_CM: EASE_CM };
