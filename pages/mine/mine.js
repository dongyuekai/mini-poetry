const catalogUtil = require("../../utils/catalog");
const storage = require("../../utils/storage");
const nav = require("../../utils/nav");

Page({
  data: {
    tab: "fav",
    favorites: [],
    history: [],
    list: []
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const favorites = storage.getFavorites().map((id) => catalogUtil.findById(id)).filter(Boolean);
    const history = storage.getHistory().map((id) => catalogUtil.findById(id)).filter(Boolean);
    this.setData({
      favorites,
      history,
      list: this.data.tab === "fav" ? favorites : history
    });
  },

  onTab(event) {
    const tab = event.currentTarget.dataset.tab;
    this.setData({
      tab,
      list: tab === "fav" ? this.data.favorites : this.data.history
    });
  },

  onOpenPoem(event) {
    nav.openPoem(event.detail.poem);
  }
});
