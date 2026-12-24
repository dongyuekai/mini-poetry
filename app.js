function disableDebugPanel() {
  try {
    if (wx.setEnableDebug) {
      wx.setEnableDebug({ enableDebug: false });
    }
  } catch (err) {
    // 关闭此前为真机朗读打开的调试面板
  }
}

App({
  globalData: {
    catalog: null
  },
  onLaunch() {
    disableDebugPanel();
    try {
      this.globalData.catalog = require("./data/catalog");
      (this.globalData.catalog || []).forEach((item) => {
        if (!item.excerpt) {
          item.excerpt = String(item.q || "").slice(0, 28);
        }
      });
    } catch (err) {
      this.globalData.catalog = [];
    }
  }
});
