var api = require("../../utils/api.js");
var ringLayout = require("../../utils/ringLayout.js").layoutRing;
var beadUtil = require("../../utils/bead.js");
var gen = require("../../utils/generator.js").generateRandom;
var BeadCanvas = require("../../utils/beadCanvas.js").BeadCanvas;
var app = getApp();

var WRIST_OPTIONS = [];
for (var w = 12; w <= 20; w += 0.5) WRIST_OPTIONS.push(w);

Page({
  data: {
    loading: true,
    error: "",
    types: [],
    cats: [],
    materials: [],
    typeSlug: "",
    baseStyle: "beads",
    laborCost: 0,
    wristCm: 16,
    wristOptions: WRIST_OPTIONS.map(function (v) {
      return v.toFixed(1) + " cm";
    }),
    wristIndex: 8,
    catSlug: "",
    shownMaterials: [],
    beadCount: 0,
    selected: -1,
    canHistory: false,
    displayTotal: 0,
    fitText: "",
    fitClass: "",
    canGenerate: false,
    canvasSize: 320,
    sheetCanvasSize: 240,
    pageMinHeight: 0,
    // 弹层
    infoMat: null,
    wristGuideOpen: false,
    budgetOpen: false,
    budgetVal: "",
    sheetOpen: false,
    sheetShift: 0, // 命名输入框聚焦时弹层上移，避免被键盘遮挡
    sheet: null, // {grouped, palette, name, total, fitText}
    sizeRows: [
      ["13 – 14", "约 15", "纤细 · 女生小手"],
      ["14 – 15", "约 16", "偏细 · 女生"],
      ["15 – 16", "约 17", "标准 · 多数女生"],
      ["16 – 17", "约 18", "偏大女生 · 男生小手"],
      ["17 – 18", "约 19", "标准 · 男生"],
      ["18 – 20", "约 21", "大手 · 男生偏大"],
    ],
  },

  beads: [],
  history: [],
  bc: null,
  sheetBc: null,
  dragIndex: -1,
  dragged: false,
  _priceTimer: null,

  onLoad: function () {
    var sys = wx.getSystemInfoSync();
    // 珠盘尺寸：宽度与可用高度取小，保证类型/手围/按钮/素材抽屉都能在一屏内放下。
    // 高度系数 0.40 给最小机型(iPhone SE1)留出更安全的余量。
    var size = Math.round(
      Math.min(sys.windowWidth * 0.9, sys.windowHeight * 0.4)
    );
    this.setData({
      canvasSize: size,
      sheetCanvasSize: Math.round(sys.windowWidth * 0.6),
      pageMinHeight: sys.windowHeight,
    });
    this.loadData();
  },

  onShow: function () {
    this.maybeApply();
  },

  loadData: function () {
    var self = this;
    Promise.all([api.fetchProductTypes(), api.fetchCategories(), api.fetchMaterials()])
      .then(function (res) {
        var types = res[0] || [];
        var cats = res[1] || [];
        var materials = res[2] || [];
        self.setData({
          loading: false,
          types: types,
          cats: cats,
          materials: materials,
          typeSlug: types[0] ? types[0].slug : "",
          catSlug: cats[0] ? cats[0].slug : "",
          wristCm: types[0] ? types[0].defaultWristCm || 16 : 16,
          wristIndex: self.wristToIndex(types[0] ? types[0].defaultWristCm || 16 : 16),
        });
        self.refreshShown();
        self.recompute();
        self.initCanvas(function () {
          if (self._pendingAnim) {
            self._pendingAnim = false;
            self.bc.playEnter(true);
            self.bc.playSparkle();
          }
        });
        self.maybeApply();
      })
      .catch(function () {
        self.setData({
          loading: false,
          error: "素材库加载失败 —— 请确认后台 (localhost:41337) 已启动，并在开发者工具勾选「不校验合法域名」",
        });
      });
  },

  // 灵感广场「套用改款」：switchTab 回工坊时应用
  maybeApply: function () {
    var apply = app.globalData.applyDesign;
    if (!apply || !this.data.types.length) return;
    app.globalData.applyDesign = null;
    var typeSlug = this.data.types.some(function (t) {
      return t.slug === apply.productTypeSlug;
    })
      ? apply.productTypeSlug
      : this.data.typeSlug;
    var wristCm = Number(apply.wristCm) || 16;
    this.beads = apply.beads || [];
    this.history = [];
    this.setData({
      typeSlug: typeSlug,
      wristCm: wristCm,
      wristIndex: this.wristToIndex(wristCm),
      selected: -1,
    });
    this.recompute();
    if (this.bc) {
      this.redraw();
      this.bc.playEnter(true);
      this.bc.playSparkle();
    } else {
      this._pendingAnim = true;
    }
  },

  wristToIndex: function (w) {
    var idx = WRIST_OPTIONS.indexOf(w);
    return idx < 0 ? 8 : idx;
  },

  initCanvas: function (cb) {
    var self = this;
    wx.createSelectorQuery()
      .in(this)
      .select("#plate")
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res[0]) return;
        var node = res[0].node;
        var ctx = node.getContext("2d");
        var info = wx.getSystemInfoSync();
        self.bc = new BeadCanvas({
          canvas: node,
          ctx: ctx,
          size: res[0].width,
          dpr: info.pixelRatio,
        });
        self.SIZE = res[0].width;
        self.bc.setData({
          beads: self.beads,
          wristCm: self.data.wristCm,
          baseStyle: self.data.baseStyle,
          selectedIndex: -1,
          centerLabel: "BEAD LAB",
        });
        if (cb) cb();
      });
  },

  redraw: function () {
    if (!this.bc) return;
    this.bc.setData({
      beads: this.beads,
      wristCm: this.data.wristCm,
      baseStyle: this.data.baseStyle,
      selectedIndex: this.data.selected,
      centerLabel: "BEAD LAB",
    });
  },

  refreshShown: function () {
    var slug = this.data.catSlug;
    this.setData({
      shownMaterials: this.data.materials.filter(function (m) {
        return m.category && m.category.slug === slug;
      }),
    });
  },

  recompute: function () {
    var self = this;
    var type = this.data.types.find(function (t) {
      return t.slug === self.data.typeSlug;
    });
    var baseStyle = type ? type.baseStyle : "beads";
    var laborCost = type ? type.laborCost : 0;
    var beads = this.beads;
    var layout = ringLayout(beads, this.data.wristCm, baseStyle, 360);
    var beadsPrice = beads.reduce(function (s, b) {
      return s + b.price;
    }, 0);
    var total = beads.length ? beadsPrice + laborCost : 0;
    var overflow = baseStyle === "beads" && layout.fillRatio > 1.06;
    var fitOk =
      baseStyle !== "beads" ||
      (layout.fillRatio >= 0.93 && layout.fillRatio <= 1.06);

    var fitText = "",
      fitClass = "";
    if (baseStyle === "beads" && beads.length) {
      if (overflow) {
        fitText = "已超长，请移除珠子";
        fitClass = "fit-warn";
      } else if (fitOk) {
        fitText =
          "适配手围 " +
          layout.fitMinCm.toFixed(1) +
          "–" +
          layout.fitMaxCm.toFixed(1) +
          " cm";
        fitClass = "fit-ok";
      } else {
        fitText =
          "已串 " +
          layout.beadLengthCm.toFixed(1) +
          " / " +
          layout.targetCircumferenceCm.toFixed(1) +
          " cm";
      }
    }

    this.setData({
      baseStyle: baseStyle,
      laborCost: laborCost,
      beadCount: beads.length,
      canGenerate: beads.length > 0 && fitOk,
      fitText: fitText,
      fitClass: fitClass,
      canHistory: this.history.length > 0,
    });
    this.tweenPrice(total);
    this._overflow = overflow;
    this._fitOk = fitOk;
    this._layout = layout;
  },

  tweenPrice: function (to) {
    var self = this;
    if (this._priceTimer) clearInterval(this._priceTimer);
    var from = this.data.displayTotal;
    if (from === to) {
      this.setData({ displayTotal: to });
      return;
    }
    var t0 = Date.now();
    var dur = 450;
    this._priceTimer = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / dur);
      var v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      self.setData({ displayTotal: v });
      if (k >= 1) {
        clearInterval(self._priceTimer);
        self._priceTimer = null;
      }
    }, 16);
  },

  // ---------- 历史 ----------
  commit: function (nextBeads) {
    this.history.push(
      this.beads.map(function (b) {
        return Object.assign({}, b);
      })
    );
    if (this.history.length > 50) this.history.shift();
    this.beads = nextBeads;
  },
  undo: function () {
    if (!this.history.length) return;
    this.beads = this.history.pop();
    this.setData({ selected: -1 });
    this.recompute();
    this.redraw();
  },
  clearAll: function () {
    if (!this.beads.length) return;
    this.commit([]);
    this.setData({ selected: -1 });
    this.recompute();
    this.redraw();
  },

  // ---------- 类型 / 手围 / 分类 ----------
  onSelectType: function (e) {
    var slug = e.currentTarget.dataset.slug;
    var type = this.data.types.find(function (t) {
      return t.slug === slug;
    });
    this.beads = [];
    this.history = [];
    this.setData({
      typeSlug: slug,
      wristCm: type ? type.defaultWristCm || 16 : 16,
      wristIndex: this.wristToIndex(type ? type.defaultWristCm || 16 : 16),
      selected: -1,
    });
    this.recompute();
    this.redraw();
  },
  onWristChange: function (e) {
    var idx = Number(e.detail.value);
    this.setData({ wristIndex: idx, wristCm: WRIST_OPTIONS[idx] });
    this.recompute();
    this.redraw();
  },
  onSelectCat: function (e) {
    this.setData({ catSlug: e.currentTarget.dataset.slug });
    this.refreshShown();
  },

  // ---------- 加珠 ----------
  addBead: function (m) {
    if (this._overflow) {
      wx.showToast({ title: "已串满一圈", icon: "none" });
      return;
    }
    var b = beadUtil.materialToBead(m);
    var next = this.beads.slice();
    var sel = this.data.selected;
    if (sel >= 0) next.splice(sel + 1, 0, b);
    else next.push(b);
    this.commit(next);
    this.recompute();
    this.redraw();
    if (this.bc) this.bc.popBead(sel >= 0 ? sel + 1 : next.length - 1);
  },
  onTapMaterial: function (e) {
    var m = e.currentTarget.dataset.m;
    this.addBead(m);
  },
  onTapInfo: function (e) {
    var m = e.currentTarget.dataset.m;
    this.setData({ infoMat: m });
  },
  closeInfo: function () {
    this.setData({ infoMat: null });
  },
  addFromInfo: function () {
    var m = this.data.infoMat;
    this.setData({ infoMat: null });
    if (m) this.addBead(m);
  },

  // ---------- 选中珠工具条 ----------
  removeSelected: function () {
    var sel = this.data.selected;
    if (sel < 0) return;
    this.commit(
      this.beads.filter(function (_, i) {
        return i !== sel;
      })
    );
    this.setData({ selected: -1 });
    this.recompute();
    this.redraw();
  },
  moveSelected: function (e) {
    var dir = Number(e.currentTarget.dataset.dir);
    var sel = this.data.selected;
    if (sel < 0) return;
    var j = sel + dir;
    if (j < 0 || j >= this.beads.length) return;
    var next = this.beads.slice();
    var tmp = next[sel];
    next[sel] = next[j];
    next[j] = tmp;
    this.commit(next);
    this.setData({ selected: j });
    this.recompute();
    this.redraw();
  },
  duplicateSelected: function () {
    var sel = this.data.selected;
    if (sel < 0 || this._overflow) return;
    var next = this.beads.slice();
    next.splice(sel + 1, 0, Object.assign({}, this.beads[sel]));
    this.commit(next);
    this.recompute();
    this.redraw();
  },

  // ---------- canvas 触摸：点选 + 拖拽 ----------
  onCanvasTouchStart: function (e) {
    if (!this.bc) return;
    var t = e.touches[0];
    var hit = this.bc.hitTest(t.x, t.y);
    this.dragged = false;
    if (hit >= 0) {
      this.commit(this.beads.slice()); // 拖拽前存档
      this.dragIndex = hit;
      this.setData({ selected: hit });
      this.redraw();
    } else {
      this.dragIndex = -1;
    }
  },
  onCanvasTouchMove: function (e) {
    if (this.dragIndex < 0 || !this.bc) return;
    var t = e.touches[0];
    var best = this.bc.nearestByAngle(t.x, t.y);
    if (best >= 0 && best !== this.dragIndex) {
      var next = this.beads.slice();
      var m = next.splice(this.dragIndex, 1)[0];
      next.splice(best, 0, m);
      this.beads = next;
      this.dragIndex = best;
      this.dragged = true;
      this.setData({ selected: best });
      this.recompute();
      this.redraw();
    }
  },
  onCanvasTouchEnd: function () {
    if (this.dragIndex >= 0) {
      // 点中了珠子
      if (!this.dragged) {
        // 仅点击没拖动：保留 selected（工具条），撤销刚存的档（无变化）
        this.history.pop();
        this.recompute();
      }
    } else {
      // 点空白处：取消选中
      this.deselect();
    }
    this.dragIndex = -1;
    this.dragged = false;
  },
  deselect: function () {
    if (this.data.selected >= 0) {
      this.setData({ selected: -1 });
      this.redraw();
    }
  },

  // ---------- 智能搭配 ----------
  applyGenerated: function (r, budget) {
    if (!r || !r.beads.length) {
      wx.showToast({ title: "素材不足，先在后台补充", icon: "none" });
      return;
    }
    this.commit(r.beads);
    this.setData({ selected: -1, budgetOpen: false });
    this.recompute();
    this.redraw();
    if (this.bc) {
      this.bc.playEnter(true);
      this.bc.playSparkle();
    }
    if (budget) {
      wx.showToast({
        title: r.overBudget
          ? "预算偏紧，已给最接近的 ¥" + r.total.toFixed(0)
          : "已配好 ¥" + r.total.toFixed(0) + "，预算内",
        icon: "none",
      });
    }
  },
  handleRandom: function () {
    this.applyGenerated(
      gen(this.data.materials, this.data.baseStyle, this.data.wristCm, this.data.laborCost)
    );
  },
  toggleBudget: function () {
    this.setData({ budgetOpen: !this.data.budgetOpen });
  },
  onBudgetInput: function (e) {
    this.setData({ budgetVal: e.detail.value });
  },
  setBudgetChip: function (e) {
    this.setData({ budgetVal: String(e.currentTarget.dataset.v) });
  },
  doBudget: function () {
    var b = Number(this.data.budgetVal);
    if (!b || b <= 0) return;
    this.applyGenerated(
      gen(this.data.materials, this.data.baseStyle, this.data.wristCm, this.data.laborCost, b),
      b
    );
  },

  // ---------- 手围引导 ----------
  openWristGuide: function () {
    this.setData({ wristGuideOpen: true });
  },
  closeWristGuide: function () {
    this.setData({ wristGuideOpen: false });
  },

  // ---------- 生成方案卡 ----------
  openSheet: function () {
    if (!this.data.canGenerate) return;
    var self = this;
    var grouped = beadUtil.groupBeads(this.beads).map(function (g) {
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
    var palette = [];
    grouped.forEach(function (g) {
      if (palette.indexOf(g.colorB) < 0 && palette.length < 8) palette.push(g.colorB);
    });
    var type = this.data.types.find(function (t) {
      return t.slug === self.data.typeSlug;
    });
    var names = ["墨居仁", "山月白", "栖云", "枕流", "拾穗", "暮山紫", "青梧", "雪满杯", "拙石", "鹿鸣", "霜序", "渡口"];
    var name = names[(this.beads.length * 7 + grouped.length * 3) % names.length];
    var fitText =
      this.data.baseStyle === "beads"
        ? this._layout.fitMinCm.toFixed(1) + " – " + this._layout.fitMaxCm.toFixed(1) + " cm"
        : this.data.wristCm.toFixed(1) + " cm";

    this.setData({
      sheetOpen: true,
      sheet: {
        grouped: grouped,
        palette: palette,
        name: name,
        total: this.data.displayTotal,
        fitText: fitText,
        typeName: type ? type.name : "",
        laborCost: this.data.laborCost,
      },
    });
    // 预览 canvas
    wx.nextTick(function () {
      wx.createSelectorQuery()
        .in(self)
        .select("#sheetPlate")
        .fields({ node: true, size: true })
        .exec(function (res) {
          if (!res[0]) return;
          var node = res[0].node;
          var info = wx.getSystemInfoSync();
          self.sheetBc = new BeadCanvas({
            canvas: node,
            ctx: node.getContext("2d"),
            size: res[0].width,
            dpr: info.pixelRatio,
          });
          self.sheetBc.setData({
            beads: self.beads,
            wristCm: self.data.wristCm,
            baseStyle: self.data.baseStyle,
            showPlate: false,
          });
          self.sheetBc.playEnter(true);
          self.sheetBc.playSparkle();
        });
    });
  },
  onSheetName: function (e) {
    var sheet = this.data.sheet;
    sheet.name = e.detail.value;
    this.setData({ sheet: sheet });
  },
  onSheetFocus: function (e) {
    // 键盘高度（px），上移弹层约 55%，让输入框露在键盘上方
    var h = (e.detail && e.detail.height) || 260;
    this.setData({ sheetShift: Math.min(Math.round(h * 0.55), 240) });
  },
  onSheetBlur: function () {
    this.setData({ sheetShift: 0 });
  },
  closeSheet: function () {
    this.setData({ sheetOpen: false, sheetShift: 0 });
  },
  saveDesign: function () {
    var self = this;
    var s = this.data.sheet;
    if (!s.name) {
      wx.showToast({ title: "起个名字吧", icon: "none" });
      return;
    }
    var type = this.data.types.find(function (t) {
      return t.slug === self.data.typeSlug;
    });
    wx.showLoading({ title: "保存中" });
    api
      .saveDesign({
        name: s.name,
        wristCm: this.data.wristCm,
        beads: this.beads,
        totalPrice: s.total,
        productTypeSlug: this.data.typeSlug,
        productTypeName: type ? type.name : "",
        laborCost: this.data.laborCost,
      })
      .then(function (d) {
        wx.hideLoading();
        self.setData({ sheetOpen: false });
        wx.navigateTo({ url: "/pages/design-detail/design-detail?id=" + d.documentId });
      })
      .catch(function () {
        wx.hideLoading();
        wx.showToast({ title: "保存失败", icon: "none" });
      });
  },

  noop: function () {},
});
