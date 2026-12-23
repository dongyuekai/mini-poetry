const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");

Page({
  data: {
    daily: null,
    categories: [],
    collections: [],
    recommends: []
  },

  onShow() {
    const meta = catalogUtil.meta;
    const daily = catalogUtil.dailyPoem();
    const categories = (meta.categories || []).map((item) => ({
      ...item,
      count: meta.counts[item.id] || 0,
      cover: catalogUtil.coverOf(item.theme, true)
    }));
    const collections = (meta.collections || []).map((item) => ({
      ...item,
      count: meta.counts[item.id] || 0,
      cover: catalogUtil.coverOf(item.theme, true)
    }));
    this.setData({
      daily: daily
        ? { ...daily, cover: catalogUtil.coverOf(daily.theme, false) }
        : null,
      categories,
      collections,
      recommends: catalogUtil.recommend(6)
    });
  },

  goSearch() {
    wx.navigateTo({ url: "/pages/search/search" });
  },

  goLibrary() {
    wx.switchTab({ url: "/pages/library/library" });
  },

  openDaily() {
    nav.openPoem(this.data.daily);
  },

  openCategory(event) {
    nav.openList({ category: event.currentTarget.dataset.id });
  },

  openCollection(event) {
    nav.openList({ collection: event.currentTarget.dataset.id });
  },

  onOpenPoem(event) {
    nav.openPoem(event.detail.poem);
  }
});
