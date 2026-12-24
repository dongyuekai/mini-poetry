const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const WIN_EPOCH = 11644473600;

const SHA256_INITIAL = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
];
const SHA256_STATE = [
  0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a,
  0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03effbd2
];
const SHA256_SCHEDULE = [
  0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba,
  0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6,
  0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33,
  0xd258b060, 0x72766564
];
const SHA256_ROUND_CONSTANTS = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];
const SHA256_ADJUSTMENT = 0xc9dc06a7;
const SHA256_BLOCK_CONSTANTS = SHA256_ROUND_CONSTANTS.slice(0, 14)
  .concat([SHA256_ADJUSTMENT], SHA256_ROUND_CONSTANTS.slice(15));
const SHA256_SIGMA0_ADJUSTMENT = 0x059c0b80;
const SHA256_SIGMA1_ADJUSTMENT = 0x000b92c0;

const CS64_COEFFICIENTS = [
  [0xe82e91b1, 0xb32700d0],
  [0x44de24c6, 0x88dff51d],
  [0x3beb65bc, 0x29514038],
  [0xc89c5933, 0xb328cbdf],
  [0x8d1ec211, 0xd405b4d5],
  [0x314ef5d5, 0x26e55f3c],
  [0xe92491b1, 0x607801c6],
  [0xf0a5b9d5, 0x82b2c1fb],
  [0x06064cf3, 0xfa51a3da],
  [0xda79fa60, 0x207cc464],
  [0xbed20560, 0x3c3c74f3],
  [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1],
  [0xcb49e3c6, 0xc5626167]
];
const CS64_FACTOR = 0x82893933;
const CS64_ADJUSTMENT0 = 0xf2f90b1a;
const CS64_ADJUSTMENT1 = 0x0b1a0000;

function u32(value) {
  return value >>> 0;
}

function add32() {
  let sum = 0;
  for (let i = 0; i < arguments.length; i += 1) sum = u32(sum + (arguments[i] >>> 0));
  return sum;
}

function mul32(a, b) {
  return Math.imul(a >>> 0, b >>> 0) >>> 0;
}

function rotr(value, bits) {
  value >>>= 0;
  return u32((value >>> bits) | (value << (32 - bits)));
}

function rol16(value) {
  value >>>= 0;
  return u32((value << 16) | (value >>> 16));
}

function sigma0(value) {
  value >>>= 0;
  return u32((value >>> 7) ^ (value << 25) ^ (value >>> 18) ^ (value << 14) ^ (value >>> 3));
}

function sigma1(value) {
  value >>>= 0;
  return u32((value >>> 17) ^ (value << 15) ^ (value >>> 19) ^ (value << 13) ^ (value >>> 10));
}

function bigSigma0(value) {
  return u32(rotr(value, 2) ^ rotr(value, 13) ^ rotr(value, 22));
}

function bigSigma1(value) {
  return u32(rotr(value, 6) ^ rotr(value, 11) ^ rotr(value, 25));
}

function expandSchedule(words, firstWord) {
  for (let index = firstWord; index < 64; index += 1) {
    words[index] = add32(sigma1(words[index - 2]), words[index - 7], sigma0(words[index - 15]), words[index - 16]);
  }
}

function sha256Rounds(state, words, firstRound) {
  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];
  const constants = firstRound === 14 ? SHA256_BLOCK_CONSTANTS : SHA256_ROUND_CONSTANTS;
  for (let index = firstRound; index < 64; index += 1) {
    const t1 = add32(h, bigSigma1(e), (g ^ (e & (f ^ g))) >>> 0, constants[index], words[index]);
    const t2 = add32(bigSigma0(a), ((a & b) | (c & (a | b))) >>> 0);
    h = g;
    g = f;
    f = e;
    e = add32(d, t1);
    d = c;
    c = b;
    b = a;
    a = add32(t1, t2);
  }
  return [a, b, c, d, e, f, g, h];
}

function readUint32BE(bytes, offset) {
  return (
    ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
  );
}

function sha256Init(prefix) {
  const words = new Array(16).fill(0);
  words[14] = ((prefix[0] << 16) | (prefix[1] << 8) | prefix[2]) >>> 0;
  words[15] = readUint32BE(prefix, 3);
  for (let index = 16; index < 30; index += 1) {
    let value = SHA256_SCHEDULE[index - 16];
    if (index - 2 >= 14) {
      const mixed = sigma1(words[index - 2]);
      value += index === 16 ? (mixed ^ SHA256_SIGMA1_ADJUSTMENT) >>> 0 : mixed;
    }
    if (index - 7 >= 14) value += words[index - 7];
    if (index - 15 >= 14) {
      const mixed = sigma0(words[index - 15]);
      value += index === 29 ? (mixed ^ SHA256_SIGMA0_ADJUSTMENT) >>> 0 : mixed;
    }
    words[index] = u32(value);
  }
  words[30] = add32(
    sigma1(words[28]),
    words[23],
    sigma0(words[15]),
    words[14],
    SHA256_ADJUSTMENT,
    u32(-SHA256_ROUND_CONSTANTS[14])
  );
  expandSchedule(words, 31);
  const working = sha256Rounds(SHA256_STATE, words, 14);
  return working.map((value, index) => add32(SHA256_INITIAL[index], value));
}

