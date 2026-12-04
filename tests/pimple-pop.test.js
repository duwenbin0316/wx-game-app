const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Board = require('../miniprogram/pages/pimple-pop/board');
const { renderSfx } = require('../miniprogram/utils/wood-sfx');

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

test('每张脸的目标分开，窄屏和大屏都能命中，布局可从存档重建', () => {
  for (let round = 1; round <= 32; round++) {
    const spots = Board.makeBoard(round);
    assert.deepEqual(spots, Board.makeBoard(round));
    assert.equal(new Set(spots.map(p => p.kind)).size, 3);
    for (const scale of [Board.layout(320, 270).scale, Board.layout(430, 600).scale]) {
      spots.forEach((p, i) => {
        assert.equal(Board.hitSpot(spots, 0, p.x, p.y, scale), i);
        assert.equal(Board.hitSpot(spots, 1 << i, p.x, p.y, scale), -1);
      });
    }
  }
});

test('提早松手、移动出界、多指及后台中断均不清除目标', () => {
  const { page, point, advance } = game();
  const t = point(0);
  const press = () => page.onPress({ touches: [t] });
  press(); advance(100); page.onRelease({ changedTouches: [t] });
  assert.equal(page.data.cleared, 0);
  press(); page.onMove({ touches: [{ ...t, x: t.x + 50 }] });
  assert.equal(page._press, null);
  press(); page.onPress({ touches: [t, { ...t, identifier: 4 }] });
  assert.equal(page._press, null);
  press(); page.onHide(); advance(2000); page.onShow();
  page.onRelease({ changedTouches: [t] });
  assert.equal(page.data.cleared, 0);
});

test('按压满时只记一次，退出后恢复，整张清好后可再开一张', () => {
  const { page, point, advance, storage } = game();
  page.onMute();
  for (let i = 0; i < page._spots.length; i++) {
    const t = point(i);
    page.onPress({ touches: [t] });
    advance(page._spots[i].hold);
    page.onRelease({ changedTouches: [t] });
    page.onRelease({ changedTouches: [t] });
    assert.equal(page.data.cleared, i + 1);
  }
  const restored = game(storage).page;
  assert.equal(restored.data.complete, true);
  assert.equal(restored.data.muted, true);
  restored.onNext();
  assert.equal(restored.data.round, 2);
  assert.equal(restored.data.cleared, 0);
  assert.equal(restored.data.complete, false);
  assert.equal(game(storage).page.data.round, 2);
});

test('噗声在两种常用采样率下有可听瞬态，尾部回到零', () => {
  for (const sr of [44100, 48000]) {
    const data = renderSfx('porePop', sr);
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.some(v => Math.abs(v) > 0.4));
    assert.equal(Math.abs(data[data.length - 1]), 0);
  }
});

test('双指夹在目标两侧，合拢才出芯，停住或提前抬手不会误挤', () => {
  const { page, point, advance } = game();
  const tips = gap => [-1, 1].map((side, i) => ({ ...point(0), x: point(0).x + side * gap / 2, identifier: i }));
  page.onPress({ touches: tips(60) });
  advance(5000);
  assert.equal(page._pressure(Date.now()), 0);
  page.onMove({ touches: tips(50) });
  assert.ok(page._press.force > 0 && page._press.force < 1);
  page.onRelease({ touches: [tips(50)[0]], changedTouches: [tips(50)[1]] });
  assert.equal(page.data.cleared, 0);
  page.onPress({ touches: tips(60) });
  page.onMove({ touches: tips(30).reverse() });
  assert.equal(page.data.cleared, 1);
  page.onRelease({ changedTouches: tips(30) });
  assert.equal(page.data.cleared, 1);
});
