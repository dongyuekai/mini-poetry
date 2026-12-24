const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");
const display = require("../../utils/display");

Page({
  data: {
    keyword: "",
    searched: false,
    results: [],
    largeText: false
  },

  onShow() {
    display.syncLargeText(this);
  },

  onInput(event) {
    this.setData({ keyword: event.detail.value });
  },

  onSearch() {
    const keyword = (this.data.keyword || "").trim();
    const results = keyword ? catalogUtil.filterCatalog({ keyword }).slice(0, 50) : [];
    this.setData({
      searched: true,
      results
    });
  },

  onOpenPoem(event) {
    nav.openPoem(event.detail.poem);
  }
});
