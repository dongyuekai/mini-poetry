const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");
const display = require("../../utils/display");

Page({
  data: {
    daily: null,
    categories: [],
    collections: [],
    recommends: [],
    grades: [],
    primaryTotal: 0,
    largeText: false
  },

  onShow() {
    const meta = catalogUtil.meta;
    const daily = catalogUtil.dailyPoem();
    const primary = catalogUtil.primarySummary();
    const categories = (meta.categories || []).map((item) => ({
      ...item,
      count: meta.counts[item.id] || 0,
      cover: catalogUtil.coverOf(item.theme, true)
    }));
    const collections = (meta.collections || [])
      .filter((item) => item.id !== "小学必背")
      .map((item) => ({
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
      grades: primary.grades,
      primaryTotal: primary.total,
      recommends: catalogUtil.recommend(6),
      largeText: display.syncLargeText(this)
    });
  },

  onToggleLarge() {
    display.toggleLargeText(this);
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

  openGrade(event) {
    nav.openList({ grade: event.currentTarget.dataset.id });
  },

  openPrimaryAll() {
    nav.openList({ grade: "all" });
  },

  onOpenPoem(event) {
    nav.openPoem(event.detail.poem);
  }
});
