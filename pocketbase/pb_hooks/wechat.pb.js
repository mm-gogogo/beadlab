/// <reference path="../pb_data/types.d.ts" />

// 微信小程序服务端胶水（PocketBase pb_hooks 路由）
// —— 微信小程序「必须有自己的服务端」的那一段：AppSecret 永不下发客户端。
// 共享逻辑在 wechat_lib.js（handler 内 require，因每个 handler 是独立 VM 上下文）。
//
//   POST /api/wx/login        wx.login 的 code → code2session 换 openid → 找/建 wx_users → 返回 PB token
//   GET  /api/wx/token-status 获取并缓存全局 access_token（stable_token），仅返回是否就绪
//
// 未配置 WX_APPID / WX_SECRET 时返回 501，不影响其它功能。

// 1) 小程序登录
routerAdd("POST", "/api/wx/login", (e) => {
  const lib = require(`${__hooks}/wechat_lib.js`);
  const env = lib.wxEnv();
  if (!env) {
    return e.json(501, { error: "WeChat 未配置：请设置环境变量 WX_APPID / WX_SECRET" });
  }

  const body = e.requestInfo().body || {};
  const code = body.code;
  if (!code) return e.json(400, { error: "缺少 code" });

  const data = lib.code2session(env, code);
  if (!data.openid) {
    return e.json(400, { error: "code2session 失败", detail: data });
  }

  // 找/建用户（按 openid）
  let user = null;
  try {
    user = e.app.findFirstRecordByFilter("wx_users", "openid = {:openid}", { openid: data.openid });
  } catch (_) {
    user = null;
  }
  if (!user) {
    const col = e.app.findCollectionByNameOrId("wx_users");
    user = new Record(col);
    user.set("openid", data.openid);
    if (data.unionid) user.set("unionid", data.unionid);
    user.setPassword($security.randomString(30)); // 占位密码，仅 openid 登录
    e.app.save(user);
  }

  // 签发 PocketBase auth token（标准 SDK 可直接使用）
  return $apis.recordAuthResponse(e, user, "wechat");
});

// 2) access_token 缓存状态（不回传明文）
routerAdd("GET", "/api/wx/token-status", (e) => {
  const lib = require(`${__hooks}/wechat_lib.js`);
  const env = lib.wxEnv();
  if (!env) return e.json(501, { configured: false });
  try {
    const token = lib.getStableToken(e.app);
    return e.json(200, { configured: true, hasToken: !!token });
  } catch (err) {
    return e.json(500, { configured: true, error: String(err) });
  }
});
