const edgeTts = require("./edge-tts");

const ENDPOINT = "https://dds.dui.ai/runtime/v1/synthesize";
const LIMIT = 80;
const VOICES = {
  female: { edge: "zh-CN-XiaoxiaoNeural", dui: "hyanifa", rate: "-12%" },
  male: { edge: "zh-CN-YunjianNeural", dui: "yukaim_all", rate: "-10%" }
};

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

function buildSegments(poem, mode) {
  if (!poem) return [];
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

function isMp3(buffer) {
  if (!buffer || buffer.byteLength < 200) return false;
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
}

function voiceOf(gender) {
  return VOICES[gender === "male" ? "male" : "female"];
}

function writeAudio(buffer) {
  const filePath = `${wx.env.USER_DATA_PATH}/poetry_speech_${Date.now()}_${Math.random().toString(16).slice(2)}.mp3`;
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath,
      data: buffer,
      success: () => resolve(filePath),
      fail: reject
    });
  });
}

function requestDui(text, gender) {
  const voice = voiceOf(gender);
  const url = `${ENDPOINT}?voiceId=${voice.dui}&speed=0.85&volume=90&audioType=mp3&text=${encodeURIComponent(text)}`;
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      method: "GET",
      responseType: "arraybuffer",
      timeout: 20000,
      success(res) {
        if (res.statusCode !== 200 || !isMp3(res.data)) {
          reject(new Error("tts failed"));
          return;
        }
        writeAudio(res.data).then(resolve, reject);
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
      .catch(() => requestDui(text, gender))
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
      try {
        fs.unlinkSync(cache[key]);
      } catch (err) {
        // 临时音频可能已经被系统回收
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
          try {
            wx.getFileSystemManager().unlinkSync(filePath);
          } catch (err) {
            // 朗读已停止时丢弃刚写好的临时音频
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

  function playFile(src, myToken) {
    return new Promise((resolve, reject) => {
      destroyAudio();
      const current = wx.createInnerAudioContext();
      audio = current;
      current.obeyMuteSwitch = false;
      current.src = src;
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
      current.play();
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
        wx.showToast({ title: "朗读失败，请稍后重试", icon: "none" });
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
        wx.showToast({ title: "朗读失败，请稍后重试", icon: "none" });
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
