App({
  globalData: {
    catalog: null
  },
  onLaunch() {
    try {
      this.globalData.catalog = require("./data/catalog");
    } catch (err) {
      this.globalData.catalog = [];
    }
  }
});