function sha256Digest(data) {
  const length = 57 + data.length;
  const padLen = (55 - length) % 64;
  const padded = data.slice(7);
  padded.push(0x80);
  for (let i = 0; i < (padLen + 64) % 64; i += 1) padded.push(0);
  const bitLen = length * 8;
  for (let shift = 56; shift >= 0; shift -= 8) padded.push(Math.floor(bitLen / 2 ** shift) & 0xff);
  let state = sha256Init(data.slice(0, 7));
  for (let offset = 0; offset < padded.length; offset += 64) {
    const words = [];
    for (let i = 0; i < 16; i += 1) words.push(readUint32BE(padded, offset + i * 4));
    expandSchedule(words, 16);
    const working = sha256Rounds(state, words, 0);
    state = working.map((value, index) => add32(state[index], value));
  }
  const out = [];
  state.forEach((word) => {
    out.push((word >>> 24) & 0xff, (word >>> 16) & 0xff, (word >>> 8) & 0xff, word & 0xff);
  });
  return out;
}

function wordsLeEven(bytes) {
  const padded = bytes.slice();
  while (padded.length % 4) padded.push(0);
  const words = [];
  for (let i = 0; i < padded.length; i += 4) {
    words.push((padded[i] | (padded[i + 1] << 8) | (padded[i + 2] << 16) | (padded[i + 3] << 24)) >>> 0);
  }
  if (words.length % 2) words.push(0);
  return words;
}

function cs64Digest(data, digest) {
  let keyA = (digest[0] | (digest[1] << 8) | (digest[2] << 16) | (digest[3] << 24)) >>> 0;
  let keyB = (digest[4] | (digest[5] << 8) | (digest[6] << 16) | (digest[7] << 24)) >>> 0;
  keyA |= 1;
  keyB |= 1;
  const factors = [mul32(keyA, CS64_FACTOR), mul32(keyB, CS64_FACTOR)];
  const terms = CS64_COEFFICIENTS.map((pair, index) => mul32(pair[0], factors[index % 2]));
  const offsets = CS64_COEFFICIENTS.map((pair) => pair[1]);
  const words = wordsLeEven([0].concat(data));
  words.forEach((word, index) => {
    let term = mul32(word, index % 2 === 0 ? keyA : keyB);
    let offset = mul32(rol16(word), index % 2 === 0 ? 0xef0569fb : 0xc31713db);
    if (index === 0) {
      term = add32(term, mul32(CS64_ADJUSTMENT0, factors[0]));
      offset = add32(offset, CS64_ADJUSTMENT1);
    }
    terms.push(term);
    offsets.push(offset);
  });
  let swapAcc = 0;
  let swapLast = 0;
  let state = 0;
  let acc = 0;
  for (let index = 0; index < terms.length; index += 2) {
    const x = terms[index];
    const y = terms[index + 1];
    let t = rol16(add32(offsets[index], x));
    let q = mul32(t, 0x76f50f34);
    swapAcc = add32(swapAcc, add32(mul32(rol16(q), 0xc3efea97), q));
    t = rol16(add32(offsets[index + 1], y));
    q = mul32(t, 0x1881ce3c);
    swapLast = add32(mul32(rol16(q), 0x35bd1ec9), q);
    swapAcc = add32(swapAcc, swapLast);

    state = add32(mul32(state, keyA), x);
    state = mul32(rol16(state), 0xcf98b111);
    state = mul32(rol16(state), 0x87085b9f);
    state = mul32(rol16(state), 0x12ceb96d);
    state = mul32(rol16(state), 0x257e1d83);
    acc = add32(acc, state);
    t = add32(mul32(state, keyB), y);
    t = mul32(rol16(t), 0xa27416f5);
    t = mul32(rol16(t), 0xd38396ff);
    state = mul32(rol16(mul32(rol16(t), 0x7c932b89)), 0xbfa49f69);
    acc = add32(acc, state);
  }
  return [u32(swapLast ^ state), u32(swapAcc ^ acc)];
}

function toHex(bytes) {
  return bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function asciiBytes(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 1) out.push(text.charCodeAt(i) & 0xff);
  return out;
}

function generateSecMsGec(unixSeconds) {
  let ticks = unixSeconds == null ? Date.now() / 1000 : Number(unixSeconds);
  ticks += WIN_EPOCH;
  ticks -= ticks % 300;
  ticks *= 10000000;
  const payload = asciiBytes(`${Math.round(ticks)}${TRUSTED_CLIENT_TOKEN}`);
  const digest = sha256Digest(payload);
  const cs = cs64Digest(payload, digest);
  const csBytes = [
    cs[0] & 0xff, (cs[0] >>> 8) & 0xff, (cs[0] >>> 16) & 0xff, (cs[0] >>> 24) & 0xff,
    cs[1] & 0xff, (cs[1] >>> 8) & 0xff, (cs[1] >>> 16) & 0xff, (cs[1] >>> 24) & 0xff
  ];
  return `${toHex(csBytes)}-${toHex(digest)}`;
}

function randomHex(length) {
  let out = "";
  for (let i = 0; i < length; i += 1) out += Math.floor(Math.random() * 16).toString(16);
  return out.toUpperCase();
}

module.exports = {
  TRUSTED_CLIENT_TOKEN,
  generateSecMsGec,
  randomHex
};
