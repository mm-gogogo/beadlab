/// <reference path="../pb_data/types.d.ts" />

// 微信小程序服务端胶水所需的 collection：
//   wx_users  —— auth 类型，按 openid 唯一标识小程序用户（密码登录关闭，仅 openid 签发 token）
//   wx_tokens —— 缓存全局 access_token（stable_token）
// 配套逻辑见 pb_hooks/wechat.pb.js。未配置 WX_APPID/WX_SECRET 时这些表存在但不被使用。

migrate(
  (app) => {
    const wxUsers = new Collection({
      type: "auth",
      name: "wx_users",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      passwordAuth: { enabled: false, identityFields: [] },
      oauth2: { enabled: false },
      otp: { enabled: false },
      mfa: { enabled: false },
      fields: [
        { name: "openid", type: "text", required: true, max: 64 },
        { name: "unionid", type: "text", max: 64 },
        { name: "nickname", type: "text", max: 100 },
        { name: "avatar", type: "url", max: 500 },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_wxusers_openid ON wx_users (openid)"],
    });
    app.save(wxUsers);

    const wxTokens = new Collection({
      type: "base",
      name: "wx_tokens",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "key", type: "text", required: true, max: 50 },
        { name: "token", type: "text", max: 600 },
        { name: "expiresAt", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_wxtokens_key ON wx_tokens (key)"],
    });
    app.save(wxTokens);
  },
  (app) => {
    for (const n of ["wx_users", "wx_tokens"]) {
      try {
        app.delete(app.findCollectionByNameOrId(n));
      } catch (_) {}
    }
  }
);
