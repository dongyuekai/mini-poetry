const edgeTts = require("./edge-tts");

const ENDPOINT = "https://dds.dui.ai/runtime/v1/synthesize";
const LIMIT = 48;
const VOICES = {
  female: { edge: "zh-CN-XiaoxiaoNeural", dui: "hyanifa", rate: "-12%" },
  male: { edge: "zh-CN-YunjianNeural", dui: "yukaim_all", rate: "-10%" }
};

let siPlugin;

function getSiPlugin() {
  if (siPlugin !== undefined) return siPlugin;
  try {
    const plugin = requirePlugin("WechatSI");
    siPlugin = plugin && typeof plugin.textToSpeech === "function" ? plugin : null;
  } catch (err) {
    siPlugin = null;
  }
  return siPlugin;
}

function splitSpeech(text, limit) {
  const source = String(text || "").replace(/\s+/g, "").trim();
  const size = limit || LIMIT;
  if (!source) return [];
  const chunks = [];
  let current = "";
  for (let i = 0; i < source.length; i += 1) {
    current += source[i];
    const ended = /[。！？；!?;]/.test(source[i]);
    if (current.length >= size || (ended && current.length >= 8)) {
      chunks.push(current);
      current = "";
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function notesText(poem) {
  const notes = (poem && poem.notes) || [];
  const parts = notes.map((note) => {
    const word = String((note && note.word) || "").trim();
    const meaning = String((note && note.meaning) || "").trim();
    if (word && meaning) return `${word}，${meaning}`;
    return word || meaning;
  }).filter(Boolean);
  return parts.length ? parts.join("。") : "";
}

function buildSegments(poem, mode) {
  if (!poem) return [];
  if (mode === "notes") {
    return splitSpeech(notesText(poem)).map((text) => ({ text, lineIndex: -1 }));
  }
  if (mode === "trans") {
    return splitSpeech(poem.translation).map((text) => ({ text, lineIndex: -1 }));
  }
  if (mode === "talk") {
    return splitSpeech(poem.appreciation).map((text) => ({ text, lineIndex: -1 }));
  }
  const segments = [];
  const title = String(poem.title || "").trim();
  const author = String(poem.author || "").trim();
  if (title) segments.push({ text: `${title}。`, lineIndex: -1 });
  if (author) segments.push({ text: `${author}。`, lineIndex: -1 });
  (poem.lines || []).forEach((line, index) => {
    splitSpeech(line).forEach((text) => {
      segments.push({ text, lineIndex: index });
    });
  });
  return segments;
}

function errorText(err) {
  if (!err) return "";
  if (typeof err === "string") return err;
  return String(err.errMsg || err.msg || err.message || "");
}

function failTitle(err) {
  const msg = errorText(err);
  if (/domain list|不在以下.*合法域名|url not in domain/i.test(msg)) {
    return "朗读失败，请稍后重试";
  }
  if (/plugin|插件/i.test(msg)) {
    return "朗读插件未启用";
  }
  return "朗读失败，请稍后重试";
}

function isLocalFile(path) {
  return !!path && !/^https?:\/\//i.test(path);
}

function localMp3Path() {
  return `${wx.env.USER_DATA_PATH}/poetry_speech_${Date.now()}_${Math.random().toString(16).slice(2)}.mp3`;
}

function toArrayBuffer(data) {
  if (!data) return null;
  if (typeof ArrayBuffer !== "undefined" && data instanceof ArrayBuffer) return data;
  if (data.buffer && typeof data.byteLength === "number") {
    return data.buffer.slice(data.byteOffset || 0, (data.byteOffset || 0) + data.byteLength);
  }
  if (typeof data === "string") {
    const buffer = new ArrayBuffer(data.length);
    const view = new Uint8Array(buffer);
    for (let i = 0; i < data.length; i += 1) view[i] = data.charCodeAt(i) & 0xff;
    return buffer;
  }
  return null;
}

function isMp3(buffer) {
  const raw = toArrayBuffer(buffer);
  if (!raw || raw.byteLength < 200) return false;
  const bytes = new Uint8Array(raw);
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
}

function voiceOf(gender) {
  return VOICES[gender === "male" ? "male" : "female"];
}

function writeAudio(buffer) {
  const data = toArrayBuffer(buffer);
  if (!data) return Promise.reject(new Error("tts failed"));
  const filePath = localMp3Path();
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath,
      data,
      success: () => resolve(filePath),
      fail: reject
    });
  });
}

