const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Board = require('../miniprogram/pages/pimple-pop/board');
const { renderSfx, createWoodPlayer } = require('../miniprogram/utils/wood-sfx');

function game(storage = {}) {
  let page;
  let now = 1000;
  const root = path.join(__dirname, '../miniprogram/pages/pimple-pop');
  vm.runInNewContext(fs.readFileSync(path.join(root, 'index.js'), 'utf8'), {
    Page: spec => { page = spec; }, require: s => require(path.resolve(root, s)),
    Date: { now: () => now }, console,
    wx: { getStorageSync: k => storage[k], setStorageSync: (k,v) => { storage[k] = v; } },
  });
  page.setData = patch => Object.assign(page.data, patch);
  page.onLoad();
  page._layout = { x: 0, y: 0, scale: 1 };
  const point = i => ({ x: page._spots[i].x, y: page._spots[i].y, identifier: 3 });
  return { page, advance: t => { now += t; }, point, storage };
}

function touchSequence(page, from, to) {
  page.onPress({ touches: [from] });
  page.onMove({ touches: [to] });
  page.onRelease({ changedTouches: [to] });
}

test('推多少露多少，长按不增长，退回和重复的 move 不会重复累计', () => {
  const { page, point, advance } = game();
  const p = page._spots[0], a = { ...point(0), x: p.x - 18 }, b = { ...a, x: a.x + 8 };
  page.onPress({ touches: [a] });
  advance(5000);
  assert.equal(p.exposed, 0);
  page.onMove({ touches: [b] });
  const partial = p.exposed;
  assert.ok(partial > 0 && partial < 1);
  page.onMove({ touches: [b] });
  page.onRelease({ changedTouches: [a] });
  assert.equal(p.exposed, partial);
  page.onPress({ touches: [a] });
  page.onMove({ touches: [{ ...a, y: a.y + 35 }] });
  assert.equal(p.exposed, partial);
  assert.equal(page._gesture, null);
});

test('两指合拢可露头，同一手势不自动拔出；失去触点后停止接收位移', () => {
  const { page, point } = game();
  const tips = gap => [-1, 1].map((s, i) => ({ ...point(0), x: point(0).x + s * gap / 2, identifier: i }));
  page.onPress({ touches: tips(78) });
  page.onMove({ touches: tips(64).reverse() });
  const partial = page._spots[0].exposed;
  assert.ok(partial > 0 && partial < 1);
  page.onMove({ touches: [tips(64)[0]] });
  page.onMove({ touches: tips(40) });
  assert.equal(page._spots[0].exposed, partial);
  page.onPress({ touches: tips(78) });
  page.onMove({ touches: tips(34) });
  assert.equal(page._spots[0].exposed, 1);
  assert.equal(page.data.pullMode, true);
  assert.equal(page.data.cleared, 0);
});

test('半截松手和切后台可续拔；实际脱离才清除且只计一次', () => {
  const { page, point, storage } = game();
  const p = page._spots[0], a = point(0);
  touchSequence(page, { ...a, x: a.x - 16 }, { ...a, x: a.x + 12 });
  const end = { ...Board.tip(p), identifier: 3 };
  page.onPress({ touches: [end] });
  page.onMove({ touches: [{ ...end, y: end.y + 16 }] });
  assert.equal(p.dy, 0);
  page.onMove({ touches: [{ ...end, y: end.y - 15 }] });
  page.onHide();
  const restored = game(storage).page;
  assert.equal(restored._spots[0].dy, p.dy);
  assert.ok(p.dy < 0 && !p.done);
  const tip = { ...Board.tip(p), identifier: 3 };
  touchSequence(restored, tip, { ...tip, y: tip.y - 80 });
  restored.onRelease({ changedTouches: [tip] });
  assert.equal(restored.data.cleared, 1);
  assert.equal(game(storage).page.data.cleared, 1);
});

test('清完整区、换区及旧版静音设置', () => {
  const { page, storage } = game({ pimple_pop_v1: { round: 2, muted: true, mask: 63 } });
  assert.equal(page.data.round, 2);
  assert.equal(page.data.muted, true);
  assert.equal(page.data.cleared, 0);
  for (const p of page._spots) {
    const a = { x: p.x, y: p.y, identifier: 0 };
    touchSequence(page, a, { ...a, x: a.x + 56 });
    const tip = { ...Board.tip(p), identifier: 0 };
    touchSequence(page, tip, { ...tip, y: tip.y - 90 });
  }
  assert.equal(page.data.complete, true);
  assert.equal(game(storage).page.data.complete, true);
  page.onNext();
  assert.equal(page.data.round, 3);
  assert.equal(page.data.cleared, 0);
  assert.equal(page.data.complete, false);
});

test('噗声在两种常用采样率下有可听瞬态，尾部回到零', () => {
  for (const sr of [44100, 48000]) {
    const data = renderSfx('porePop', sr);
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.some(v => Math.abs(v) > 0.4));
    assert.equal(Math.abs(data[data.length - 1]), 0);
  }
});

test('同样行程在后段露出更少，分段推不会绕过阻力', () => {
  for (const p of Board.makeBoard(1)) {
    const early = Board.pushExposure(p, 0, 5);
    const late = Board.pushExposure(p, 0.7, 5) - 0.7;
    assert.ok(late > 0 && late < early);
    assert.ok(Math.abs(Board.pushExposure(p, early, 7) - Board.pushExposure(p, 0, 12)) < 1e-12);
    assert.equal(Board.pushExposure(p, 0.7, -3), 0.7);
  }
});

