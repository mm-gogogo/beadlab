export default defineAppConfig({
  pages: [
    "pages/workshop/index",
    "pages/inspiration/index",
    "pages/designs/index",
    "pages/orders/index",
    "pages/design-detail/index",
  ],
  window: {
    navigationBarTitleText: "串物研究所 · Bead Lab",
    navigationBarBackgroundColor: "#f4f0e7",
    navigationBarTextStyle: "black",
    backgroundColor: "#ece6da",
  },
  tabBar: {
    color: "#9a9182",
    selectedColor: "#44584a",
    backgroundColor: "#f4f0e7",
    borderStyle: "white",
    list: [
      { pagePath: "pages/workshop/index", text: "工坊" },
      { pagePath: "pages/inspiration/index", text: "灵感" },
      { pagePath: "pages/designs/index", text: "方案" },
      { pagePath: "pages/orders/index", text: "订单" },
    ],
  },
});
