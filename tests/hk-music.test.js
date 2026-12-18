const test = require('node:test');
const assert = require('node:assert/strict');
const score = require('../miniprogram/pkg-hk-trip/pages/index/night-score');
const { createMusic } = require('../miniprogram/pkg-hk-trip/pages/index/music');

function device() {
  const files = new Map();
  let key = '';
  const events = [];
  const states = [];
  const fs = {
    statSync(path) { return { size: files.get(path).byteLength }; },
    accessSync(path) { assert.ok(files.has(path)); },
    writeFileSync(path, data) { files.set(path, data); },
    copyFile({ destPath, success }) { files.set(destPath, 'custom'); success(); },
    unlinkSync(path) { files.delete(path); }
  };
  const api = {
    env: { USER_DATA_PATH: '/user' },
    getFileSystemManager: () => fs,
    getStorageSync: () => key,
    setStorageSync: (_, value) => { key = value; },
    removeStorageSync: () => { key = ''; },
    showToast() {},
    showActionSheet({ success }) { success({ tapIndex: 0 }); },
    chooseMessageFile({ success }) {
      success({ tempFiles: [{ path: '/temp', name: 'my.mp3', size: 100 }] });
    },
    createInnerAudioContext() {
      return {
        onPlay(fn) { this.played = fn; },
        onPause(fn) { this.paused = fn; },
        onError(fn) { this.failed = fn; },
        play() { assert.ok(this.loop); events.push(this.src); this.played(); },
        pause() { events.push('pause'); this.paused(); },
        destroy() { events.push('destroy'); }
      };
    }
  };
  return { api, events, files, states, start: () => createMusic(api, s => states.push(s)) };
}

test('首次合成时离开，完成后不偷播，返回点击后复用本地 WAV', async () => {
  const { start, files, events, states } = device();
  const original = score.render;
  let ready;
  score.render = () => new Promise(resolve => { ready = resolve; });
  try {
    const music = start();
    music.toggle();
    music.hide();
    const wav = await original();
    assert.equal(wav.byteLength, score.SIZE);
    assert.equal(new DataView(wav).getUint32(24, true), 24000);
    assert.ok(new Int16Array(wav, 44).some(sample => sample > 1000));
    ready(wav);
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(files.size, 1);
    assert.equal(events.length, 0);
    music.show();
    music.toggle();
    await Promise.resolve();
    assert.equal(states.at(-1), 'playing');
    music.toggle();
    assert.equal(events.at(-1), 'pause');
    music.destroy();
    assert.equal(events.at(-1), 'destroy');
  } finally {
    score.render = original;
  }
});

test('自选曲目只保留本机副本，支持下次点播及切回内置音乐', async () => {
  const { start, files, events, api } = device();
  const music = start();
  music.menu();
  assert.match(events[0], /^\/user\/hk-music-\d+\.mp3$/);
  music.destroy();
  const next = start();
  next.toggle();
  assert.equal(events.at(-1), events[0]);
  next.hide();
  assert.equal(events.at(-1), 'pause');
  next.show();
  files.set('/user/hk-night-1.wav', { byteLength: score.SIZE });
  api.showActionSheet = ({ success }) => success({ tapIndex: 1 });
  next.menu();
  await Promise.resolve();
  assert.equal(events.at(-1), '/user/hk-night-1.wav');
  assert.ok(!files.has(events[0]));
  next.destroy();
});