test('单指和双指仅在实际推进时发声，静音和挂起可中断', () => {
  for (const pinch of [false, true]) {
    const { page, point, advance } = game();
    const a = point(0);
    const tips = d => pinch
      ? [-1, 1].map((s, i) => ({ ...a, x: a.x + s * (35 - d / 2), identifier: i }))
      : [{ ...a, x: a.x - 18 + d }];
    const sounds = [];
    let stops = 0;
    page._player = { playMotion: (...args) => sounds.push(args), endMotion() {}, stopAll: () => { stops++; } };
    page.onPress({ touches: tips(0) });
    assert.equal(sounds.length, 0);
    const move = d => page.onMove({ touches: tips(d) });
    move(3);
    move(4);
    advance(90);
    move(4);
    move(1);
    assert.equal(sounds.length, 1);
    move(12);
    assert.deepEqual(sounds.map(([name]) => name), ['poreSqueeze', 'poreSqueeze']);
    assert.ok(sounds[1][2] > sounds[0][2]);
    page.onMute();
    advance(80);
    move(18);
    page.onHide();
    move(22);
    assert.equal(stops, 2);
    assert.equal(sounds.length, 2);
  }
});

test('挤压、露头、夹取和拔出音色的采样完整，提示音比拔出声轻', () => {
  for (const sr of [44100, 48000]) {
    const peaks = ['poreSqueeze', 'poreGrip', 'poreRise', 'porePop'].map(name => {
      const data = renderSfx(name, sr);
      assert.ok(data.every(Number.isFinite));
      if (name === 'poreSqueeze') {
        assert.ok(Math.abs(data[0] - data[data.length - 1]) < 0.04);
      } else {
        assert.equal(Math.abs(data[0]), 0);
        assert.equal(Math.abs(data[data.length - 1]), 0);
      }
      return data.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0);
    });
    const [squeeze, grip, rise, pop] = peaks;
    assert.ok(squeeze > 0 && squeeze < pop && grip > 0 && grip < rise && rise < pop);
  }
});

test('连续移动复用声源，停手自动淡出，静音时停止后续播放', async () => {
  const sources = [];
  const param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {},
    linearRampToValueAtTime(v) { this.value = v; } });
  const ctx = {
    currentTime: 1, sampleRate: 44100,
    createBuffer: (_, length, sr) => ({ duration: length / sr, getChannelData: () => new Float32Array(length) }),
    createGain: () => ({ gain: param(), connect() {}, disconnect() {} }),
    createBufferSource() {
      const src = { playbackRate: param(), connect(node) { this.level = node.gain; },
        start() { sources.push(this); }, stop(at) { this.stopAt = at; } };
      return src;
    },
  };
  const player = createWoodPlayer(ctx, ['poreSqueeze']);
  player.playMotion('poreSqueeze', 1, 0.31);
  player.playMotion('poreSqueeze', 0.95, 0.40);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].level.value, 0.40);
  assert.equal(sources[0].playbackRate.value, 0.95);
  await new Promise(resolve => setTimeout(resolve, 115));
  assert.equal(sources[0].level.value, 0);
  assert.ok(sources[0].stopAt > ctx.currentTime);
  player.playMotion('poreSqueeze', 1, 0.31);
  player.stopAll();
  assert.equal(sources.length, 2);
  assert.equal(sources[1].level.value, 0);
  assert.ok(sources[1].stopAt);
});

test('微距镜避开双指和毛孔，续推沿用原位置，切后台和换区收起', () => {
  const { page, point, advance } = game();
  const a = point(0);
  page._canvas = { requestAnimationFrame: () => 1, cancelAnimationFrame() {} };
  page._width = 332;
  page._height = 332;
  page._layout = Board.layout(332, 332);
  const tips = [-1, 1].map((sign, i) => ({ x: a.x + 166 + sign * 48, y: a.y + 166, identifier: i }));
  page.onPress({ touches: tips });
  const lens = page._loupe;
  assert.ok(lens.x >= lens.radius && lens.x <= 332 - lens.radius);
  assert.ok(lens.y >= lens.radius && lens.y <= 332 - lens.radius);
  for (const finger of tips) {
    assert.ok(Math.hypot(lens.x - finger.x, lens.y - finger.y) > lens.radius + 30);
  }
  page.onCancel();
  assert.ok(Number.isFinite(lens.close));
  advance(50);
  page.onPress({ touches: tips });
  assert.equal(page._loupe, lens);
  assert.equal(lens.close, Infinity);
  page.onHide();
  assert.equal(page._loupe, null);
  page.onShow();
  page.onPress({ touches: tips });
  page.onNext();
  assert.equal(page._loupe, null);
});

test('快速甩动时回弹起点停在脱离长度，避免镊尖飞出镜外', () => {
  for (const p of Board.makeBoard(1)) {
    const start = { x: 0, y: 0, dx: 0, dy: 0 };
    assert.ok(Board.pull(p, start, { x: 120, y: -420 }));
    assert.ok(Math.abs(Math.hypot(p.dx, p.dy) - p.limit) < 1e-9);
  }
});

test('露头、夹住、续拔和脱离依次反馈，脱离时先结束拉伸声', () => {
  const { page, point, advance } = game();
  const log = [];
  page._player = {
    play: name => log.push(name),
    playMotion: (name, rate) => log.push(rate),
    endMotion: () => log.push('end'),
  };
  const a = point(0);
  touchSequence(page, a, { ...a, x: a.x + 30 });
  assert.deepEqual(log, ['poreRise', 'end']);
  const tip = { ...Board.tip(page._spots[0]), identifier: 3 };
  page.onPress({ touches: [tip] });
  const move = dy => page.onMove({ touches: [{ ...tip, y: tip.y - dy }] });
  move(9);
  advance(32);
  move(24);
  assert.equal(log[2], 'poreGrip');
  assert.ok(log[4] > log[3]);
  move(80);
  assert.deepEqual(log.slice(5), ['end', 'porePop']);
});
