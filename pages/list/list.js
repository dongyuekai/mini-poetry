const catalogUtil = require("../../utils/catalog");
const nav = require("../../utils/nav");
const display = require("../../utils/display");

const PAGE_SIZE = 20;

Page({
  data: {
    title: "诗单",
    poems: [],
    visible: [],
    groups: [],
    page: 1,
    largeText: false
  },

  onShow() {
    display.syncLargeText(this);
  },

  onLoad(query) {
    const category = query.category ? decodeURIComponent(query.category) : "";
    const collection = query.collection ? decodeURIComponent(query.collection) : "";
    const author = query.author ? decodeURIComponent(query.author) : "";
    const grade = query.grade ? decodeURIComponent(query.grade) : "";
    let title = "诗单";
    let poems = [];
    let groups = [];

    if (grade) {
      const summary = catalogUtil.primarySummary();
      const current = (summary.grades || []).find((item) => item.id === grade);
      title = grade === "all" ? "小学必背" : `小学必背 · ${current ? current.name : "年级"}`;
      groups = catalogUtil.gradeGroups(grade).reduce((list, item) => list.concat(item.volumes), []);
      poems = catalogUtil.poemsByGrade(grade);
    } else {
      poems = catalogUtil.filterCatalog({ category, collection, author }).map((item, index) => ({
        ...item,
        listKey: `${item.id}-${index}`
      }));
      if (category) title = catalogUtil.categoryName(category);
      if (collection) title = collection;
      if (author) title = author;
    }

    wx.setNavigationBarTitle({ title });
    this.setData({
      title,
      poems,
      groups,
      visible: groups.length ? poems : poems.slice(0, PAGE_SIZE),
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
    if (!this.data.groups.length && this.data.visible.length < this.data.poems.length) {
      this.loadMore();
    }
  },

  onOpenPoem(event) {
    nav.openPoem(event.detail.poem);
  }
});
