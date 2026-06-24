/// <reference path="../pb_data/types.d.ts" />

// 种子数据：3 个手链类型 / 5 个素材分类 / 30 种素材（含寓意/功效/标签）
// 数据与原 Strapi backend/src/index.js 完全一致。迁移仅运行一次，幂等由 PocketBase 的 _migrations 表保证。

migrate(
  (app) => {
    const PRODUCT_TYPES = [
      { name: "水晶串珠", slug: "crystal-beads", baseStyle: "beads", laborCost: 15, minWristCm: 13, maxWristCm: 20, defaultWristCm: 16, sort: 1, description: "经典弹力线满珠串，珠子绕满一圈，手围由珠长决定" },
      { name: "编绳手链", slug: "braided-cord", baseStyle: "cord", laborCost: 25, minWristCm: 13, maxWristCm: 20, defaultWristCm: 15.5, sort: 2, description: "手工编绳为底，珠子集中在正面，可调节抽绳" },
      { name: "链条款", slug: "metal-chain", baseStyle: "chain", laborCost: 35, minWristCm: 13, maxWristCm: 20, defaultWristCm: 16, sort: 3, description: "金属细链为底，搭配少量主珠与吊饰" },
    ];

    const CATEGORIES = [
      { name: "主珠", slug: "main", sort: 1 },
      { name: "隔片", slug: "spacer", sort: 2 },
      { name: "异形珠", slug: "shaped", sort: 3 },
      { name: "配饰", slug: "charm", sort: 4 },
      { name: "吊坠", slug: "pendant", sort: 5 },
    ];

    // [name, category, price, diameterMm, shape, colorA, colorB, finish]
    const MATERIALS = [
      ["黑发晶 10mm", "main", 39, 10, "round", "#e8e4da", "#4a443c", "clear"],
      ["黑发晶 8mm", "main", 28, 8, "round", "#e8e4da", "#4a443c", "clear"],
      ["银曜石 8mm", "main", 12, 8, "round", "#cfcdc9", "#37332f", "glossy"],
      ["拉长石 8mm", "main", 18, 8, "round", "#b9bdc1", "#5a6470", "glossy"],
      ["灰月光 8mm", "main", 22, 8, "round", "#d8d5cf", "#8e8a82", "glossy"],
      ["白水晶 8mm", "main", 10, 8, "round", "#ffffff", "#d8d8d4", "clear"],
      ["茶水晶 8mm", "main", 15, 8, "round", "#c7a981", "#6b4f33", "clear"],
      ["粉水晶 8mm", "main", 12, 8, "round", "#f3d7d4", "#d9a8a4", "clear"],
      ["紫水晶 8mm", "main", 16, 8, "round", "#c9b3d9", "#7a5a98", "clear"],
      ["绿东陵 8mm", "main", 12, 8, "round", "#b9d4bb", "#5f8e66", "glossy"],
      ["海蓝宝 8mm", "main", 26, 8, "round", "#cfe4e6", "#8fb8bf", "clear"],
      ["虎眼石 8mm", "main", 14, 8, "round", "#d4a85c", "#7a5520", "glossy"],
      ["黑曜石 6mm", "main", 8, 6, "round", "#54504a", "#1c1a18", "glossy"],
      ["白水晶 6mm", "main", 8, 6, "round", "#ffffff", "#d8d8d4", "clear"],
      ["鎏银隔片 4mm", "spacer", 6, 4, "rondelle", "#f5f5f3", "#9c9c98", "metal"],
      ["黄铜隔片 4mm", "spacer", 4, 4, "rondelle", "#f0d9a8", "#a8802f", "metal"],
      ["黑玛瑙隔珠 4mm", "spacer", 5, 4, "rondelle", "#4a4644", "#1f1d1b", "glossy"],
      ["木质隔片 5mm", "spacer", 3, 5, "rondelle", "#b08a5e", "#74522e", "matte"],
      ["银曜石方珠 9mm", "shaped", 20, 9, "square", "#cfcdc9", "#3a3631", "glossy"],
      ["白玉方珠 9mm", "shaped", 22, 9, "square", "#f4f1e8", "#cfc8b4", "glossy"],
      ["茶晶随形 10mm", "shaped", 24, 10, "drop", "#c2a07a", "#5e4426", "clear"],
      ["黑檀桶珠 9mm", "shaped", 9, 9, "barrel", "#6e4f33", "#2f1f12", "matte"],
      ["鎏银小葫芦", "charm", 18, 8, "charm", "#f3f3f1", "#8f8f8b", "metal"],
      ["黄铜铃铛", "charm", 12, 7, "charm", "#f0d9a8", "#a8802f", "metal"],
      ["琥珀随形", "charm", 30, 9, "drop", "#e6b35a", "#a05f1d", "clear"],
      ["莲花吊坠", "pendant", 45, 14, "charm", "#f3ece0", "#c8a86a", "glossy"],
      ["平安扣", "pendant", 38, 15, "drop", "#eef0ef", "#b9c0bd", "glossy"],
      ["貔貅吊坠", "pendant", 58, 15, "charm", "#f2efe6", "#9a8f6f", "glossy"],
      ["白玉葫芦坠", "pendant", 42, 14, "charm", "#f6f3ea", "#d8cdb0", "glossy"],
      ["莲蓬银坠", "pendant", 26, 11, "charm", "#f3f3f1", "#9a9a96", "metal"],
    ];

    // 寓意/功效，按素材名前缀匹配。[meaning, benefit, tags, hot]
    const MEANINGS = {
      黑发晶: ["发丝如铁，气场全开。化解负能量、增强行动魄力，是事业人的护身石。", "招正财 · 辟邪", ["招财", "辟邪", "事业"], true],
      银曜石: ["温润内敛，吸纳浊气、安定心神，让纷乱的念头沉静下来。", "安神 · 辟邪", ["辟邪", "安神"], false],
      拉长石: ["转动间泛起蓝紫月光，开启灵感、招引贵人，是创作者的幸运石。", "招贵人 · 灵感", ["贵人", "灵感"], false],
      灰月光: ["如雾里月华，柔化人际、安抚情绪，助眠亦助桃花。", "助眠 · 桃花", ["桃花", "助眠"], false],
      白水晶: ["晶莹通透，净化磁场、百搭定心，被称为水晶之王。", "净化 · 百搭", ["净化", "百搭"], true],
      茶水晶: ["沉稳茶色，聚财守财、稳定情绪，让心安住当下。", "守财 · 安定", ["守财", "安定"], false],
      粉水晶: ["柔粉如初恋，招引正缘、温润人缘，是经典的恋爱运石。", "招正缘 · 人缘", ["桃花", "人缘"], true],
      紫水晶: ["高贵深紫，凝神专注、增益智慧，学业事业的灵性之石。", "智慧 · 专注", ["智慧", "事业"], false],
      绿东陵: ["翠润生机，招引偏财与机遇，好运常伴左右。", "招偏财 · 机遇", ["招财", "好运"], false],
      海蓝宝: ["澄澈海色，平复心绪、顺畅沟通，给你海一样的平静。", "沟通 · 平静", ["平静", "沟通"], false],
      虎眼石: ["金棕光带流转，助你果断决断、招财辟邪，领导者之石。", "招财 · 决断", ["招财", "辟邪"], false],
      黑曜石: ["深邃如夜，稳固根基、阻挡负能量于身外。", "辟邪 · 稳定", ["辟邪", "稳定"], false],
      鎏银隔片: ["银色点缀，调和色彩、提亮整串气质。", "点缀 · 调和", ["点缀"], false],
      黄铜隔片: ["暖金过渡，藏着复古质感的小心机。", "点缀 · 复古", ["点缀"], false],
      黑玛瑙隔珠: ["墨色稳重，沉淀气场、平衡整串能量。", "平衡 · 辟邪", ["辟邪", "点缀"], false],
      木质隔片: ["原木温润，带来质朴自然的呼吸感。", "自然 · 质朴", ["自然", "点缀"], false],
      银曜石方珠: ["方正利落，稳重有型的主角珠。", "稳重 · 造型", ["造型"], false],
      白玉方珠: ["温润如玉，方寸之间见君子之气。", "温润 · 君子", ["温润", "造型"], false],
      茶晶随形: ["天然随形，每一颗都独一无二。", "独特 · 自然", ["独特", "自然"], false],
      黑檀桶珠: ["沉香木色，质朴禅意的过渡珠。", "禅意 · 质朴", ["禅意"], false],
      鎏银小葫芦: ["葫芦谐音福禄，收纳福气、护佑平安。", "福禄 · 平安", ["平安", "福禄"], false],
      黄铜铃铛: ["清脆铃音，是驱邪报平安的灵动点睛。", "平安 · 灵动", ["平安"], false],
      琥珀随形: ["千年松脂凝成，安神辟邪、温暖招财。", "安神 · 招财", ["招财", "辟邪", "安神"], true],
      莲花吊坠: ["出淤泥而不染，清净纳福、护佑身心安宁。", "纳福 · 清心", ["平安", "福气"], true],
      平安扣: ["圆满无缺、扣住平安，保出入顺遂。", "平安 · 圆满", ["平安"], false],
      貔貅吊坠: ["只进不出的招财瑞兽，纳财镇宅。", "招财 · 镇宅", ["招财", "辟邪"], true],
      白玉葫芦坠: ["葫芦谐音福禄，温润白玉收纳福气。", "福禄 · 平安", ["平安", "福禄"], false],
      莲蓬银坠: ["多子多福的小银莲蓬，灵动点睛。", "多福 · 灵动", ["福气"], false],
    };

    const meaningFor = (name) => {
      const m = MEANINGS[name.split(" ")[0]];
      if (!m) return null;
      return { meaning: m[0], benefit: m[1], tags: m[2], hot: !!m[3] };
    };

    // 1) 手链类型
    const ptCol = app.findCollectionByNameOrId("product_types");
    for (const pt of PRODUCT_TYPES) {
      const rec = new Record(ptCol);
      for (const k in pt) rec.set(k, pt[k]);
      app.save(rec);
    }

    // 2) 素材分类
    const catCol = app.findCollectionByNameOrId("material_categories");
    const catId = {};
    for (const c of CATEGORIES) {
      const rec = new Record(catCol);
      rec.set("name", c.name);
      rec.set("slug", c.slug);
      rec.set("sort", c.sort);
      app.save(rec);
      catId[c.slug] = rec.id;
    }

    // 3) 素材
    const matCol = app.findCollectionByNameOrId("materials");
    for (const [name, cat, price, diameterMm, shape, colorA, colorB, finish] of MATERIALS) {
      const rec = new Record(matCol);
      rec.set("name", name);
      rec.set("price", price);
      rec.set("diameterMm", diameterMm);
      rec.set("shape", shape);
      rec.set("colorA", colorA);
      rec.set("colorB", colorB);
      rec.set("finish", finish);
      rec.set("stock", 999);
      rec.set("active", true);
      rec.set("category", catId[cat]);
      const mn = meaningFor(name);
      if (mn) {
        rec.set("meaning", mn.meaning);
        rec.set("benefit", mn.benefit);
        rec.set("tags", mn.tags);
        rec.set("hot", mn.hot);
      }
      app.save(rec);
    }
  },
  (app) => {
    // 回滚：清空种子数据（保留 collection 结构）
    for (const n of ["materials", "product_types", "material_categories"]) {
      const col = app.findCollectionByNameOrId(n);
      const recs = app.findAllRecords(n);
      for (const r of recs) app.delete(r);
    }
  }
);
