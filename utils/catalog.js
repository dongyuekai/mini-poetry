const meta = require("../data/meta");
const primary = require("../data/primary");

function ensureExcerpt(list) {
  const rows = list || [];
  if (rows._excerptReady) return rows;
  rows.forEach((item) => {
    if (!item.excerpt) {
      item.excerpt = String(item.q || "").slice(0, 28);
    }
  });
  rows._excerptReady = true;
  return rows;
}

function getCatalog() {
  const app = getApp();
  if (app && app.globalData && app.globalData.catalog) {
    return ensureExcerpt(app.globalData.catalog);
  }
  return ensureExcerpt(require("../data/catalog"));
}

const COVER_THEMES = {
  plum: 1, moon: 1, snow: 1, spring: 1, waterfall: 1, bamboo: 1, willow: 1,
  lotus: 1, goose: 1, rain: 1, farewell: 1, boat: 1, river: 1, autumn: 1,
  landscape: 1, scholar: 1, dawn: 1, winter: 1, temple: 1, farm: 1,
  chrysanthemum: 1, peach: 1, frontier: 1
};

function coverOf(theme, card) {
  const name = COVER_THEMES[theme] ? theme : "landscape";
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

function shortDynasty(dynasty) {
  const name = String(dynasty || "");
  if (!name || name === "五代") return name;
  if (name.endsWith("代") && name.length > 1) return name.slice(0, -1);
  return name;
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

function decoratePrimaryPoem(entry, listKey) {
  const poem = findById(entry.id);
  if (!poem) return null;
  return {
    ...poem,
    title: entry.title || poem.title,
    excerpt: entry.excerpt || poem.excerpt,
    listKey
  };
}

function gradeGroups(gradeId) {
  const grades = gradeId && gradeId !== "all"
    ? (primary.grades || []).filter((item) => item.id === String(gradeId))
    : primary.grades || [];
  return grades.map((grade) => ({
    id: grade.id,
    name: grade.name,
    volumes: (grade.volumes || []).map((volume) => ({
      name: gradeId === "all" ? `${grade.name}${volume.name}` : volume.name,
      poems: (volume.poems || [])
        .map((entry, index) => decoratePrimaryPoem(entry, `${grade.id}-${volume.name}-${entry.id}-${index}`))
        .filter(Boolean)
    })).filter((volume) => volume.poems.length)
  })).filter((grade) => grade.volumes.length);
}

function poemsByGrade(gradeId) {
  const poems = [];
  gradeGroups(gradeId).forEach((grade) => {
    grade.volumes.forEach((volume) => {
      poems.push(...volume.poems);
    });
  });
  return poems;
}

function primarySummary() {
  const grades = (primary.grades || []).map((grade) => {
    const count = poemsByGrade(grade.id).length;
    return {
      id: grade.id,
      name: grade.name,
      theme: grade.theme,
      count,
      cover: coverOf(grade.theme, true)
    };
  });
  const unique = new Set();
  poemsByGrade("all").forEach((poem) => unique.add(poem.id));
  return {
    name: primary.name,
    edition: primary.edition,
    total: unique.size,
    grades
  };
}

module.exports = {
  meta,
  primary,
  getCatalog,
  coverOf,
  findById,
  filterCatalog,
  categoryName,
  shortDynasty,
  dailyPoem,
  recommend,
  gradeGroups,
  poemsByGrade,
  primarySummary
};
