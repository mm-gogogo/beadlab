var api = require("../../utils/api.js");
var baseStyleFromSlug = require("../../utils/bead.js").baseStyleFromSlug;
var BeadCanvas = require("../../utils/beadCanvas.js").BeadCanvas;

Page({
  data: {
    designs: null,
    error: false,
    canvasSize: 200,
  },

  onLoad: function () {
    // 精确算两列卡片内容宽：扣掉页面左右内边距(32rpx×2)、网格间距(24rpx)、卡片内边距(20rpx×2)
    var w = wx.getSystemInfoSync().windowWidth;
    var px = function (rpx) {
      return (rpx * w) / 750;
    };
    var cardInner = (w - px(64) - px(24)) / 2 - px(40);
    this.setData({ canvasSize: Math.floor(cardInner) });
  },

  onShow: function () {
    var self = this;
    api
      .fetchDesigns()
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
        .select("#d" + i)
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
        });
    });
  },

  goDetail: function (e) {
    wx.navigateTo({
      url: "/pages/design-detail/design-detail?id=" + e.currentTarget.dataset.id,
    });
  },

  goWorkshop: function () {
    wx.switchTab({ url: "/pages/workshop/workshop" });
  },
  goInspiration: function () {
    wx.switchTab({ url: "/pages/inspiration/inspiration" });
  },
});
