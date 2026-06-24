var api = require("../../utils/api.js");
var baseStyleFromSlug = require("../../utils/bead.js").baseStyleFromSlug;
var BeadCanvas = require("../../utils/beadCanvas.js").BeadCanvas;
var app = getApp();

Page({
  data: {
    designs: null,
    error: false,
    canvasSize: 300,
  },

  onLoad: function () {
    this.setData({ canvasSize: Math.round(wx.getSystemInfoSync().windowWidth * 0.72) });
  },

  onShow: function () {
    var self = this;
    api
      .fetchFeaturedDesigns()
      .then(function (list) {
        self.setData({ designs: list || [] });
        wx.nextTick(function () {
          self.renderCards();
        });
      })
      .catch(function () {
        self.setData({ error: true });
      });
  },

  renderCards: function () {
    var self = this;
    var designs = this.data.designs || [];
    var info = wx.getSystemInfoSync();
    designs.forEach(function (d, i) {
      wx.createSelectorQuery()
        .in(self)
        .select("#c" + i)
        .fields({ node: true, size: true })
        .exec(function (res) {
          if (!res[0]) return;
          var node = res[0].node;
          var bc = new BeadCanvas({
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
          bc.playEnter(true);
        });
    });
  },

  applyToWorkshop: function (e) {
    var d = e.currentTarget.dataset.d;
    app.globalData.applyDesign = {
      beads: d.beads,
      wristCm: d.wristCm,
      productTypeSlug: d.productTypeSlug,
    };
    wx.switchTab({ url: "/pages/workshop/workshop" });
  },

  goDetail: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: "/pages/design-detail/design-detail?id=" + id });
  },

  noop: function () {},
});
