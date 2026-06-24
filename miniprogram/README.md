# 串物研究所 · 微信小程序版

与 Web 版（`frontend/`）**功能、动画、视觉完全一致**的微信小程序实现，复用同一个 PocketBase 后端（`pocketbase/`）。

## 运行步骤

1. **启动后端**（项目根目录）
   ```bash
   cd pocketbase && ./pocketbase serve --http=0.0.0.0:8090   # http://localhost:8090
   ```

2. **微信开发者工具导入项目**
   - 打开微信开发者工具 →「导入项目」
   - 目录选择本 `miniprogram/` 文件夹
   - AppID 选「测试号」（或填你自己的小程序 AppID）

3. **关闭域名校验**（开发期访问 localhost 后台）
   - 已在 `project.config.json` 设 `urlCheck: false`
   - 若仍被拦截：开发者工具右上角「详情 → 本地设置 → 不校验合法域名…」打勾

4. 模拟器即可看到工坊页。设计 → 生成方案 → 下单，数据进同一个后台，与 Web 端互通。

> 用 CLI 自动化编译/预览需先在「设置 → 安全设置 → 服务端口」开启服务端口（默认关闭）。

## 与 Web 版的一致性

| 能力 | Web (`frontend/`) | 小程序 (`miniprogram/`) |
| --- | --- | --- |
| 排珠算法 | `lib/ringLayout.ts` | `utils/ringLayout.js`（逐行移植） |
| 随心配 / 按预算 | `lib/generator.ts` | `utils/generator.js`（逐行移植） |
| 珠子渲染 | SVG (`Bead.tsx`) | Canvas 2D (`utils/beadCanvas.js`) |
| 飞入/涟漪/粒子/流光/星光 | CSS + SVG | Canvas `requestAnimationFrame` |
| 三种手链类型 / 寓意卡 / 热销 / 手围引导 | ✓ | ✓ |
| 素材分类（主珠/隔片/异形珠/配饰/吊坠） | ✓ | ✓（从后台动态拉取） |
| 链条款金属环（竖立椭圆环、长轴沿链走向） | ✓ | ✓ |
| 灵感广场 / 套用改款 / 撤销 / 拖拽重排 | ✓ | ✓ |
| 分享卡片导出 | SVG→canvas→PNG | Canvas→`canvasToTempFilePath`→转发/存相册 |

排珠角度、珠径折算、色彩和谐(HSL)、节奏模板、预算采样、动画时序（飞入 720ms 错峰 45ms、涟漪/粒子/星光/流光关键帧）均与 Web 版同参数。

## 目录

```
app.js / app.json / app.wxss      全局：tabBar 四页、设计 token
utils/
  api.js          wx.request 封装（自动把 /uploads 相对路径拼成绝对地址）
  ringLayout.js   排珠算法
  generator.js    随心配 / 按预算
  bead.js         素材→珠快照 / 材料聚合 / baseStyle 推断
  beadCanvas.js   Canvas 珠盘绘制 + 动画引擎（飞入/涟漪/粒子/流光/星光）
pages/
  workshop/       工坊（设计器，canvas 交互 + 智能搭配 + 寓意/手围弹层）
  inspiration/    灵感广场（精选方案 + 套用改款）
  designs/        我的方案
  design-detail/  方案详情（手围调节 + 下单 + 分享卡导出）
  orders/         我的订单
```

## 真机预览（重要）

真机上的 `localhost` 指向**手机自己**，连不到你的电脑，所以会报「素材库加载失败」。
两种解决方式：

### 方式 A：局域网 IP（最快，需手机与电脑同一 WiFi）
1. `utils/api.js` 的 `HOST` 已设为电脑局域网 IP `http://192.168.40.212:8090`。
   IP 变了就用 `ipconfig getifaddr en0`（Mac）/`ipconfig`（Win）重新查并改这里。
2. 手机连**和电脑同一个 WiFi**（别用蜂窝流量）。
3. 开发者工具「详情 → 本地设置」勾选：**不校验合法域名、web-view、TLS、HTTPS 证书**。
4. 点「预览」，手机扫码即可。

> PocketBase 用 `serve --http=0.0.0.0:8090` 即监听全网卡，局域网内可直接访问。

### 方式 B：内网穿透 https（手机不在同一 WiFi 时）
用 cpolar / ngrok 等把 `localhost:8090` 映射成一个 https 公网地址，
把 `HOST` 改成该地址即可（这种方式更稳，也接近线上）。

## 正式发布

- 把 `HOST` 改成你的 **https 域名**，在小程序管理后台「开发管理 → 服务器域名」
  配置 request 与 downloadFile 合法域名（实拍图走 downloadFile）。
- `canvas type="2d"` 需基础库 ≥ 2.9.0（`project.config.json` 已设 libVersion）。