function copyToMp3(tempFilePath) {
  const dest = localMp3Path();
  const fs = wx.getFileSystemManager();
  return new Promise((resolve) => {
    fs.saveFile({
      tempFilePath,
      filePath: dest,
      success: () => resolve(dest),
      fail: () => {
        fs.copyFile({
          srcPath: tempFilePath,
          destPath: dest,
          success: () => resolve(dest),
          fail: () => resolve(tempFilePath)
        });
      }
    });
  });
}

function duiUrl(text, gender) {
  const voice = voiceOf(gender);
  return `${ENDPOINT}?voiceId=${voice.dui}&speed=0.85&volume=90&audioType=mp3&text=${encodeURIComponent(text)}`;
}

function downloadAudio(url) {
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url,
      timeout: 20000,
      success(res) {
        if (res.statusCode !== 200 || !res.tempFilePath) {
          reject(new Error("tts download failed"));
          return;
        }
        copyToMp3(res.tempFilePath).then(resolve, reject);
      },
      fail: reject
    });
  });
}

function requestDui(text, gender) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: duiUrl(text, gender),
      method: "GET",
      responseType: "arraybuffer",
      timeout: 20000,
      success(res) {
        const buffer = toArrayBuffer(res.data);
        if (res.statusCode !== 200 || !isMp3(buffer)) {
          reject(new Error("tts failed"));
          return;
        }
        writeAudio(buffer).then(resolve, reject);
      },
      fail: reject
    });
  });
}

function synthesizeByPlugin(text) {
  const plugin = getSiPlugin();
  if (!plugin) return Promise.reject(new Error("plugin unavailable"));
  const content = String(text || "").slice(0, 50);
  return new Promise((resolve, reject) => {
    plugin.textToSpeech({
      lang: "zh_CN",
      tts: true,
      content,
      success(res) {
        if (res && res.filename) {
          resolve(res.filename);
          return;
        }
        reject(res || new Error("plugin tts failed"));
      },
      fail: reject
    });
  });
}

let audioChain = Promise.resolve();

function enqueueAudio(task) {
  const run = audioChain.then(task, task);
  audioChain = run.catch(() => {});
  return run;
}

function requestAudio(text, gender, mode) {
  const voice = voiceOf(gender);
  const rate = mode === "poem" ? voice.rate : "-4%";
  return enqueueAudio(() =>
    edgeTts
      .synthesize(text, voice.edge, rate)
      .then((buffer) => {
        if (!isMp3(buffer)) throw new Error("tts failed");
        return writeAudio(buffer);
      })
      .catch(() => downloadAudio(duiUrl(text, gender)).catch(() => requestDui(text, gender)))
      .catch(() => synthesizeByPlugin(text))
  );
}

