var api = require("../../utils/api.js");
var beadUtil = require("../../utils/bead.js");
var bc = require("../../utils/beadCanvas.js");
var ringLayout = require("../../utils/ringLayout.js").layoutRing;

Page({
  data: {
    design: null,
    error: false,
    wristCm: 16,
    wristIndex: 6,
    wristRange: [], // 13~20 step0.5
    grouped: [],
    total: 0,
    baseStyle: "beads",
    canvasSize: 300,
    ordering: false,
    contact: "",
    note: "",
    shareOpen: false,
    shareW: 0,
    shareH: 0,
  },

  designId: "",
  plate: null,

  onLoad: function (options) {
    var range = [];
    for (var w = 13; w <= 20; w += 0.5) range.push(w);
    this.wristValues = range;
    var sys = wx.getSystemInfoSync();
    var winW = sys.windowWidth;
    // 珠盘：宽度与可用高度取小，小屏不过大
    var plate = Math.round(Math.min(winW - 72, sys.windowHeight * 0.42));
    // 分享卡高度受限于可用高度（含上下安全区余量）
    var shareW = Math.round(Math.min(winW * 0.78, (sys.windowHeight * 0.62 * 640) / 940));
    this.setData({
      wristRange: range.map(function (v) {
        return v.toFixed(1) + " cm";
      }),
      canvasSize: plate,
      shareW: shareW,
      shareH: Math.round((shareW * 940) / 640),
    });
    this.designId = options.id;
    this.load();
  },

  load: function () {
    var self = this;
    api
      .fetchDesign(this.designId)
      .then(function (d) {
        var grouped = beadUtil.groupBeads(d.beads).map(function (g) {
          return {
            name: g.bead.name,
            diameterMm: g.bead.diameterMm,
            count: g.count,
            sub: (g.bead.price * g.count).toFixed(0),
            imageUrl: g.bead.imageUrl,
            colorA: g.bead.colorA,
            colorB: g.bead.colorB,
          };
        });
        var beadsPrice = d.beads.reduce(function (s, b) {
          return s + b.price;
        }, 0);
        var total = beadsPrice + Number(d.laborCost || 0);
        var wristCm = Number(d.wristCm);
        self.setData({
          design: d,
          grouped: grouped,
          total: total,
          baseStyle: beadUtil.baseStyleFromSlug(d.productTypeSlug),
          wristCm: wristCm,
          wristIndex: self.wristValues.indexOf(wristCm) < 0 ? 6 : self.wristValues.indexOf(wristCm),
        });
        self.initPlate();
      })
      .catch(function () {
        self.setData({ error: true });
      });
  },

  initPlate: function () {
    var self = this;
    wx.createSelectorQuery()
      .in(this)
      .select("#detailPlate")
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res[0]) return;
        var node = res[0].node;
        self.plate = new bc.BeadCanvas({
          canvas: node,
          ctx: node.getContext("2d"),
          size: res[0].width,
          dpr: wx.getSystemInfoSync().pixelRatio,
        });
        self.plate.setData({
          beads: self.data.design.beads,
          wristCm: self.data.wristCm,
          baseStyle: self.data.baseStyle,
        });
        self.plate.playEnter(true);
        self.plate.playSparkle();
      });
  },

  onWristChange: function (e) {
    var idx = Number(e.detail.value);
    var v = this.wristValues[idx];
    this.setData({ wristIndex: idx, wristCm: v });
    if (this.plate) this.plate.setData({ wristCm: v });
  },

  // ---------- 下单 ----------
  startOrder: function () {
    this.setData({ ordering: true });
  },
  cancelOrder: function () {
    this.setData({ ordering: false });
  },
  onContact: function (e) {
    this.setData({ contact: e.detail.value });
  },
  onNote: function (e) {
    this.setData({ note: e.detail.value });
  },
  submitOrder: function () {
    var self = this;
    var d = this.data.design;
    if (!this.data.contact.trim()) {
      wx.showToast({ title: "请填写联系方式", icon: "none" });
      return;
    }
    wx.showLoading({ title: "提交中" });
    api
      .createOrder({
        designName: d.name,
        beads: d.beads,
        wristCm: this.data.wristCm,
        totalPrice: this.data.total,
        contact: this.data.contact.trim(),
        note: this.data.note.trim() || undefined,
        productTypeName: d.productTypeName,
      })
      .then(function () {
        wx.hideLoading();
        wx.switchTab({ url: "/pages/orders/orders" });
      })
      .catch(function () {
        wx.hideLoading();
        wx.showToast({ title: "下单失败", icon: "none" });
      });
  },

  // ---------- 分享卡 ----------
  openShare: function () {
    var self = this;
    this.setData({ shareOpen: true });
    wx.nextTick(function () {
      self.drawShareCard();
    });
  },
  closeShare: function () {
    this.setData({ shareOpen: false });
  },

  drawShareCard: function () {
    var self = this;
    wx.createSelectorQuery()
      .in(this)
      .select("#shareCanvas")
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res[0]) return;
        var node = res[0].node;
        var W = res[0].width;
        var H = self.data.shareH;
        var dpr = wx.getSystemInfoSync().pixelRatio;
        node.width = W * dpr;
        node.height = H * dpr;
        var ctx = node.getContext("2d");
        ctx.scale(dpr, dpr);
        self.shareNode = node;
        self.shareW = W;
        self.shareH = H;

        // 预加载珠图
        var d = self.data.design;
        var urls = [];
        d.beads.forEach(function (b) {
          if (b.imageUrl && urls.indexOf(b.imageUrl) < 0) urls.push(b.imageUrl);
        });
        var cache = {};
        var pending = urls.length;
        var paint = function () {
          self.paintShareCard(ctx, node, W, H, cache);
        };
        if (!pending) {
          paint();
          return;
        }
        urls.forEach(function (u) {
          var img = node.createImage();
          img.onload = function () {
            cache[u] = img;
            if (--pending === 0) paint();
          };
          img.onerror = function () {
            cache[u] = null;
            if (--pending === 0) paint();
          };
          img.src = u;
        });
      });
  },

  paintShareCard: function (ctx, node, W, H, cache) {
    var self = this;
    var d = this.data.design;
    var k = W / 640;

    // 背景
    var bg = ctx.createRadialGradient(W * 0.4, H * 0.28, 20, W * 0.5, H * 0.4, H * 0.7);
    bg.addColorStop(0, "#faf7f1");
    bg.addColorStop(0.7, "#f1ece0");
    bg.addColorStop(1, "#e7e0d0");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#d8d0bf";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10 * k, 10 * k, W - 20 * k, H - 20 * k);

    ctx.textAlign = "center";
    ctx.fillStyle = "#6f685a";
    ctx.font = 20 * k + "px serif";
    ctx.fillText("BEAD LAB · 串物研究所", W / 2, H * 0.06);
    ctx.fillStyle = "#a89e8a";
    ctx.font = 12 * k + "px serif";
    ctx.fillText("手作水晶 · 为你而选", W / 2, H * 0.092);

    // 珠串
    var viewSize = W * 0.82;
    var ringCy = H * 0.33;
    var layout = ringLayout(d.beads, Number(this.data.wristCm), this.data.baseStyle, viewSize);
    var offX = W / 2 - viewSize / 2;
    var offY = ringCy - viewSize / 2;

    // 托盘阴影
    ctx.beginPath();
    ctx.arc(W / 2, ringCy + 4, viewSize * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(90,75,50,0.06)";
    ctx.fill();
    // 基底环
    if (this.data.baseStyle === "cord") {
      ctx.beginPath();
      ctx.arc(W / 2, ringCy, layout.ringRadiusPx, 0, Math.PI * 2);
      ctx.strokeStyle = "#8a6f55";
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (this.data.baseStyle === "chain") {
      bc.drawChain(ctx, W / 2, ringCy, layout.ringRadiusPx);
    }
    layout.placed.forEach(function (p) {
      bc.drawBeadStatic(ctx, p.bead, offX + p.cx, offY + p.cy, p.rPx, p.angleDeg, cache);
    });

    // 文字
    ctx.fillStyle = "#2f3a33";
    ctx.font = "600 " + 34 * k + "px serif";
    ctx.fillText(d.name, W / 2, H * 0.61);
    ctx.fillStyle = "#6f685a";
    ctx.font = 14 * k + "px serif";
    ctx.fillText(
      d.productTypeName + " · 手围 " + Number(this.data.wristCm).toFixed(1) + "cm · 共 " + d.beads.length + " 颗",
      W / 2,
      H * 0.655
    );

    var matNames = [];
    d.beads.forEach(function (b) {
      var n = b.name.split(" ")[0];
      if (matNames.indexOf(n) < 0 && matNames.length < 5) matNames.push(n);
    });
    var yTag = H * 0.7;
    if (d.tag) {
      ctx.fillStyle = "rgba(68,88,74,0.12)";
      var tw = 180 * k;
      roundRect(ctx, W / 2 - tw / 2, yTag - 18 * k, tw, 30 * k, 15 * k);
      ctx.fill();
      ctx.fillStyle = "#44584a";
      ctx.font = 14 * k + "px serif";
      ctx.fillText(d.tag, W / 2, yTag + 3 * k);
    }
    ctx.fillStyle = "#8a8170";
    ctx.font = 13 * k + "px serif";
    ctx.fillText("选用 · " + matNames.join(" · "), W / 2, d.tag ? H * 0.755 : H * 0.72);

    ctx.strokeStyle = "#d8d0bf";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(80 * k, H * 0.86);
    ctx.lineTo(W - 80 * k, H * 0.86);
    ctx.stroke();

    ctx.fillStyle = "#2f3a33";
    ctx.font = "600 " + 40 * k + "px serif";
    ctx.fillText("¥ " + Number(this.data.total).toFixed(0), W / 2, H * 0.915);
    ctx.fillStyle = "#a89e8a";
    ctx.font = 13 * k + "px serif";
    ctx.fillText("长按识别 · 到店定制同款", W / 2, H * 0.955);

    self.setData({ shareReady: true });
  },

  saveShareImage: function () {
    var self = this;
    if (!this.shareNode) return;
    wx.canvasToTempFilePath({
      canvas: this.shareNode,
      success: function (res) {
        if (wx.showShareImageMenu) {
          wx.showShareImageMenu({
            path: res.tempFilePath,
            fail: function () {
              self.saveToAlbum(res.tempFilePath);
            },
          });
        } else {
          self.saveToAlbum(res.tempFilePath);
        }
      },
      fail: function () {
        wx.showToast({ title: "生成失败，可直接截图", icon: "none" });
      },
    });
  },
  saveToAlbum: function (path) {
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: function () {
        wx.showToast({ title: "已保存到相册" });
      },
      fail: function () {
        wx.showToast({ title: "可直接截图分享", icon: "none" });
      },
    });
  },

  noop: function () {},
});

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
