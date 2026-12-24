const gec = require("./edge-gec");

const TOKEN = gec.TRUSTED_CLIENT_TOKEN;
const GEC_VERSION = "2-143.0.3650.75";
const ENDPOINTS = [
  `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TOKEN}`,
  `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1?TrustedClientToken=${TOKEN}&Ocp-Apim-Subscription-Key=${TOKEN}`
];

function escapeXml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function timestamp() {
  return new Date().toUTCString().replace("GMT", "GMT+0000 (Coordinated Universal Time)");
}

function decodeText(data) {
  if (typeof data === "string") return data;
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data || []);
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
  try {
    return decodeURIComponent(escape(out));
  } catch (err) {
    return out;
  }
}

function concatBytes(chunks) {
  const total = chunks.reduce((sum, item) => sum + item.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  chunks.forEach((item) => {
    out.set(item, offset);
    offset += item.length;
  });
  return out.buffer;
}

function parseBinary(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 2) return null;
  const headerLength = (bytes[0] << 8) | bytes[1];
  if (headerLength + 2 > bytes.length) return null;
  let header = "";
  for (let i = 2; i < 2 + headerLength; i += 1) header += String.fromCharCode(bytes[i]);
  if (header.indexOf("Path:audio") < 0) return null;
  return bytes.subarray(headerLength + 2);
}

function buildUrl(base) {
  return (
    `${base}&ConnectionId=${gec.randomHex(32)}` +
    `&Sec-MS-GEC=${gec.generateSecMsGec()}` +
    `&Sec-MS-GEC-Version=${GEC_VERSION}`
  );
}

function synthesizeOnce(text, voice, rate, endpoint) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let settled = false;
    let socket = null;
    const finish = (err, buffer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (socket) socket.close({});
      } catch (closeErr) {
        // 连接可能已经关闭
      }
      socket = null;
      if (err) reject(err);
      else resolve(buffer);
    };
    const timer = setTimeout(() => finish(new Error("tts timeout")), 20000);
    socket = wx.connectSocket({
      url: buildUrl(endpoint),
      header: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0",
        "Accept-Encoding": "gzip, deflate, br, zstd",
        "Accept-Language": "en-US,en;q=0.9",
        Pragma: "no-cache",
        "Cache-Control": "no-cache",
        Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
        Cookie: `muid=${gec.randomHex(32)};`
      },
      fail(err) {
        finish(err || new Error("socket failed"));
      }
    });
    socket.onOpen(() => {
      socket.send({
        data:
          `X-Timestamp:${timestamp()}\r\n` +
          "Content-Type:application/json; charset=utf-8\r\n" +
          "Path:speech.config\r\n\r\n" +
          '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"true","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n'
      });
      const ssml =
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'>" +
        `<voice name='${voice}'><prosody pitch='+0Hz' rate='${rate}' volume='+0%'>${escapeXml(text)}</prosody></voice></speak>`;
      socket.send({
        data:
          `X-RequestId:${gec.randomHex(32)}\r\n` +
          "Content-Type:application/ssml+xml\r\n" +
          `X-Timestamp:${timestamp()}Z\r\n` +
          "Path:ssml\r\n\r\n" +
          ssml
      });
    });
    socket.onMessage((message) => {
      const data = message.data;
      if (typeof data === "string") {
        if (data.indexOf("Path:turn.end") >= 0) {
          if (!chunks.length) finish(new Error("empty audio"));
          else finish(null, concatBytes(chunks));
        }
        return;
      }
      const audio = parseBinary(data);
      if (audio && audio.length) chunks.push(audio);
    });
    socket.onError((err) => finish(err || new Error("socket error")));
    socket.onClose(() => {
      if (!settled) {
        if (chunks.length) finish(null, concatBytes(chunks));
        else finish(new Error("socket closed"));
      }
    });
  });
}

let chain = Promise.resolve();

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function synthesizeNow(text, voice, rate) {
  return synthesizeOnce(text, voice, rate, ENDPOINTS[0])
    .catch(() => wait(240).then(() => synthesizeOnce(text, voice, rate, ENDPOINTS[0])))
    .catch(() => wait(240).then(() => synthesizeOnce(text, voice, rate, ENDPOINTS[1])));
}

function synthesize(text, voice, rate) {
  const spoken = String(text || "").trim();
  if (!spoken) return Promise.reject(new Error("empty text"));
  const chosenVoice = voice || "zh-CN-XiaoxiaoNeural";
  const chosenRate = rate || "-10%";
  const task = chain.then(() => synthesizeNow(spoken, chosenVoice, chosenRate));
  chain = task.catch(() => {}).then(() => wait(160));
  return task;
}

module.exports = {
  synthesize
};
