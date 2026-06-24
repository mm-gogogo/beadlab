/// <reference path="../pb_data/types.d.ts" />

// 微信胶水的共享逻辑。注意：PocketBase 的 pb_hooks 中，每个路由 handler 在独立 VM 上下文执行，
// 无法访问其它文件的顶层函数，因此公共逻辑放这里、在 handler 内用 require(`${__hooks}/wechat_lib.js`) 引入。
// 全局对象（$os/$http/Record 等）在函数被调用时（handler 上下文内）解析，模块顶层不引用它们。

const WX_API = "https://api.weixin.qq.com";

function wxEnv() {
  const appid = $os.getenv("WX_APPID");
  const secret = $os.getenv("WX_SECRET");
  return appid && secret ? { appid, secret } : null;
}

// 获取并缓存全局 access_token（新版 stable_token：幂等、2 小时有效、提前 5 分钟刷新）
function getStableToken(app) {
  const env = wxEnv();
  if (!env) throw new Error("WX_APPID/WX_SECRET 未配置");

  const now = Math.floor(Date.now() / 1000);
  let rec = null;
  try {
    rec = app.findFirstRecordByFilter("wx_tokens", "key = 'access_token'");
  } catch (_) {
    rec = null;
  }
  if (rec && rec.getInt("expiresAt") - 300 > now) {
    return rec.getString("token");
  }

  const res = $http.send({
    method: "POST",
    url: WX_API + "/cgi-bin/stable_token",
    body: JSON.stringify({
      grant_type: "client_credential",
      appid: env.appid,
      secret: env.secret,
    }),
    headers: { "Content-Type": "application/json" },
    timeout: 10,
  });
  const data = res.json;
  if (!data || !data.access_token) {
    throw new Error("stable_token 获取失败: " + JSON.stringify(data));
  }

  const col = app.findCollectionByNameOrId("wx_tokens");
  if (!rec) rec = new Record(col);
  rec.set("key", "access_token");
  rec.set("token", data.access_token);
  rec.set("expiresAt", now + (data.expires_in || 7200));
  app.save(rec);
  return data.access_token;
}

// 用 code 调 code2session 换 openid/session_key（必须服务端，AppSecret 不下发）
function code2session(env, code) {
  const res = $http.send({
    method: "GET",
    url:
      WX_API +
      "/sns/jscode2session?appid=" +
      env.appid +
      "&secret=" +
      env.secret +
      "&js_code=" +
      code +
      "&grant_type=authorization_code",
    timeout: 10,
  });
  return res.json || {};
}

module.exports = { WX_API, wxEnv, getStableToken, code2session };
