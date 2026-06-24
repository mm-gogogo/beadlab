/// <reference path="../pb_data/types.d.ts" />

// 灵感广场精选方案（featured designs）：从素材库构造 6 个橱窗方案，自动播种。
// 逻辑移植自原 scripts/seed-showcase.mjs（招财进宝 / 温柔以待 / 海屿清风 / 禅意素白 / 紫气东来 / 暖茶复古）。

migrate(
  (app) => {
    const LABOR = 15;
    const WRIST = 16;
    const TARGET_MM = (WRIST + 1.2) * 10;

    const RECIPES = [
      { name: "招财进宝", tag: "招财旺事业", story: "黑发晶聚气、虎眼石招财，金棕与墨色交织，给野心一点底气。", main: "黑发晶 8mm", alt: "虎眼石 8mm", spacer: "鎏银隔片 4mm", focal: "琥珀随形" },
      { name: "温柔以待", tag: "招正缘暖人缘", story: "粉晶与月光的温柔渐变，招正缘、暖人缘，像春日初遇。", main: "粉水晶 8mm", alt: "灰月光 8mm", spacer: "鎏银隔片 4mm", focal: "白玉方珠 9mm" },
      { name: "海屿清风", tag: "平静好沟通", story: "海蓝与月光蓝晕，平复心绪、顺畅沟通，把大海戴在腕间。", main: "海蓝宝 8mm", alt: "白水晶 8mm", spacer: "黄铜隔片 4mm", focal: "拉长石 8mm" },
      { name: "禅意素白", tag: "净化守平安", story: "素白与墨灰，极简禅意，净化磁场、安住当下。", main: "白水晶 8mm", alt: "银曜石 8mm", spacer: "黑玛瑙隔珠 4mm", focal: "白玉方珠 9mm" },
      { name: "紫气东来", tag: "增智慧助学业", story: "深紫凝神、增益智慧，配鎏银小葫芦收纳福气，学业事业两相宜。", main: "紫水晶 8mm", alt: "白水晶 8mm", spacer: "鎏银隔片 4mm", focal: "鎏银小葫芦" },
      { name: "暖茶复古", tag: "聚财稳心神", story: "茶色与琥珀光，复古暖调，聚财守财、稳定情绪。", main: "茶水晶 8mm", alt: "虎眼石 8mm", spacer: "黄铜隔片 4mm", focal: "黑檀桶珠 9mm" },
    ];

    // 素材按名索引（取自已播种的 materials）
    const byName = {};
    for (const r of app.findAllRecords("materials")) {
      byName[r.getString("name")] = {
        materialDocId: r.id,
        name: r.getString("name"),
        price: r.getFloat("price"),
        diameterMm: r.getFloat("diameterMm"),
        shape: r.getString("shape"),
        colorA: r.getString("colorA"),
        colorB: r.getString("colorB"),
        finish: r.getString("finish"),
        imageUrl: r.getString("imageUrl") || null,
      };
    }

    const buildBeads = (recipe) => {
      const main = byName[recipe.main];
      const alt = byName[recipe.alt];
      const spacer = byName[recipe.spacer];
      const focal = byName[recipe.focal];
      if (!main || !alt || !spacer) throw new Error("配方缺素材: " + recipe.name);

      const unit = [main, main, alt, spacer];
      const focalGroup = focal ? [spacer, focal, spacer] : [];
      const focalLen = focalGroup.reduce((s, m) => s + m.diameterMm, 0);

      const beads = [];
      let len = 0;
      let i = 0;
      while (len + focalLen < TARGET_MM - 4) {
        const m = unit[i % unit.length];
        beads.push(m);
        len += m.diameterMm;
        i++;
        if (i > 60) break;
      }
      if (focalGroup.length) {
        beads.splice(Math.floor(beads.length / 2), 0, ...focalGroup);
      }
      // bead 快照（与前端 DesignBead 结构一致）
      return beads.map((m) => ({
        materialDocId: m.materialDocId,
        name: m.name,
        price: m.price,
        diameterMm: m.diameterMm,
        shape: m.shape,
        colorA: m.colorA,
        colorB: m.colorB,
        finish: m.finish,
        imageUrl: m.imageUrl,
      }));
    };

    const col = app.findCollectionByNameOrId("designs");
    for (let i = 0; i < RECIPES.length; i++) {
      const r = RECIPES[i];
      const beads = buildBeads(r);
      const totalPrice = beads.reduce((s, b) => s + b.price, 0) + LABOR;
      const rec = new Record(col);
      rec.set("name", r.name);
      rec.set("wristCm", WRIST);
      rec.set("beads", beads);
      rec.set("totalPrice", totalPrice);
      rec.set("productTypeSlug", "crystal-beads");
      rec.set("productTypeName", "水晶串珠");
      rec.set("laborCost", LABOR);
      rec.set("featured", true);
      rec.set("story", r.story);
      rec.set("tag", r.tag);
      rec.set("sort", i);
      app.save(rec);
    }
  },
  (app) => {
    const names = ["招财进宝", "温柔以待", "海屿清风", "禅意素白", "紫气东来", "暖茶复古"];
    for (const n of names) {
      try {
        const rec = app.findFirstRecordByFilter("designs", "name = {:n} && featured = true", { n });
        if (rec) app.delete(rec);
      } catch (_) {}
    }
  }
);
