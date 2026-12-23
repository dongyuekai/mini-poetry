const meta = require("../data/meta");

function getCatalog() {
  const app = getApp();
  if (app && app.globalData && app.globalData.catalog) {
    return app.globalData.catalog;
  }
  return require("../data/catalog");
}

function coverOf(theme, card) {
  const name = theme || "landscape";
  return card ? `/assets/covers/${name}-card.jpg` : `/assets/covers/${name}.jpg`;
}

function findById(id) {
  return getCatalog().find((item) => item.id === id) || null;
}

function filterCatalog(query) {
  const q = query || {};
  return getCatalog().filter((item) => {
    if (q.category && item.category !== q.category) return false;
    if (q.collection && !(item.collections || []).includes(q.collection)) return false;
    if (q.author && item.author !== q.author) return false;
    if (q.keyword) {
      const key = q.keyword.trim();
      if (!key) return true;
      const blob = `${item.title}${item.author}${item.dynasty}${item.excerpt}${item.q || ""}${(item.collections || []).join("")}`;
      if (!blob.includes(key)) return false;
    }
    return true;
  });
}

function categoryName(id) {
  const found = (meta.categories || []).find((item) => item.id === id);
  return found ? found.name : "诗词";
}

function dailyPoem() {
  const list = getCatalog();
  if (!list.length) return null;
  const now = new Date();
  const seed = now.getFullYear() * 1000 + (now.getMonth() + 1) * 50 + now.getDate();
  return list[seed % list.length];
}

function recommend(limit) {
  const preferred = getCatalog().filter((item) => (item.collections || []).length);
  const pool = preferred.length ? preferred : getCatalog();
  const start = new Date().getDate() % Math.max(pool.length, 1);
  const out = [];
  for (let i = 0; i < pool.length && out.length < limit; i += 1) {
    out.push(pool[(start + i * 7) % pool.length]);
  }
  return out;
}

module.exports = {
  meta,
  getCatalog,
  coverOf,
  findById,
  filterCatalog,
  categoryName,
  dailyPoem,
  recommend
};
