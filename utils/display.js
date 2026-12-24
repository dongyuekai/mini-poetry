const storage = require("./storage");

function syncLargeText(page) {
  const largeText = storage.getLargeText();
  if (!page.data || page.data.largeText !== largeText) {
    page.setData({ largeText });
  }
  return largeText;
}

function toggleLargeText(page) {
  const largeText = storage.setLargeText(!storage.getLargeText());
  page.setData({ largeText });
  return largeText;
}

module.exports = {
  syncLargeText,
  toggleLargeText
};
