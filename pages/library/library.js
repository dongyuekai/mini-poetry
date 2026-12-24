const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");

Page({
  data: {
    total: 0,
    categories: [],
    collections: [],
    grades: []
  },

  onShow() {
    const meta = catalogUtil.meta;
    const primary = catalogUtil.primarySummary();
    this.setData({
      total: meta.total || 0,
      categories: (meta.categories || []).map((item) => ({
        ...item,
        count: meta.counts[item.id] || 0,
        cover: catalogUtil.coverOf(item.theme, true)
      })),
      collections: (meta.collections || [])
        .filter((item) => item.id !== "小学必背")
        .map((item) => ({
          ...item,
          count: meta.counts[item.id] || 0,
          cover: catalogUtil.coverOf(item.theme, true)
        })),
      grades: primary.grades
    });
  },

  openCategory(event) {
    nav.openList({ category: event.currentTarget.dataset.id });
  },

  openCollection(event) {
    nav.openList({ collection: event.currentTarget.dataset.id });
  },

  openGrade(event) {
    nav.openList({ grade: event.currentTarget.dataset.id });
  }
});
