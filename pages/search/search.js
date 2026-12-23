const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");

Page({
  data: {
    keyword: "",
    searched: false,
    results: []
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
