# 串物研究所 · PocketBase 后端

替代原 Strapi 的轻量后端：单个 Go 二进制 + SQLite + 自带 Admin UI，自动 REST API。
数据模型、种子数据、公开读写规则全部由 `pb_migrations/` 声明（可复现）；微信小程序服务端胶水在 `pb_hooks/`。

## 为什么是 PocketBase

| | Strapi（旧） | PocketBase（新） |
|---|---|---|
| 运行体积 | ~300–500MB 内存、Node 构建 | **单二进制 ~15MB / 内存 ~50MB** |
| 数据库 | SQLite/MySQL/PG | SQLite（内嵌，单机足够本项目） |
| Admin | React 面板（需构建） | 内置 Svelte 面板，开箱即用 |
| 扩展 | 插件/controller | **pb_hooks（JS）+ Go 框架两条路** |
| 微信胶水 | 自写 plugin | pb_hooks 几十行（见下） |

## 目录

```
pocketbase            # 二进制（gitignore，见下方获取方式）
pb_migrations/        # 数据模型 + 种子（JS 迁移，按文件名顺序执行，仅一次）
  1700000000_init_schema.js   5 个 collection 的 schema + 公开读写规则
  1700000001_seed_data.js     3 类型 / 5 分类 / 30 素材（含寓意）
  1700000002_wechat.js        wx_users(auth) / wx_tokens(缓存)
pb_hooks/
  wechat.pb.js        微信 code2session 登录 + stable_token 缓存
pb_data/              # 运行后生成：SQLite 数据库 + 上传文件（gitignore）
```

## 获取二进制

```bash
# 方式 A：官网下载（按平台选择）
#   https://github.com/pocketbase/pocketbase/releases  →  pocketbase_<ver>_darwin_arm64.zip 等
#   解压后把 pocketbase 可执行文件放到本目录
curl -fL https://github.com/pocketbase/pocketbase/releases/download/v0.39.4/pocketbase_0.39.4_darwin_arm64.zip -o pb.zip
unzip -o pb.zip && rm pb.zip && chmod +x pocketbase

# 方式 B：Docker（见根目录 docker-compose.prod.yml）
```

## 启动

```bash
cd pocketbase
./pocketbase serve --http=0.0.0.0:8090
#   Admin UI : http://127.0.0.1:8090/_/      （首次创建超级管理员）
#   REST API : http://127.0.0.1:8090/api/collections/<name>/records
```

首次 `serve` 会自动执行 `pb_migrations/` 下所有迁移：建表 + 写入种子。

常用命令：

```bash
./pocketbase migrate up        # 手动执行待应用迁移
./pocketbase migrate down 1    # 回滚最近 1 个迁移
./pocketbase superuser create EMAIL PASS   # 命令行建管理员
```

## REST API 速览（公开只读 / 方案·订单可创建）

```
GET  /api/collections/product_types/records?sort=sort
GET  /api/collections/material_categories/records?sort=sort
GET  /api/collections/materials/records?filter=(active=true)&expand=category&sort=-diameterMm,-price&perPage=200
GET  /api/collections/designs/records?filter=(featured=true)&sort=sort,-created
POST /api/collections/designs/records      # 保存方案
POST /api/collections/orders/records       # 下单
```

前端 `frontend/lib/api.ts` 与小程序 `miniprogram/utils/api.js` 已对接，并把返回重塑成
`{documentId, createdAt, category, imageUrl}` 形状，业务组件无需改动。

## 微信小程序服务端胶水

`pb_hooks/wechat.pb.js` 提供小程序「必须由服务端完成」的部分（AppSecret 永不下发客户端）：

```bash
# 配置（写入环境变量或 .env，二者缺一时接口返回 501，不影响其它功能）
export WX_APPID=wx_xxx
export WX_SECRET=xxxxxxxx
```

| 接口 | 作用 |
|---|---|
| `POST /api/wx/login` `{code}` | 小程序 `wx.login` 的 code → `code2session` 换 openid → 找/建 `wx_users` → 返回 PocketBase token |
| `GET /api/wx/token-status` | 获取并缓存全局 `access_token`（新版 `stable_token`，幂等带过期），仅返回是否就绪 |

> 当前业务（橱窗/方案/下单）不强制登录，与旧版行为一致；微信登录作为「已就绪、配好密钥即用」的扩展点。
> 后续接微信支付：在 `pb_hooks` 加 `POST /api/wx/pay/notify` 验签 + AES-256-GCM 解密回调即可，同一套思路。

## 生产注意

- 小程序正式版要求服务器域名为 **HTTPS + 已 ICP 备案**；`localhost`/IP/未备案域名仅开发期可用。
- `pb_data/` 需持久化（Docker 用 volume）；上传文件在 `pb_data/storage`。
- 数据备份：直接备份 `pb_data/data.db`，或加 Litestream 做实时复制。
