// 后端：PocketBase REST（小程序直连，无代理层）。
// - 开发者工具「模拟器」：localhost 可用（需勾选「不校验合法域名」）。
// - 真机预览/真机调试：localhost 指向手机本身，连不到电脑！必须用电脑的局域网 IP，
//   且手机与电脑在同一 WiFi（用 `ipconfig getifaddr en0` 查 IP 改这里）。
// - 正式发布：改成你的 https 域名，并在小程序后台「服务器域名」配置 request/downloadFile。
const HOST = "http://192.168.40.212:8090";
const COL = HOST + "/api/collections";

function toAbs(url) {
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : HOST + url;
}

// 通用请求；返回 PocketBase 原始 JSON
function request(url, options) {
  options = options || {};
  return new Promise((resolve, reject) => {
    wx.request({
      url: url,
      method: options.method || "GET",
      data: options.data,
      header: { "Content-Type": "application/json" },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject(new Error("API " + url + " -> " + res.statusCode));
        }
      },
      fail: (e) => reject(e),
    });
  });
}

function listRecords(collection, query) {
  return request(COL + "/" + collection + "/records?" + query).then(
    (r) => (r && r.items) || []
  );
}

function getRecord(collection, id, query) {
  return request(
    COL + "/" + collection + "/records/" + id + (query ? "?" + query : "")
  );
}

function createRecord(collection, data) {
  return request(COL + "/" + collection + "/records", {
    method: "POST",
    data: data,
  });
}

function qs(params) {
  return Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .map((k) => k + "=" + encodeURIComponent(String(params[k])))
    .join("&");
}

// ---- 重塑：PocketBase record → 小程序期望形状（补 documentId / createdAt）----

function mapCategory(r) {
  return { documentId: r.id, name: r.name, slug: r.slug, sort: r.sort || 0 };
}

function mapProductType(r) {
  return {
    documentId: r.id,
    name: r.name,
    slug: r.slug,
    baseStyle: r.baseStyle,
    laborCost: r.laborCost || 0,
    minWristCm: r.minWristCm != null ? r.minWristCm : 13,
    maxWristCm: r.maxWristCm != null ? r.maxWristCm : 20,
    defaultWristCm: r.defaultWristCm != null ? r.defaultWristCm : 16,
    description: r.description || "",
    sort: r.sort || 0,
  };
}

function materialImage(r) {
  if (r.photo) return HOST + "/api/files/materials/" + r.id + "/" + r.photo;
  return toAbs(r.imageUrl || null);
}

function mapMaterial(r) {
  const cat = r.expand && r.expand.category;
  return {
    documentId: r.id,
    name: r.name,
    price: r.price,
    diameterMm: r.diameterMm,
    shape: r.shape,
    colorA: r.colorA || "#e8e4da",
    colorB: r.colorB || "#8d857a",
    finish: r.finish || "glossy",
    stock: r.stock != null ? r.stock : 999,
    active: r.active !== false,
    category: cat ? mapCategory(cat) : null,
    imageUrl: materialImage(r),
    meaning: r.meaning || null,
    benefit: r.benefit || null,
    tags: r.tags || null,
    hot: !!r.hot,
  };
}

function mapDesign(r) {
  const beads = (r.beads || []).map((b) =>
    Object.assign({}, b, { imageUrl: toAbs(b.imageUrl) })
  );
  return {
    documentId: r.id,
    name: r.name,
    wristCm: r.wristCm,
    beads: beads,
    totalPrice: r.totalPrice,
    productTypeSlug: r.productTypeSlug || "",
    productTypeName: r.productTypeName || "",
    laborCost: r.laborCost || 0,
    createdAt: r.created || "",
    featured: !!r.featured,
    story: r.story || null,
    tag: r.tag || null,
    sort: r.sort || 0,
  };
}

function mapOrder(r) {
  return {
    documentId: r.id,
    designName: r.designName,
    beads: r.beads || [],
    wristCm: r.wristCm,
    totalPrice: r.totalPrice,
    contact: r.contact,
    note: r.note || "",
    orderStatus: r.orderStatus || "pending",
    productTypeName: r.productTypeName || "",
    createdAt: r.created || "",
  };
}

// ---- 公开 API（函数名与返回保持不变）----

function fetchProductTypes() {
  return listRecords("product_types", qs({ sort: "sort", perPage: 50 })).then(
    (l) => l.map(mapProductType)
  );
}

function fetchCategories() {
  return listRecords(
    "material_categories",
    qs({ sort: "sort", perPage: 50 })
  ).then((l) => l.map(mapCategory));
}

function fetchMaterials() {
  return listRecords(
    "materials",
    qs({
      filter: "active=true",
      sort: "-diameterMm,-price",
      expand: "category",
      perPage: 200,
    })
  ).then((l) => l.map(mapMaterial));
}

function fetchDesigns() {
  return listRecords(
    "designs",
    qs({ filter: "featured=false", sort: "-created", perPage: 100 })
  ).then((l) => l.map(mapDesign));
}

function fetchFeaturedDesigns() {
  return listRecords(
    "designs",
    qs({ filter: "featured=true", sort: "sort,-created", perPage: 50 })
  ).then((l) => l.map(mapDesign));
}

function fetchDesign(documentId) {
  return getRecord("designs", documentId).then(mapDesign);
}

function saveDesign(input) {
  return createRecord("designs", input).then(mapDesign);
}

function fetchOrders() {
  return listRecords("orders", qs({ sort: "-created", perPage: 100 })).then(
    (l) => l.map(mapOrder)
  );
}

function createOrder(input) {
  return createRecord(
    "orders",
    Object.assign({ orderStatus: "pending" }, input)
  ).then(mapOrder);
}

module.exports = {
  HOST,
  toAbs,
  fetchProductTypes,
  fetchCategories,
  fetchMaterials,
  fetchDesigns,
  fetchFeaturedDesigns,
  fetchDesign,
  saveDesign,
  fetchOrders,
  createOrder,
};
