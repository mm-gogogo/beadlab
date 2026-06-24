# 串物研究所 · Taro 重构版小程序

用 **Taro 3.6（React + TSX）** 重构的微信小程序,与原生版(`miniprogram/`)、Web 版(`frontend/`)
**功能、动画、视觉完全一致**,复用同一个 Strapi 后台(`backend/`)。

## 为什么用 Taro

- 用 **React/TSX** 写小程序,与 Web 版(Next.js/React)同一套心智模型
- **算法与绘制引擎 100% 复用**:`ringLayout` / `generator` / `bead` / `beadCanvas` 是框架无关的纯 JS,
  从原生版原样复制——这是当初把它们抽成纯 JS 的回报
- 一份组件逻辑,未来可编译到 H5 / RN 等多端

## 运行

```bash
cd backend && npm run develop          # 先启动后台(已监听 0.0.0.0:41337)

cd taro
npm install
npm run build:weapp                    # 编译到 dist/
# 微信开发者工具「导入项目」选择 taro/ 目录(它会读 dist/)
# 本地设置勾「不校验合法域名」即可连本机后台
npm run dev:weapp                      # 开发模式(watch 自动重编译)
```

真机预览同原生版:把 `src/utils/api.ts` 的 `HOST` 改成电脑局域网 IP,手机与电脑同一 WiFi。

## 与原生版的对应

| 能力 | 原生 `miniprogram/` | Taro `taro/src/` |
| --- | --- | --- |
| 页面 | WXML/WXSS/JS | React 组件(`pages/*/index.tsx`) |
| 排珠 / 随心配 / 预算 | `utils/*.js` | 同一份 `utils/*.js`(复用) |
| Canvas 珠盘 + 全部动画 | `utils/beadCanvas.js` | 同一份(复用) |
| 后台请求 | `wx.request` | `Taro.request`(`utils/api.ts`) |
| 跨页「套用改款」 | `getApp().globalData` | `utils/store.ts` |

**功能对齐**:工坊设计器(canvas 点击加珠 / 选中工具条 / 拖拽重排 / 撤销 / 随心配 / 按预算 /
寓意卡 / 手围引导 / 生成方案)、灵感广场(精选 + 套用改款)、我的方案、方案详情(手围调节 /
下单 / 分享卡 canvas 导出)、订单。

**动画对齐**:珠子径向飞入 / 涟漪 / 金色粒子 / 流光扫过 / 星光 / 选中流光环 / 价格滚动 /
按钮呼吸——全部来自复用的 `beadCanvas.js`,与原生版同参数。链条款金属环为竖立椭圆环。

## 适配/布局

沿用原生版经多轮量化验证的方案:工坊珠盘按"宽 × 可用高度(0.40)取小"、素材抽屉钉底、
详情页限高、列表 canvas 精确到卡片内容宽、全局弹层加 iPhone 安全区、键盘弹起上移弹层、8 机型自适应。

## 目录

```
config/         Taro webpack5 编译配置(webpack 钉 5.78.0)
src/
  app.config.ts / app.tsx / app.css   入口、tabBar、全局样式
  utils/        ringLayout/generator/bead/beadCanvas(复用) + api.ts(Taro) + store.ts + types.ts
  pages/        workshop / inspiration / designs / design-detail / orders (React)
```

## 状态

5 个页面全部移植完成,`npm run build:weapp` 编译通过、`tsc` 类型检查干净。
可视化需在微信开发者工具导入查看(canvas 渲染与真机交互);算法与动画引擎与已验证的原生/Web 版同源。
