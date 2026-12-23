const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");

Page({
  data: {
    total: 0,
    categories: [],
    collections: []
  },

  onShow() {
    const meta = catalogUtil.meta;
    this.setData({
      total: meta.total || 0,
      categories: (meta.categories || []).map((item) => ({
        ...item,
        count: meta.counts[item.id] || 0,
        cover: catalogUtil.coverOf(item.theme, true)
      })),
      collections: (meta.collections || []).map((item) => ({
        ...item,
        count: meta.counts[item.id] || 0,
        cover: catalogUtil.coverOf(item.theme, true)
      }))
    });
  },

  openCategory(event) {
    nav.openList({ category: event.currentTarget.dataset.id });
  },

  openCollection(event) {
    nav.openList({ collection: event.currentTarget.dataset.id });
  }
});
