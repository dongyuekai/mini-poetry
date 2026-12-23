const catalogUtil = require("./catalog");
const storage = require("./storage");
const nav = require("./nav");

function createDetailPage(poems) {
  const poemMap = {};
  (poems || []).forEach((poem) => {
    poemMap[poem.id] = poem;
  });

  return {
    data: {
      poem: null,
      cover: "",
      tab: "notes",
      favorite: false,
      recite: false,
      revealed: {},
      categoryName: "",
      prevId: "",
      nextId: ""
    },

    onLoad(query) {
      this.loadPoem(query.id);
    },

    loadPoem(id) {
      const poem = poemMap[id];
      const brief = catalogUtil.findById(id);
      if (!poem || !brief) {
        this.setData({ poem: null });
        return;
      }
      storage.pushHistory(id);
      const siblings = catalogUtil.filterCatalog({ category: brief.category });
      const index = siblings.findIndex((item) => item.id === id);
      const prev = index > 0 ? siblings[index - 1] : null;
      const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;
      wx.setNavigationBarTitle({ title: poem.title });
      this.setData({
        poem,
        cover: catalogUtil.coverOf(poem.theme || brief.theme, false),
        tab: "notes",
        favorite: storage.isFavorite(id),
        recite: false,
        revealed: {},
        categoryName: catalogUtil.categoryName(poem.category),
        prevId: prev ? prev.id : "",
        nextId: next ? next.id : "",
        prevPkg: prev ? prev.pkg : "",
        nextPkg: next ? next.pkg : ""
      });
    },

    onTab(event) {
      this.setData({ tab: event.currentTarget.dataset.tab });
    },

    onFavorite() {
      const id = this.data.poem && this.data.poem.id;
      if (!id) return;
      const favorite = storage.toggleFavorite(id);
      this.setData({ favorite });
      wx.showToast({ title: favorite ? "已收藏" : "已取消收藏", icon: "none" });
    },

    onRecite() {
      this.setData({
        recite: !this.data.recite,
        revealed: {}
      });
    },

    onReveal(event) {
      if (!this.data.recite) return;
      const index = event.currentTarget.dataset.index;
      this.setData({ [`revealed.${index}`]: true });
    },

    onSibling(event) {
      const id = event.currentTarget.dataset.id;
      const pkg = event.currentTarget.dataset.pkg;
      if (!id) return;
      const brief = catalogUtil.findById(id);
      if (brief && brief.pkg && brief.pkg !== pkg) {
        nav.openPoem(brief);
        return;
      }
      if (brief && brief.pkg && getCurrentPages) {
        const route = `packages/${brief.pkg}/pages/detail/detail`;
        const current = getCurrentPages().slice(-1)[0];
        if (current && current.route !== route) {
          nav.openPoem(brief);
          return;
        }
      }
      this.loadPoem(id);
      wx.pageScrollTo({ scrollTop: 0, duration: 200 });
    },

    onShareAppMessage() {
      const poem = this.data.poem || {};
      return {
        title: `${poem.title || "古诗词"} · ${poem.author || ""}`,
        path: `/packages/${(catalogUtil.findById(poem.id) || {}).pkg || "tang"}/pages/detail/detail?id=${poem.id || ""}`
      };
    }
  };
}

module.exports = {
  createDetailPage
};
