/// <reference path="../pb_data/types.d.ts" />

// 串物研究所 · Bead Lab —— PocketBase 数据模型
// 对应原 Strapi 的 5 个 collection：material_categories / product_types / materials / designs / orders
// v0.23+ JSVM 语法：字段为扁平结构（非 options 嵌套）；created/updated 用 autodate 显式声明。

migrate(
  (app) => {
    const TS = (extra = {}) => [
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ...(extra.fields || []),
    ];

    // ---- 1. 素材分类 material_categories ----
    const categories = new Collection({
      type: "base",
      name: "material_categories",
      listRule: "",
      viewRule: "",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "name", type: "text", required: true, max: 50 },
        { name: "slug", type: "text", required: true, max: 50 },
        { name: "sort", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_matcat_slug ON material_categories (slug)",
      ],
    });
    app.save(categories);

    // ---- 2. 手链类型 product_types ----
    const productTypes = new Collection({
      type: "base",
      name: "product_types",
      listRule: "",
      viewRule: "",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "name", type: "text", required: true, max: 50 },
        { name: "slug", type: "text", required: true, max: 50 },
        { name: "baseStyle", type: "select", required: true, maxSelect: 1, values: ["beads", "cord", "chain"] },
        { name: "laborCost", type: "number", min: 0 },
        { name: "minWristCm", type: "number" },
        { name: "maxWristCm", type: "number" },
        { name: "defaultWristCm", type: "number" },
        { name: "description", type: "text", max: 500 },
        { name: "sort", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_ptype_slug ON product_types (slug)",
      ],
    });
    app.save(productTypes);

    // ---- 3. 素材 materials（category 关联 material_categories）----
    const catCol = app.findCollectionByNameOrId("material_categories");
    const materials = new Collection({
      type: "base",
      name: "materials",
      listRule: "",
      viewRule: "",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "name", type: "text", required: true, max: 100 },
        { name: "price", type: "number", required: true, min: 0 },
        { name: "diameterMm", type: "number", required: true, min: 1 },
        { name: "shape", type: "select", required: true, maxSelect: 1, values: ["round", "square", "barrel", "rondelle", "drop", "charm"] },
        { name: "colorA", type: "text", max: 20 },
        { name: "colorB", type: "text", max: 20 },
        { name: "finish", type: "select", maxSelect: 1, values: ["glossy", "matte", "metal", "clear"] },
        { name: "stock", type: "number", onlyInt: true, min: 0 },
        { name: "active", type: "bool" },
        { name: "category", type: "relation", required: false, collectionId: catCol.id, cascadeDelete: false, maxSelect: 1 },
        { name: "photo", type: "file", maxSelect: 1, mimeTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"], maxSize: 5242880 },
        { name: "imageUrl", type: "text", max: 500 },
        { name: "meaning", type: "text", max: 1000 },
        { name: "benefit", type: "text", max: 100 },
        { name: "tags", type: "json", maxSize: 100000 },
        { name: "hot", type: "bool" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(materials);

    // ---- 4. 设计方案 designs ----
    const designs = new Collection({
      type: "base",
      name: "designs",
      listRule: "",
      viewRule: "",
      createRule: "",
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "name", type: "text", required: true, max: 100 },
        { name: "wristCm", type: "number", required: true },
        { name: "beads", type: "json", required: true, maxSize: 2000000 },
        { name: "totalPrice", type: "number", required: true },
        { name: "productTypeSlug", type: "text", max: 50 },
        { name: "productTypeName", type: "text", max: 50 },
        { name: "laborCost", type: "number" },
        { name: "featured", type: "bool" },
        { name: "story", type: "text", max: 1000 },
        { name: "tag", type: "text", max: 50 },
        { name: "sort", type: "number", onlyInt: true },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(designs);

    // ---- 5. 订单 orders ----
    const orders = new Collection({
      type: "base",
      name: "orders",
      listRule: "",
      viewRule: "",
      createRule: "",
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "designName", type: "text", required: true, max: 100 },
        { name: "beads", type: "json", required: true, maxSize: 2000000 },
        { name: "wristCm", type: "number", required: true },
        { name: "totalPrice", type: "number", required: true },
        { name: "contact", type: "text", required: true, max: 200 },
        { name: "note", type: "text", max: 1000 },
        { name: "orderStatus", type: "select", maxSelect: 1, values: ["pending", "confirmed", "shipped", "done", "cancelled"] },
        { name: "productTypeName", type: "text", max: 50 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(orders);
  },
  (app) => {
    for (const n of ["orders", "designs", "materials", "product_types", "material_categories"]) {
      try {
        app.delete(app.findCollectionByNameOrId(n));
      } catch (_) {}
    }
  }
);
