const FAVORITE_KEY = "poetry_favorites";
const HISTORY_KEY = "poetry_history";

function read(key) {
  try {
    return wx.getStorageSync(key) || [];
  } catch (err) {
    return [];
  }
}

function write(key, value) {
  wx.setStorageSync(key, value);
}

function getFavorites() {
  return read(FAVORITE_KEY);
}

function isFavorite(id) {
  return getFavorites().includes(id);
}

function toggleFavorite(id) {
  const list = getFavorites();
  const index = list.indexOf(id);
  if (index >= 0) {
    list.splice(index, 1);
  } else {
    list.unshift(id);
  }
  write(FAVORITE_KEY, list.slice(0, 200));
  return list.includes(id);
}

function getHistory() {
  return read(HISTORY_KEY);
}

function pushHistory(id) {
  const list = getHistory().filter((item) => item !== id);
  list.unshift(id);
  write(HISTORY_KEY, list.slice(0, 40));
}

module.exports = {
  getFavorites,
  isFavorite,
  toggleFavorite,
  getHistory,
  pushHistory
};
