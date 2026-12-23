function openPoem(item) {
  if (!item || !item.id || !item.pkg) {
    wx.showToast({ title: "未找到这首诗", icon: "none" });
    return;
  }
  wx.navigateTo({
    url: `/packages/${item.pkg}/pages/detail/detail?id=${item.id}`
  });
}

function openList(query) {
  const parts = [];
  Object.keys(query || {}).forEach((key) => {
    if (query[key]) {
      parts.push(`${key}=${encodeURIComponent(query[key])}`);
    }
  });
  wx.navigateTo({
    url: `/pages/list/list?${parts.join("&")}`
  });
}

module.exports = {
  openPoem,
  openList
};
