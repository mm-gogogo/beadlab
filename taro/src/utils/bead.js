// 素材 → 设计珠快照（与 Web 版 frontend/lib/bead.ts 一致）
function materialToBead(m) {
  return {
    materialDocId: m.documentId,
    name: m.name,
    price: m.price,
    diameterMm: m.diameterMm,
    shape: m.shape,
    colorA: m.colorA,
    colorB: m.colorB,
    finish: m.finish,
    imageUrl: m.imageUrl || null,
  };
}

// beads → 材料清单聚合（与 DesignSheet.groupBeads 一致）
function groupBeads(beads) {
  var map = {};
  var order = [];
  beads.forEach(function (b) {
    var key = b.materialDocId;
    if (map[key]) {
      map[key].count += 1;
    } else {
      map[key] = { bead: b, count: 1 };
      order.push(key);
    }
  });
  return order.map(function (k) {
    return map[k];
  });
}

function baseStyleFromSlug(slug) {
  slug = slug || "";
  if (slug.indexOf("cord") >= 0 || slug.indexOf("rope") >= 0) return "cord";
  if (slug.indexOf("chain") >= 0) return "chain";
  return "beads";
}

module.exports = {
  materialToBead: materialToBead,
  groupBeads: groupBeads,
  baseStyleFromSlug: baseStyleFromSlug,
};
