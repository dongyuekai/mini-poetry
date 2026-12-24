const catalogUtil = require("./catalog");
const storage = require("./storage");
const nav = require("./nav");
const speech = require("./speech");

function createDetailPage(poems) {
  const poemMap = {};
  (poems || []).forEach((poem) => {
    poemMap[poem.id] = poem;
  });

  return {
    data: {
      poem: null,
      byline: "",
      cover: "",
      tab: "notes",
      favorite: false,
      recite: false,
      revealed: {},
      categoryName: "",
      prevId: "",
      nextId: "",
      speaking: false,
      speechPaused: false,
      speechMode: "poem",
      speakingLine: -1,
      speechStatus: "",
      voiceGender: "female",
      largeText: false
    },

    onLoad(query) {
      this._speech = speech.createSession(this);
      const voiceGender = storage.getVoiceGender();
      this._speech.setGender(voiceGender);
      this.setData({ voiceGender, largeText: storage.getLargeText() });
      this.loadPoem(query.id);
    },

    onShow() {
      this.setData({ largeText: storage.getLargeText() });
    },

    onHide() {
      this.stopSpeech();
    },

    onUnload() {
      this.stopSpeech();
    },

    stopSpeech() {
      if (this._speech) this._speech.stop();
    },

    loadPoem(id) {
      this.stopSpeech();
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
        byline: catalogUtil.shortDynasty(poem.dynasty) + "  " + poem.author,
        cover: catalogUtil.coverOf(poem.theme || brief.theme, false),
        tab: "notes",
        favorite: storage.isFavorite(id),
        recite: false,
        revealed: {},
        categoryName: catalogUtil.categoryName(poem.category),
        prevId: prev ? prev.id : "",
        nextId: next ? next.id : "",
        prevPkg: prev ? prev.pkg : "",
        nextPkg: next ? next.pkg : "",
        speechMode: "poem"
      });
    },

    onTab(event) {
      const tab = event.currentTarget.dataset.tab;
      if (!tab) return;
      this.setData({ tab });
      if (!this.data.speaking) return;
      const mode = tab === "notes" || tab === "trans" || tab === "talk" ? tab : "";
      if (mode && mode !== this.data.speechMode) this.startSpeech(mode);
    },

    onFavorite() {
      const id = this.data.poem && this.data.poem.id;
      if (!id) return;
      const favorite = storage.toggleFavorite(id);
      this.setData({ favorite });
      wx.showToast({ title: favorite ? "已收藏" : "已取消收藏", icon: "none" });
    },

    onRecite() {
      this.stopSpeech();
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

    startSpeech(mode) {
      const poem = this.data.poem;
      if (!poem || !this._speech) return;
      const speechMode = mode || "poem";
      const patch = {
        recite: false,
        revealed: {},
        speechMode
      };
      if (speechMode === "notes" || speechMode === "trans" || speechMode === "talk") patch.tab = speechMode;
      this.setData(patch);
      this._speech.start(poem, speechMode);
    },

    onSpeak() {
      if (!this.data.poem || !this._speech) return;
      if (this.data.speaking) {
        if (this.data.speechPaused) this._speech.resume();
        else this._speech.pause();
        return;
      }
      this.startSpeech(this.data.speechMode || "poem");
    },

    onSpeakMode(event) {
      const mode = event.currentTarget.dataset.mode;
      if (!mode || mode === this.data.speechMode) return;
      this.startSpeech(mode);
    },

    onSpeakStop() {
      this.stopSpeech();
    },

    onVoice(event) {
      const gender = event.currentTarget.dataset.voice === "male" ? "male" : "female";
      if (gender === this.data.voiceGender) return;
      const voiceGender = storage.setVoiceGender(gender);
      this.setData({ voiceGender });
      if (this._speech) this._speech.setGender(voiceGender);
      if (this.data.speaking) this.startSpeech(this.data.speechMode || "poem");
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
