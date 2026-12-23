const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");

const PAGE_SIZE = 20;

Page({
  data: {
    title: "诗单",
    poems: [],
    visible: [],
    page: 1
  },

  onLoad(query) {
    const category = query.category ? decodeURIComponent(query.category) : "";
    const collection = query.collection ? decodeURIComponent(query.collection) : "";
    const author = query.author ? decodeURIComponent(query.author) : "";
    const poems = catalogUtil.filterCatalog({ category, collection, author });
    let title = "诗单";
    if (category) title = catalogUtil.categoryName(category);
    if (collection) title = collection;
    if (author) title = author;
    wx.setNavigationBarTitle({ title });
    this.setData({
      title,
      poems,
      visible: poems.slice(0, PAGE_SIZE),
      page: 1
    });
  },

  loadMore() {
    const page = this.data.page + 1;
    this.setData({
      page,
      visible: this.data.poems.slice(0, page * PAGE_SIZE)
    });
  },

  onReachBottom() {
    if (this.data.visible.length < this.data.poems.length) {
      this.loadMore();
    }
  },

  onOpenPoem(event) {
    nav.openPoem(event.detail.poem);
  }
});
