var api = require("../../utils/api.js");

var STATUS = {
  pending: "待确认",
  confirmed: "制作中",
  shipped: "已发货",
  done: "已完成",
  cancelled: "已取消",
};

Page({
  data: {
    orders: null,
    error: false,
  },

  onShow: function () {
    var self = this;
    api
      .fetchOrders()
      .then(function (list) {
        self.setData({
          orders: (list || []).map(function (o) {
            return {
              documentId: o.documentId,
              designName: o.designName,
              productTypeName: o.productTypeName,
              statusText: STATUS[o.orderStatus] || o.orderStatus,
              wristCm: Number(o.wristCm).toFixed(1),
              count: (o.beads || []).length,
              totalPrice: o.totalPrice,
              contact: o.contact,
              note: o.note,
              time: self.fmt(o.createdAt),
            };
          }),
        });
      })
      .catch(function () {
        self.setData({ error: true });
      });
  },

  fmt: function (iso) {
    if (!iso) return "";
    var d = new Date(iso);
    var p = function (n) {
      return n < 10 ? "0" + n : "" + n;
    };
    return (
      d.getFullYear() +
      "/" +
      (d.getMonth() + 1) +
      "/" +
      d.getDate() +
      " " +
      p(d.getHours()) +
      ":" +
      p(d.getMinutes())
    );
  },

  goInspiration: function () {
    wx.switchTab({ url: "/pages/inspiration/inspiration" });
  },
  goWorkshop: function () {
    wx.switchTab({ url: "/pages/workshop/workshop" });
  },
});
