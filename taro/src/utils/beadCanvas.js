// canvas 珠盘绘制 + 动画引擎
// 还原 Web 版：托盘、实拍图/程序渐变珠、选中流光环、
// 径向飞入 / 单颗弹入 / 涟漪 / 金色粒子 / 流光扫过 / 星光闪烁。
var layoutRing = require("./ringLayout").layoutRing;

function easeOutBack(t) {
  var c1 = 1.70158;
  var c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
function now() {
  return Date.now();
}

function BeadCanvas(opts) {
  this.canvas = opts.canvas;
  this.ctx = opts.ctx;
  this.size = opts.size; // 逻辑尺寸（CSS px）
  this.dpr = opts.dpr || 1;
  this.imgCache = {};
  this.beadAnim = {}; // index -> {type:'fly'|'pop', start, delay}
  this.effectStart = 0; // sparkle 起始
  this.selectedIndex = -1;
  this.beads = [];
  this.wristCm = 16;
  this.baseStyle = "beads";
  this.showPlate = true;
  this.centerLabel = "";
  this.layout = null;
  this._raf = false;

  var c = this.canvas;
  c.width = this.size * this.dpr;
  c.height = this.size * this.dpr;
  this.ctx.scale(this.dpr, this.dpr);
}

BeadCanvas.prototype.setData = function (d) {
  if (d.beads !== undefined) this.beads = d.beads;
  if (d.wristCm !== undefined) this.wristCm = d.wristCm;
  if (d.baseStyle !== undefined) this.baseStyle = d.baseStyle;
  if (d.selectedIndex !== undefined) this.selectedIndex = d.selectedIndex;
  if (d.showPlate !== undefined) this.showPlate = d.showPlate;
  if (d.centerLabel !== undefined) this.centerLabel = d.centerLabel;
  this.layout = layoutRing(this.beads, this.wristCm, this.baseStyle, this.size);
  this.preload();
  this.requestDraw();
};

BeadCanvas.prototype.preload = function (urls) {
  var self = this;
  var list =
    urls ||
    this.beads
      .map(function (b) {
        return b.imageUrl;
      })
      .filter(Boolean);
  list.forEach(function (u) {
    if (self.imgCache[u]) return;
    self.imgCache[u] = "loading";
    var img = self.canvas.createImage();
    img.onload = function () {
      self.imgCache[u] = img;
      self.requestDraw();
    };
    img.onerror = function () {
      self.imgCache[u] = null;
    };
    img.src = u;
  });
};

// 命中检测（逻辑坐标），返回珠 index 或 -1
BeadCanvas.prototype.hitTest = function (x, y) {
  if (!this.layout) return -1;
  var hit = -1;
  this.layout.placed.forEach(function (p) {
    if (Math.hypot(x - p.cx, y - p.cy) < p.rPx * 1.5) hit = p.index;
  });
  return hit;
};

// 拖拽：指针角度对应最近珠 index
BeadCanvas.prototype.nearestByAngle = function (x, y) {
  if (!this.layout) return -1;
  var c = this.size / 2;
  var pa = Math.atan2(y - c, x - c);
  var best = -1,
    bestD = Infinity;
  this.layout.placed.forEach(function (p) {
    var ba = Math.atan2(p.cy - c, p.cx - c);
    var d = Math.abs(Math.atan2(Math.sin(pa - ba), Math.cos(pa - ba)));
    if (d < bestD) {
      bestD = d;
      best = p.index;
    }
  });
  return best;
};

BeadCanvas.prototype.playEnter = function (stagger) {
  var t = now();
  this.beadAnim = {};
  for (var i = 0; i < this.beads.length; i++) {
    this.beadAnim[i] = {
      type: stagger ? "fly" : "pop",
      start: t,
      delay: stagger ? i * 45 : 0,
    };
  }
  this.requestDraw();
};

BeadCanvas.prototype.popBead = function (index) {
  this.beadAnim[index] = { type: "pop", start: now(), delay: 0 };
  this.requestDraw();
};

BeadCanvas.prototype.playSparkle = function () {
  this.effectStart = now();
  this.requestDraw();
};

BeadCanvas.prototype.requestDraw = function () {
  if (this._raf) return;
  this._raf = true;
  var self = this;
  var loop = function () {
    var more = self.draw();
    if (more) {
      self.canvas.requestAnimationFrame(loop);
    } else {
      self._raf = false;
    }
  };
  this.canvas.requestAnimationFrame(loop);
};

// 返回 true 表示还有动画需继续
BeadCanvas.prototype.draw = function () {
  var ctx = this.ctx;
  var S = this.size;
  var c = S / 2;
  if (!this.layout) return false;
  var R = this.layout.ringRadiusPx;
  var t = now();
  var animating = false;

  ctx.clearRect(0, 0, S, S);

  // 托盘
  if (this.showPlate) {
    var pr = S * 0.46;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c + 4, pr, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(90,75,50,0.16)";
    ctx.fill();
    var pg = ctx.createRadialGradient(S * 0.42, S * 0.36, pr * 0.1, c, c, pr);
    pg.addColorStop(0, "#fbf8f2");
    pg.addColorStop(0.78, "#f3eee3");
    pg.addColorStop(1, "#e7e0d0");
    ctx.beginPath();
    ctx.arc(c, c, pr, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c, c, S * 0.38, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(120,105,80,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // 基底环
  if (this.baseStyle === "cord") {
    ctx.beginPath();
    ctx.arc(c, c, R, 0, Math.PI * 2);
    ctx.strokeStyle = "#8a6f55";
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (this.baseStyle === "chain") {
    drawChain(ctx, c, c, R);
  } else if (!this.beads.length) {
    ctx.beginPath();
    ctx.arc(c, c, R, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(120,105,80,0.35)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 中心文字
  if (this.centerLabel && !this.beads.length) {
    ctx.fillStyle = "rgba(110,95,70,0.5)";
    ctx.font = "26px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.centerLabel, c, c);
  }

  // 选中流光环（持续旋转 + 呼吸）
  if (this.selectedIndex >= 0 && this.layout.placed[this.selectedIndex]) {
    var sp = this.layout.placed[this.selectedIndex];
    var spin = ((t / 1600) % 1) * Math.PI * 2;
    var pulse = 1 + 0.07 * Math.sin((t / 1600) * Math.PI * 2);
    ctx.save();
    ctx.translate(sp.cx, sp.cy);
    ctx.rotate(spin);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.arc(0, 0, sp.rPx + 5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(233,205,143,0.55)";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, sp.rPx + 4, 0, Math.PI * 2);
    ctx.strokeStyle = "#44584a";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    animating = true;
  }

  // 珠子
  var self = this;
  this.layout.placed.forEach(function (p) {
    var anim = self.beadAnim[p.index];
    var scale = 1,
      alpha = 1,
      rot = 0,
      ox = 0,
      oy = 0;
    if (anim) {
      var el = t - anim.start - anim.delay;
      var dur = anim.type === "fly" ? 720 : 550;
      if (el < 0) {
        // 还没轮到（错峰等待）：先不显示
        scale = 0;
        alpha = 0;
        animating = true;
      } else if (el < dur) {
        var tt = el / dur;
        var e = easeOutBack(tt);
        if (anim.type === "fly") {
          ox = (c - p.cx) * (1 - e);
          oy = (c - p.cy) * (1 - e);
          scale = 0.1 + 0.9 * e;
          rot = (-160 * (1 - e) * Math.PI) / 180;
          alpha = Math.min(1, tt / 0.55);
        } else {
          scale = 0.1 + 0.9 * e;
          alpha = Math.min(1, tt / 0.5);
        }
        animating = true;
      } else {
        delete self.beadAnim[p.index];
      }
    }
    self.drawBead(p.bead, p.cx + ox, p.cy + oy, p.rPx, p.angleDeg, scale, alpha, rot);
  });

  // sparkle 特效
  if (this.effectStart) {
    var fe = t - this.effectStart;
    var FXDUR = 2200;
    if (fe < FXDUR) {
      animating = true;
      this.drawSparkle(c, R, fe);
    } else {
      this.effectStart = 0;
    }
  }

  return animating;
};

// 金属链基底：沿圆环排一串「竖立」的椭圆金属环，
// 每个环长轴沿切线方向（朝向相邻珠子），不是平铺朝向用户。
function drawChain(ctx, cx, cy, R) {
  var spacing = 15;
  var n = Math.max(10, Math.round((2 * Math.PI * R) / spacing));
  var rl = spacing * 0.62; // 长轴（沿切线）
  var rs = spacing * 0.3; // 短轴（径向）
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2;
    var x = cx + R * Math.cos(a);
    var y = cy + R * Math.sin(a);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2); // 切线方向：椭圆竖立、开口朝向相邻珠子
    ctx.beginPath();
    ctx.ellipse(0, 0, rl, rs, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#a99668";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, rl, rs, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,248,225,0.7)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 在「ctx 已 translate 到珠心、已 scale/rotate(飞入)」的前提下画一颗珠。
// baseAlpha 用于高光透明度基数。
function paintBead(ctx, b, r, angleDeg, imgCache, baseAlpha) {
  var img = b.imageUrl ? imgCache[b.imageUrl] : null;
  if (img && img !== "loading") {
    var s = r * 2.35;
    ctx.save();
    ctx.rotate(((angleDeg - 90) * Math.PI) / 180);
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
    ctx.restore();
    return;
  }

  var g;
  if (b.finish === "metal") {
    g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.35, b.colorA);
    g.addColorStop(0.7, b.colorB);
    g.addColorStop(1, b.colorA);
  } else {
    g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, b.finish === "clear" ? "#ffffff" : b.colorA);
    g.addColorStop(0.45, b.colorA);
    g.addColorStop(1, b.colorB);
  }
  ctx.fillStyle = g;
  ctx.strokeStyle = "rgba(60,50,40,0.18)";
  ctx.lineWidth = r * 0.04;

  var shape = b.shape;
  ctx.save();
  ctx.rotate(((angleDeg - 90) * Math.PI) / 180);
  if (shape === "square") {
    roundRectPath(ctx, -r * 0.85, -r * 0.85, r * 1.7, r * 1.7, r * 0.3);
    ctx.fill();
    ctx.stroke();
  } else if (shape === "barrel") {
    roundRectPath(ctx, -r * 0.62, -r, r * 1.24, r * 2, r * 0.5);
    ctx.fill();
    ctx.stroke();
  } else if (shape === "rondelle") {
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (shape === "drop") {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.bezierCurveTo(r * 0.95, -r * 0.2, r * 0.8, r * 0.9, 0, r);
    ctx.bezierCurveTo(-r * 0.8, r * 0.9, -r * 0.95, -r * 0.2, 0, -r * 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === "charm") {
    ctx.beginPath();
    ctx.arc(0, -r * 0.95, r * 0.28, 0, Math.PI * 2);
    ctx.strokeStyle = "#9a8f7d";
    ctx.lineWidth = r * 0.12;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, r * 0.18, r * 0.78, r, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  if (shape !== "charm" && b.finish !== "matte") {
    ctx.save();
    ctx.translate(-r * 0.3, -r * 0.38);
    ctx.rotate((-30 * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.26, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = baseAlpha * (b.finish === "metal" ? 0.75 : 0.55);
    ctx.fill();
    ctx.restore();
  }
}

BeadCanvas.prototype.drawBead = function (b, cx, cy, r, angleDeg, scale, alpha, rot) {
  var ctx = this.ctx;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot); // 飞入回弹旋转；形状自身的切向旋转在 paintBead 内处理
  ctx.scale(scale, scale);
  paintBead(ctx, b, r, angleDeg, this.imgCache, alpha);
  ctx.restore();
};

// 静态画一颗珠（供分享卡等非 BeadCanvas 管理的 canvas 复用）
function drawBeadStatic(ctx, b, cx, cy, r, angleDeg, imgCache) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.translate(cx, cy);
  paintBead(ctx, b, r, angleDeg, imgCache, 1);
  ctx.restore();
}

BeadCanvas.prototype.drawSparkle = function (c, R, fe) {
  var ctx = this.ctx;

  // 涟漪 ×2
  for (var i = 0; i < 2; i++) {
    var rt = (fe - i * 220) / 1000;
    if (rt > 0 && rt < 1) {
      var rr = R * (0.12 + (1.18 - 0.12) * rt);
      ctx.beginPath();
      ctx.arc(c, c, rr, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(214,186,120," + (0.85 * (1 - rt)).toFixed(3) + ")";
      ctx.lineWidth = 5 * (1 - rt) + 0.5;
      ctx.stroke();
    }
  }

  // 金色粒子 ×14
  for (var j = 0; j < 14; j++) {
    var pt = (fe - (j % 5) * 55) / 950;
    if (pt > 0 && pt < 1) {
      var a = (j * 137.5 * Math.PI) / 180;
      var dist = R * (0.8 + (j % 4) * 0.16) * easeOutCubic(pt);
      var px = c + dist * Math.cos(a);
      var py = c + dist * Math.sin(a);
      ctx.beginPath();
      ctx.arc(px, py, (2.2 + (j % 3)) * (1 - pt) + 0.5, 0, Math.PI * 2);
      ctx.fillStyle = j % 3 === 0 ? "#ffffff" : "#e9cd8f";
      ctx.globalAlpha = 1 - pt;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // 星光 ×9
  for (var k = 0; k < 9; k++) {
    var st = (fe - (120 + k * 110)) / 1500;
    if (st > 0 && st < 1) {
      var sa = (k * 137.5 * Math.PI) / 180;
      var rr2 = R * (0.55 + (k % 3) * 0.32);
      var sx = c + rr2 * Math.cos(sa);
      var sy = c + rr2 * Math.sin(sa);
      var size = (5 + (k % 3) * 4) * (st < 0.35 ? st / 0.35 : 1 - (st - 0.35) / 0.65);
      this._star(sx, sy, Math.max(0, size), 25 + st * 35);
    }
  }

  // 流光扫过（一段亮弧绕环旋转）
  var sw = (fe - 550) / 1250;
  if (sw > 0 && sw < 1) {
    var head = -Math.PI / 2 + sw * Math.PI * 2;
    var bandW = R * 0.34;
    var fade = sw < 0.18 ? sw / 0.18 : sw > 0.82 ? (1 - sw) / 0.18 : 1;
    for (var seg = 0; seg < 12; seg++) {
      var ang = head - seg * 0.05;
      var op = (1 - seg / 12) * 0.55 * fade;
      ctx.beginPath();
      ctx.arc(c, c, R, ang - 0.03, ang + 0.03);
      ctx.strokeStyle = "rgba(255,255,245," + op.toFixed(3) + ")";
      ctx.lineWidth = bandW;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
};

BeadCanvas.prototype._star = function (cx, cy, s, rotDeg) {
  var ctx = this.ctx;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0);
  ctx.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
  ctx.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0);
  ctx.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
};

module.exports = {
  BeadCanvas: BeadCanvas,
  drawBeadStatic: drawBeadStatic,
  drawChain: drawChain,
};
