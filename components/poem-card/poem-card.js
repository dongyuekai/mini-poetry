const catalogUtil = require("../../utils/catalog");

Component({
  properties: {
    poem: {
      type: Object,
      value: {}
    }
  },
  observers: {
    poem(poem) {
      this.setData({
        cover: catalogUtil.coverOf(poem && poem.theme, true)
      });
    }
  },
  data: {
    cover: "/assets/covers/landscape-card.jpg"
  },
  methods: {
    onTap() {
      this.triggerEvent("open", { poem: this.data.poem });
    }
  }
});
