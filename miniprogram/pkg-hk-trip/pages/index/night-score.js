// 《维港夜航》· 90 BPM，16 小节。只在首次点播时合成，尾音绕回开头。
const RATE = 24000;
const BEAT = 16000;
const BARS = 16;
const N = BEAT * 4 * BARS;
const SIZE = 44 + 2 * N;
const chords = [
  [38, 53, 57, 60, 64], [34, 53, 57, 60, 62],
  [41, 52, 57, 60, 67], [36, 52, 55, 58, 62],
  [31, 53, 57, 58, 62], [33, 52, 55, 60, 64],
  [34, 53, 57, 60, 65], [33, 52, 55, 58, 61]
];

function pcmHeader(wav) {
  const view = new DataView(wav);
  const word = (i, x) => view.setUint16(i, x, true);
  const dword = (i, x) => view.setUint32(i, x, true);
  view.setUint32(0, 0x52494646); // RIFF
  dword(4, SIZE - 8);
  view.setUint32(8, 0x57415645); // WAVE
  view.setUint32(12, 0x666d7420);
  dword(16, 16);
  word(20, 1);
  word(22, 1);
  dword(24, RATE);
  dword(28, RATE * 2);
  word(32, 2);
  word(34, 16);
  view.setUint32(36, 0x64617461);
  dword(40, SIZE - 44);
}

async function render() {
  const mix = new Float32Array(N);
  const table = new Float32Array(4096);
  for (let i = 0; i < table.length; i++) table[i] = Math.sin(i * Math.PI / 2048);
  const sin = i => table[i & 4095];
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  // 缓存固定鼓采样，避免播放时持续占用定时器。
  let seed = 155;
  const drums = [0, 1, 2].map(kind => {
    const sound = new Float32Array([8400, 4800, 2100][kind]);
    let prev = 0;
    for (let i = 0; i < sound.length; i++) {
      const t = i / RATE;
      seed = (seed * 16807) % 2147483647;
      const noise = seed / 1073741824 - 1;
      if (!kind) sound[i] = Math.sin(6.283 * (53 * t + 2.8 * (1 - Math.exp(-40 * t)))) * Math.exp(-13 * t);
      else if (kind === 1) sound[i] = (.54 * Math.sin(1256 * t) + .48 * noise) * Math.exp(-28 * t);
      else sound[i] = (noise - prev) * Math.exp(-68 * t);
      prev = noise;
    }
    return sound;
  });

  function hit(at, kind, gain) {
    const start = Math.round(at * BEAT);
    const sound = drums[kind];
    for (let i = 0; i < sound.length; i++) mix[(start + i) % N] += gain * sound[i];
  }

  // 电钢琴、低音和带短回声的钟音，统一以采样点计时。
  function tone(at, key, beats, gain, voice = 0) {
    const start = Math.round(at * BEAT);
    const step = 4096 * 440 * Math.pow(2, (key - 69) / 12) / RATE;
    const len = Math.round(beats * BEAT);
    const decay = Math.exp(-[1.23, .92, 2.7][voice] / RATE);
    const attack = voice === 0 ? 620 : 160;
    let env = gain;
    for (let i = 0; i < len; i++) {
      const phase = step * i;
      const s = sin(phase);
      let value;
      if (voice === 0) value = .56 * s + .44 * sin(phase * 1.003) + .22 * sin(phase * 3.997) * env / gain;
      else if (voice === 1) value = s + .32 * sin(phase * 2) + .14 * sin(phase * 3);
      else value = s + .3 * sin(phase * 2.01) + .12 * sin(phase * 4.01);
      value *= env * Math.min(1, i / attack, (len - i) / 3200);
      mix[(start + i) % N] += value;
      if (voice === 2) {
        mix[(start + i + 12000) % N] += value * .28;
        mix[(start + i + 24000) % N] += value * .11;
      }
      env *= decay;
    }
  }

  const theme = [
    [0, 76], [.77, 81], [1.56, 79], [2.5, 77], [4.52, 74], [6, 72],
    [8, 69], [9.54, 72], [10.25, 76], [11.53, 77], [13, 74], [15.52, 72],
    [16, 70], [17.54, 74], [18.25, 77], [20, 76], [22.5, 72],
    [24.54, 69], [26, 65], [27.54, 69], [28, 73], [30.52, 76]
  ];
  for (let bar = 0; bar < BARS; bar++) {
    const t = bar * 4;
    const [root, ...notes] = chords[bar % 8];
    notes.forEach((key, j) => tone(t + j * .016, key, 4.35, .083));
    await tick();
    tone(t, root, 1.8, .22, 1);
    tone(t + 2.54, root + (bar % 2 ? 7 : 12), 1.28, .14, 1);
    if (bar > 1 && bar < 15) {
      hit(t, 0, .31);
      hit(t + 2.54, 0, .24);
      hit(t + 1.025, 1, .12);
      hit(t + 3.025, 1, .14);
      for (let j = 0; j < 8; j++) hit(t + j / 2 + (j % 2) * .042, 2, j % 2 ? .048 : .023);
      if (bar >= 8) notes.forEach((key, j) => tone(t + .54 + j, key + 12, 1, .039, 2));
    }
    theme.forEach(([at, key]) => {
      if (Math.floor(at / 4) === bar % 8) tone(at + (bar >= 8 ? 32 : 0), key, 2.4, .115, 2);
    });
    await tick();
  }

  const wav = new ArrayBuffer(SIZE);
  pcmHeader(wav);
  const out = new Int16Array(wav, 44);
  for (let i = 0; i < N; i++) out[i] = Math.max(-31000, Math.min(31000, mix[i] * 30500));
  return wav;
}

module.exports = { render, SIZE };
