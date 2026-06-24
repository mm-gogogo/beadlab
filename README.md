# 串物研究所 · Bead Lab

**在线 DIY 手链定制工坊** — 圆盘可视化排珠设计器，支持水晶串珠、编绳手链、链条款三种类型，配套 PocketBase 后台与微信小程序，Web / 小程序双端复用同一后端。

🔗 **线上体验**：[https://beadlab.hahaha.chat](https://beadlab.hahaha.chat)

![工坊截图](ScreenShot_2026-06-12_095244_751.png)

---

## 功能一览

### 工坊（设计器）
- **圆盘画布 + SVG 排珠**：按「手围 + 珠径」自动计算排布角度，所见即所得
- **三种手链类型**（后台可增删）：水晶满串、编绳手链、链条款
- **素材库**：主珠 / 隔片 / 异形珠 / 配饰 / 吊坠分类，带价格 + 热销角标 + 寓意卡（ⓘ）
- **圆盘操作**：点击上珠、拖拽重排、前移/后移/复制/移除、撤销
- **实时计价**：素材价 + 工费合计、手围适配范围提示
- **手围测量引导**：量法图示 + 尺码对照表

### 智能搭配
- **✨ 随心一串**：色彩和谐策略 + 节奏模板，珠子从盘心**径向飞入**动效
- **按预算配**：输入预算快捷选 ¥108/168/268/388，多次采样取最贴近方案

### 灵感广场
- 后台标记 `featured` 的精选方案橱窗：实拍图 + 故事 + 标签 + 价格（内置 6 个，自动播种）
- 「套用改款」带回工坊继续编辑，或「立即定制」直接下单

### 方案 & 订单
- 生成方案卡：预览图、色板、STRUCTURE 材料清单、命名保存
- 方案详情：手围调节滑条 + 按方案下单
- 订单状态由后台管理（待确认 → 制作中 → 已发货 → 已完成）

### 分享卡片
- 导出竖版精美长图（实拍珠串 + 材料清单 + 价格 + slogan），实拍图内联进 SVG 后经 canvas 导出高清 PNG

### 后台（PocketBase Admin）
- 自带可视化 Admin UI（`/_/`），表结构与种子数据由迁移声明
- **product_types**：手链类型 / 基底样式 / 工费 / 默认手围
- **materials**：价格 / 珠径 / 形状 / 双色渐变 / 质感 / 实拍图 / 寓意 / 功效 / 标签 / 热销
- **designs**：精选(featured) / 故事 / 主题标签 — 标记即进灵感广场
- **orders**：订单查看与状态流转

---

## 技术栈

| 端 | 技术 |
|---|---|
| Web 前端 | Next.js 16 · React 19 · TypeScript · SVG |
| 后台 | **PocketBase**（Go 单二进制 + SQLite + 内置 Admin，自动 REST API） |
| 微信小程序 | 原生小程序 · Canvas 2D · requestAnimationFrame |
| 微信服务端胶水 | PocketBase pb_hooks（`code2session` 登录 + `stable_token` 缓存） |
| 生产部署 | Docker Compose · Cloudflare Tunnel |

> **后端为什么是 PocketBase？** 原型期用过 Strapi（Node，运行 ~300–500MB），对这个 5 模型的小项目偏重。
> 换成 PocketBase：**单个 ~30MB 二进制、内存 ~50MB、零依赖**，自带 Admin UI 与自动 REST API，
> 扩展用 `pb_hooks`（JS）即可写微信服务端逻辑。详见 [`pocketbase/README.md`](pocketbase/README.md)。
> 旧 Strapi 后端保留在 `backend/`（已弃用，仅作参考）。

---

## 目录结构

```
pocketbase/     PocketBase 后端（pb_migrations 数据模型+种子，pb_hooks 微信胶水）
frontend/       Next.js 16（Web 设计器、方案、订单、灵感广场）
miniprogram/    微信小程序（Canvas 设计器，功能/动画与 Web 一致）
backend/        旧 Strapi 后端（已弃用，保留参考）
scripts/        辅助脚本（AI 生图等）
docker-compose.prod.yml   生产部署（pocketbase + frontend）
```

---

## 本地开发

### 环境要求
- Node.js ≥ 20（前端）
- PocketBase 二进制（见下，~30MB，无其它依赖）

### 1. 启动后端（PocketBase）

```bash
cd pocketbase
# 首次：下载二进制（按平台选择，详见 pocketbase/README.md）
curl -fL https://github.com/pocketbase/pocketbase/releases/download/v0.39.4/pocketbase_0.39.4_darwin_arm64.zip -o pb.zip
unzip -o pb.zip && rm pb.zip && chmod +x pocketbase

./pocketbase serve --http=127.0.0.1:8090
#   首次启动自动执行迁移：建 5 张表 + 写入种子（3 类型/5 分类/30 素材）+ 6 个灵感广场精选方案
#   Admin UI : http://127.0.0.1:8090/_/   （首次创建超级管理员）
```

### 2. 启动前端（Next.js）

```bash
cd frontend
npm install
npm run dev          # → http://localhost:41338
```

前端通过 `next.config.ts` 把 `/pb/*` 代理到 PocketBase（默认 `http://127.0.0.1:8090`，
可用环境变量 `PB_URL` 覆盖），跨端口无 CORS。`frontend/lib/api.ts` 把 PocketBase 记录
重塑成应用期望的形状（`documentId` / `createdAt` / `category` / `imageUrl`），业务组件无需改动。

---

## 生产部署（Docker）

### 前置条件
- Docker & Docker Compose
- 一个名为 `manyan_default` 的外部 Docker 网络（供 Cloudflare Tunnel 等反代）；其它方案改 `docker-compose.prod.yml` 的 `hahanet`

### 部署

```bash
# 可选：配置微信密钥（不配则 /api/wx/* 返回 501，不影响其它功能）
export WX_APPID=wx_xxx WX_SECRET=xxxxxxxx

docker compose -f docker-compose.prod.yml up -d --build
```

- 数据持久化在 named volume `beadlab-pb-data`（含 SQLite 数据库与上传文件）
- PocketBase 仅在 `internal` 网络，不对外暴露；前端经 `internal` 反代到它

### 架构

```
[用户] → Cloudflare Tunnel → beadlab(frontend:Next.js)
                                   ↓ /pb/* 代理
                              beadlab-pb(PocketBase :8090)
                                   ↓
                              SQLite + uploads(pb_data 卷)
```

> ⚠️ **从旧 Strapi 切换的数据迁移**：新 compose 启动的是全新 PocketBase（自动播种种子数据），
> 线上 Strapi 里已有的真实订单/用户方案/上传图**不会自动带过来**。若需保留，请单独导出 Strapi
> 数据并写入 PocketBase（订单/方案是普通 JSON，可脚本批量 POST 到 `/api/collections/*/records`）。

---

## 微信小程序

`miniprogram/` 是与 Web 版**功能、动画、视觉完全一致**的微信小程序实现，共用同一个 PocketBase 后端。

```bash
# 1. 先启动后端
cd pocketbase && ./pocketbase serve --http=0.0.0.0:8090

# 2. 微信开发者工具「导入项目」→ 选择 miniprogram/ 目录，AppID 选「测试号」
# 3. 「详情 → 本地设置」勾选「不校验合法域名」
```

真机预览时把 `miniprogram/utils/api.js` 的 `HOST` 改为电脑局域网 IP（如 `http://192.168.x.x:8090`）。
详见 [`miniprogram/README.md`](miniprogram/README.md)。

### 微信服务端登录（已就绪，配密钥即用）

微信小程序「必须由服务端完成」的部分（AppSecret 不下发客户端）已在 `pocketbase/pb_hooks/wechat.pb.js` 实现：

| 接口 | 作用 |
|---|---|
| `POST /api/wx/login` `{code}` | `wx.login` 的 code → `code2session` 换 openid → 找/建用户 → 返回 PocketBase token |
| `GET /api/wx/token-status` | 获取并缓存全局 `access_token`（新版 `stable_token`，幂等带过期） |

> 当前业务（橱窗/方案/下单）不强制登录，与旧版行为一致；配置 `WX_APPID/WX_SECRET` 后即可启用登录。
> 后续接微信支付，在 pb_hooks 加回调验签 + AES-256-GCM 解密即可，同一套思路。

---

## 关键实现

- **`frontend/lib/ringLayout.ts`** — 排珠算法：目标周长 = 手围 + 1.2cm 松量，按珠径折算弧长角度顺序排布
- **`frontend/components/Bead.tsx`** — 程序化珠子渲染：径向渐变 + 高光模拟水晶/金属/磨砂质感，无需切图
- **`frontend/lib/generator.ts`** — 随心配/按预算算法：色彩和谐(HSL)筛选 + 节奏模板 + 多次采样贴预算
- **`frontend/lib/api.ts`** — PocketBase REST 适配层：把原生记录重塑成应用类型，组件零改动
- **`pocketbase/pb_migrations/`** — 数据模型 + 种子（可复现，首次启动自动执行）
- **`pocketbase/pb_hooks/wechat.pb.js`** — 微信 `code2session` 登录 + `stable_token` 缓存

---

## License

MIT
