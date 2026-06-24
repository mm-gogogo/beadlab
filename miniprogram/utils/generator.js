// 随心配 / 按预算搭配 —— 与 Web 版 frontend/lib/generator.ts 完全一致
var materialToBead = require("./bead").materialToBead;

var EASE_CM = 1.2;

function hexToHsl(hex) {
  var m = hex.replace("#", "");
  var r = parseInt(m.slice(0, 2), 16) / 255;
  var g = parseInt(m.slice(2, 4), 16) / 255;
  var b = parseInt(m.slice(4, 6), 16) / 255;
  var max = Math.max(r, g, b);
  var min = Math.min(r, g, b);
  var l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l };
  var d = max - min;
  var s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  var h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h: h, s: s, l: l };
}

function isNeutral(m) {
  return hexToHsl(m.colorB).s < 0.22;
}

function hueDistance(a, b) {
  var d = Math.abs(hexToHsl(a.colorB).h - hexToHsl(b.colorB).h);
  return Math.min(d, 360 - d);
}

function harmonious(a, b) {
  if (isNeutral(a) || isNeutral(b)) return true;
  return hueDistance(a, b) < 45;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sampleBeadsRing(pool, wristCm) {
  var mains = pool.mains,
    spacers = pool.spacers,
    focals = pool.focals;
  if (!mains.length) return null;

  var mainA = pick(mains);
  var harmonicMains = mains.filter(function (m) {
    return m.documentId !== mainA.documentId && harmonious(mainA, m);
  });
  var mainB = harmonicMains.length ? pick(harmonicMains) : null;
  var spacer = spacers.length ? pick(spacers) : null;
  var harmonicFocals = focals.filter(function (f) {
    return harmonious(mainA, f);
  });
  var focal =
    harmonicFocals.length && Math.random() < 0.75 ? pick(harmonicFocals) : null;

  var styles = [
    [mainA],
    mainB ? [mainA, mainA, mainB] : [mainA],
    spacer ? [mainA, spacer] : [mainA],
    mainB && spacer ? [mainA, spacer, mainB, spacer] : [mainA],
    mainB ? [mainA, mainB] : [mainA],
  ];
  var unit = pick(styles);

  var targetCm = wristCm + EASE_CM;
  var beads = [];
  var len = 0;

  var focalGroup = focal
    ? spacer
      ? [materialToBead(spacer), materialToBead(focal), materialToBead(spacer)]
      : [materialToBead(focal)]
    : [];
  var focalLen = focalGroup.reduce(function (s, b) {
    return s + b.diameterMm / 10;
  }, 0);

  var i = 0;
  while (len + focalLen < targetCm - 0.25) {
    var m = unit[i % unit.length];
    var next = m.diameterMm / 10;
    if (len + focalLen + next > targetCm + 0.3) break;
    beads.push(materialToBead(m));
    len += next;
    i++;
    if (i > 80) break;
  }

  var fillers = spacers
    .concat(
      mains.filter(function (m) {
        return m.diameterMm <= 6;
      })
    )
    .sort(function (a, b) {
      return a.diameterMm - b.diameterMm;
    });
  var guard = 0;
  while (len + focalLen < targetCm - 0.45 && fillers.length && guard < 20) {
    beads.push(materialToBead(fillers[0]));
    len += fillers[0].diameterMm / 10;
    guard++;
  }

  var ratio = (len + focalLen) / targetCm;
  if (ratio < 0.93 || ratio > 1.06) return null;

  if (focalGroup.length) {
    var mid = Math.floor(beads.length / 2);
    beads.splice.apply(beads, [mid, 0].concat(focalGroup));
  }
  return beads;
}

function sampleCluster(pool) {
  var mains = pool.mains,
    spacers = pool.spacers,
    focals = pool.focals;
  if (!mains.length) return null;
  var mainA = pick(mains);
  var harmonicFocals = focals.filter(function (f) {
    return harmonious(mainA, f);
  });
  var center =
    harmonicFocals.length && Math.random() < 0.7 ? pick(harmonicFocals) : mainA;
  var spacer = spacers.length ? pick(spacers) : null;
  var side = Math.random() < 0.5 ? 1 : 2;

  var left = [];
  for (var i = 0; i < side; i++) {
    left.push(materialToBead(mainA));
    if (spacer) left.push(materialToBead(spacer));
  }
  var right = left.slice().reverse();
  return left.concat([materialToBead(center)], right);
}

function generateRandom(materials, baseStyle, wristCm, laborCost, budget) {
  var usable = materials.filter(function (m) {
    return m.active && m.stock > 0;
  });
  var pool = {
    mains: usable.filter(function (m) {
      return m.category && m.category.slug === "main" && m.shape === "round";
    }),
    spacers: usable.filter(function (m) {
      return m.category && m.category.slug === "spacer";
    }),
    focals: usable.filter(function (m) {
      return (
        m.category &&
        (m.category.slug === "shaped" ||
          m.category.slug === "charm" ||
          m.category.slug === "pendant")
      );
    }),
  };

  var budgetPool = pool;
  if (budget) {
    var perCm = Math.max(1, (budget - laborCost) / (wristCm + EASE_CM));
    var mains = pool.mains.filter(function (m) {
      return m.price / (m.diameterMm / 10) <= perCm * 1.35;
    });
    var focals = pool.focals.filter(function (f) {
      return f.price <= budget * 0.3;
    });
    budgetPool = {
      mains: mains.length ? mains : pool.mains,
      spacers: pool.spacers,
      focals: focals,
    };
  }

  var attempts = budget ? 80 : 24;
  var best = null;
  var cheapest = null;

  for (var i = 0; i < attempts; i++) {
    var p = budget && i % 2 === 0 ? budgetPool : pool;
    var beads = baseStyle === "beads" ? sampleBeadsRing(p, wristCm) : sampleCluster(p);
    if (!beads || !beads.length) continue;
    var total =
      beads.reduce(function (s, b) {
        return s + b.price;
      }, 0) + laborCost;
    var r = { beads: beads, total: total, overBudget: false };

    if (!cheapest || total < cheapest.total) cheapest = r;

    if (budget) {
      if (total <= budget && (!best || total > best.total)) best = r;
    } else {
      if (!best || Math.random() < 0.5) best = r;
    }
  }

  if (budget && !best && cheapest) {
    return Object.assign({}, cheapest, { overBudget: true });
  }
  return best || cheapest;
}

module.exports = { generateRandom: generateRandom };