function createSession(page) {
  let token = 0;
  let audio = null;
  let paused = false;
  let queue = [];
  let index = 0;
  let mode = "poem";
  let gender = "female";
  const cache = {};
  const pending = {};

  function setSpeech(patch) {
    page.setData(patch);
  }

  function statusText() {
    if (paused) return "已暂停";
    if (mode === "notes") return "正在朗读注释";
    if (mode === "trans") return "正在朗读译文";
    if (mode === "talk") return "正在朗读讲解";
    const segment = queue[index];
    if (segment && segment.lineIndex >= 0) return `正在朗读第 ${segment.lineIndex + 1} 句`;
    return "正在朗读原文";
  }

  function destroyAudio() {
    if (!audio) return;
    const current = audio;
    audio = null;
    try {
      current.stop();
      current.destroy();
    } catch (err) {
      // 播放器可能已经释放
    }
  }

  function clearCache() {
    const fs = wx.getFileSystemManager();
    Object.keys(cache).forEach((key) => {
      if (isLocalFile(cache[key])) {
        try {
          fs.unlinkSync(cache[key]);
        } catch (err) {
          // 临时音频可能已经被系统回收
        }
      }
      delete cache[key];
    });
  }

  function stop() {
    token += 1;
    paused = false;
    queue = [];
    index = 0;
    destroyAudio();
    clearCache();
    setSpeech({
      speaking: false,
      speechPaused: false,
      speakingLine: -1,
      speechStatus: ""
    });
  }

  function cacheKey(text) {
    return `${gender}|${mode}|${text}`;
  }

  function synthesize(text) {
    const key = cacheKey(text);
    if (cache[key]) return Promise.resolve(cache[key]);
    if (pending[key]) return pending[key];
    pending[key] = requestAudio(text, gender, mode)
      .then((filePath) => {
        delete pending[key];
        if (!queue.length) {
          if (isLocalFile(filePath)) {
            try {
              wx.getFileSystemManager().unlinkSync(filePath);
            } catch (err) {
              // 朗读已停止时丢弃刚写好的临时音频
            }
          }
          return filePath;
        }
        cache[key] = filePath;
        return filePath;
      })
      .catch((err) => {
        delete pending[key];
        throw err;
      });
    return pending[key];
  }

  function waitMs(ms, myToken) {
    return new Promise((resolve) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (myToken !== token || (!paused && Date.now() - started >= ms)) {
          clearInterval(timer);
          resolve();
        }
      }, 80);
    });
  }

  function waitIfPaused(myToken) {
    if (!paused || myToken !== token) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setInterval(() => {
        if (myToken !== token || !paused) {
          clearInterval(timer);
          resolve();
        }
      }, 120);
    });
  }

  function playSrc(src) {
    return new Promise((resolve, reject) => {
      destroyAudio();
      const current = wx.createInnerAudioContext();
      audio = current;
      current.obeyMuteSwitch = false;
      let started = false;
      const startPlay = () => {
        if (started || audio !== current) return;
        started = true;
        current.play();
      };
      current.onCanplay(startPlay);
      current.onEnded(() => {
        if (audio === current) audio = null;
        resolve();
      });
      current.onStop(() => {
        if (audio === current) audio = null;
        resolve();
      });
      current.onError((err) => {
        if (audio === current) audio = null;
        reject(err);
      });
      current.src = src;
      setTimeout(startPlay, 240);
    });
  }

  function playFile(src) {
    return playSrc(src).catch((err) => {
      if (!/^https?:\/\//i.test(src)) throw err;
      return downloadAudio(src).then((filePath) => playSrc(filePath));
    });
  }

  async function run(myToken) {
    while (index < queue.length) {
      if (myToken !== token) return;
      const segment = queue[index];
      setSpeech({
        speaking: true,
        speechPaused: paused,
        speakingLine: segment.lineIndex,
        speechStatus: statusText()
      });
      if (segment.lineIndex >= 0) {
        wx.pageScrollTo({
          selector: `#line-${segment.lineIndex}`,
          duration: 180,
          offsetTop: -72
        });
      }
      let filePath = "";
      try {
        filePath = await synthesize(segment.text);
      } catch (err) {
        if (myToken !== token) return;
        stop();
        wx.showToast({ title: failTitle(err), icon: "none" });
        return;
      }
      if (myToken !== token) return;
      if (index + 1 < queue.length) {
        synthesize(queue[index + 1].text).catch(() => {});
      }
      await waitIfPaused(myToken);
      if (myToken !== token) return;
      setSpeech({ speechStatus: statusText(), speechPaused: paused });
      try {
        await playFile(filePath, myToken);
      } catch (err) {
        if (myToken !== token) return;
        stop();
        wx.showToast({ title: failTitle(err), icon: "none" });
        return;
      }
      if (myToken !== token) return;
      if (mode === "poem" && segment.lineIndex >= 0 && index + 1 < queue.length) {
        await waitMs(360, myToken);
        if (myToken !== token) return;
      }
      index += 1;
    }
    if (myToken === token) stop();
  }

  function setGender(nextGender) {
    gender = nextGender === "male" ? "male" : "female";
  }

  function start(poem, nextMode) {
    const segments = buildSegments(poem, nextMode || "poem");
    if (!segments.length) {
      wx.showToast({ title: "暂无内容可朗读", icon: "none" });
      return;
    }
    if (wx.setInnerAudioOption) {
      wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true });
    }
    token += 1;
    paused = false;
    mode = nextMode || "poem";
    queue = segments;
    index = 0;
    destroyAudio();
    setSpeech({
      speaking: true,
      speechPaused: false,
      speechMode: mode,
      speakingLine: -1,
      speechStatus: "正在准备朗读"
    });
    run(token);
  }

  function pause() {
    if (!queue.length || paused) return;
    paused = true;
    if (audio) audio.pause();
    setSpeech({ speechPaused: true, speechStatus: "已暂停" });
  }

  function resume() {
    if (!queue.length || !paused) return;
    paused = false;
    if (audio) audio.play();
    setSpeech({ speechPaused: false, speechStatus: statusText() });
  }

  return {
    setGender,
    start,
    pause,
    resume,
    stop
  };
}

module.exports = {
  splitSpeech,
  buildSegments,
  createSession,
  voiceOf
};
