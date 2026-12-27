const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS, TIERS, PER_TIER } = require('../miniprogram/pages/sokoban/levels');
const puzzle = require('../miniprogram/pages/sokoban/puzzle');
const progress = require('../miniprogram/pages/sokoban/progress');

function makePage(t, game, store = {}) {
  let page;
  const file = require.resolve('../miniprogram/pages/' + game + '/index');
  const prev = { Page: global.Page, wx: global.wx };
  global.Page = config => { page = config; };
  global.wx = {
    getStorageSync: key => structuredClone(store[key]),
    setStorageSync: (key, value) => { store[key] = structuredClone(value); },
    showToast: ({ title }) => { page.toast = title; },
    showModal: options => { page.modal = options; },
    showActionSheet: options => { page.sheet = options; }
  };
  delete require.cache[file];
  require(file);
  page._initAudio = () => {};
  page.setData = patch => Object.assign(page.data, patch);
  page.onLoad();
  if (game === 'sokoban') {
    page._W = 360;
    page._H = 340;
    page._top = page._left = 0;
    page._buildLevelArt = () => {};
    page._loadLevel(LEVELS.findIndex(level => level.id === page._save.current));
  }
  t.after(() => {
    if (game === 'sokoban') page.onUnload();
    Object.assign(global, prev);
    delete require.cache[file];
  });
  return page;
}

test('方块重置先选模式再确认，冲刺按时间显示，清空不影响模式、设置或其他游戏', t => {
  const store = {
    tetris_mode: 'sprint', tetris_best_v2: { marathon: 321, sprint: 62500, ultra: 42, rise: 10 },
    tetris_settings: { sound: false }, sokoban_unlocked: 7
  };
  const page = makePage(t, 'tetris', store);
  page.onResetRecords();
  assert.match(page.sheet.itemList[1], /1:02.50/);
  page.sheet.success({ tapIndex: -1 });
  assert.equal(page.modal, undefined);
  page.sheet.success({ tapIndex: 1 });
  page.modal.success({ confirm: false });
  assert.equal(store.tetris_best_v2.sprint, 62500);
  page.onResetRecords();
  page.sheet.success({ tapIndex: 1 });
  page.modal.success({ confirm: true });
  assert.equal(page._best, 0);
  assert.equal(page.data.modeList[1].best, '');
  assert.deepEqual(store.tetris_best_v2, { marathon: 321, ultra: 42, rise: 10 });
  page.onResetRecords();
  page.sheet.success({ tapIndex: 3 });
  page.modal.success({ confirm: true });
  assert.deepEqual(store, {
    tetris_mode: 'sprint', tetris_best_v2: {}, tetris_settings: { sound: false }, sokoban_unlocked: 7
  });
  assert.ok(page.data.modeList.every(mode => !mode.best));
  page.onResetRecords();
  assert.match(page.toast, /没有/);
});

test('方块重置失败保持原纪录，局内不能重置', t => {
  const page = makePage(t, 'tetris', { tetris_best_v2: { marathon: 99 } });
  page.data.gameState = 'playing';
  page.onResetRecords();
  assert.equal(page.sheet, undefined);
  page.data.gameState = 'menu';
  page.onResetRecords();
  page.sheet.success({ tapIndex: 0 });
  wx.setStorageSync = () => { throw new Error('write failed'); };
  page.modal.success({ confirm: true });
  assert.match(page.toast, /失败/);
  assert.equal(page._bests.marathon, 99);
  assert.match(page.data.modeList[0].best, /99/);
});

test('四档 24 关都可解且最少步数递增，路径逐步带入真实页面完成，结算时锁定输入', t => {
  const page = makePage(t, 'sokoban');
  assert.equal(LEVELS.length, TIERS.length * PER_TIER);
  assert.equal(LEVELS.length, 24);
  assert.equal(new Set(LEVELS.map(level => level.id)).size, 24);
  for (const [index, level] of LEVELS.entries()) {
    assert.ok(index === 0 || LEVELS[index - 1].par <= level.par);
    assert.equal(level.map.join('').match(/[@+]/g).length, 1);
    assert.ok(progress.available(page._save, index));
    page._loadLevel(index);
    const board = page._board;
    assert.equal(board.start.boxes.length, board.distances.length);
    const search = puzzle.search(board, board.start);
    let answer;
    while (!answer) answer = search(500);
    assert.equal(answer.path?.length, level.par, level.name);
    for (const key of answer.path) {
      page._move(puzzle.DIRECTIONS.indexOf(key));
      assert.equal(page.data.blocked, false, level.name);
    }
    assert.equal(page.data.gameState, 'settling');
    assert.equal(page.data.placed, page.data.total);
    assert.equal(page.data.isAllDone, index === LEVELS.length - 1);
    assert.equal(page.data.best, level.par);
    page.onUndo();
    page._move(0);
    assert.equal(page.data.steps, level.par);
    assert.equal(page.data.cleared, index + 1);
  }
});

test('旧存档按原关卡迁移，所有难度首关可选，切换和重载可继续并撤销', t => {
  const store = { sokoban_unlocked: 3, sokoban_best: { 0: 4, 1: 7, 2: 20 } };
  const page = makePage(t, 'sokoban', store);
  assert.equal(page.data.levelName, '经典小屋');
  assert.equal(page._save.best.warmup, 4);
  assert.equal(page._save.best.gate, 20);
  assert.equal(page._save.best.first, undefined);
  for (let tier = 0; tier < 4; tier++) assert.ok(progress.available(page._save, tier * PER_TIER));
  assert.ok(!progress.available(page._save, 23));
  page.onSelectShow();
  page.onSelectLevel({ currentTarget: { dataset: { index: 23 } } });
  assert.match(page.toast, /第 23 关/);
  assert.equal(page.data.levelName, '经典小屋');
  page.onSelectLevel({ currentTarget: { dataset: { index: 0 } } });
  page._move(3);
  page.onSelectShow();
  page.onSelectLevel({ currentTarget: { dataset: { index: 6 } } });
  assert.equal(page.data.steps, 0);
  page._loadLevel(0);
  assert.equal(page.data.steps, 1);
  page.onHide();
  delete store.sokoban_unlocked;
  const saved = progress.load();
  assert.ok(progress.available(saved, LEVELS.findIndex(l => l.legacy === 3)));
  assert.equal(saved.paths.first, 'r');
  assert.equal(saved.current, 'first');
  page.onUndo();
  assert.equal(page.data.steps, 0);
  assert.deepEqual(page._state, page._board.start);
  assert.deepEqual(store.sokoban_best, { 0: 4, 1: 7, 2: 20 });
});

test('读取异常时允许临时试玩，不覆盖已有进度', t => {
  const store = { sokoban_best: { 0: 6 } };
  const page = makePage(t, 'sokoban', store);
  const before = structuredClone(store);
  wx.getStorageSync = () => { throw new Error('read failed'); };
  page.onLoad();
  page._loadLevel(0);
  page._move(3);
  page._move(3);
  page.onHide();
  assert.equal(page.data.gameState, 'settling');
  assert.match(page.toast, /读取失败/);
  assert.deepEqual(store, before);
});

test('实时提示会随移动更新，偏离后重新寻路，死角可撤回到上一推之前', t => {
  const page = makePage(t, 'sokoban');
  page.onHint();
  assert.equal(page._hint, 'rr');
  page._move(3);
  assert.equal(page._hint, 'r');
  page.onUndo();
  page._move(0);
  page.onHint();
  assert.ok(page._hint.length > 2);
  page._move(3);
  page._move(1);
  assert.ok(page.data.blocked);
  page._move(2);
  page.onHint();
  assert.equal(page.data.steps, 2);
  assert.equal(page.data.blocked, false);
  assert.deepEqual(page._state.boxes, page._board.start.boxes);
  page.onHint();
  assert.ok(page._hint);
});

test('点空地绕箱走，点相邻箱推动，滑动一次走一步，撤销会中断自动走位', async t => {
  const page = makePage(t, 'sokoban');
  const start = page._state;
  assert.equal(puzzle.walk(page._board, start, start.player + 1), null);
  const path = puzzle.walk(page._board, start, start.player + 2);
  assert.equal(path.length, 4);
  page._left = 50;
  page._top = 110;
  const tap = (x, y, dx = 0) => {
    const clientX = page._left + page._offX + (x + .5) * page._cell;
    const clientY = page._top + page._offY + (y + .5) * page._cell;
    page.onTouchStart({ touches: [{ clientX, clientY }] });
    page.onTouchEnd({ changedTouches: [{ clientX: clientX + dx, clientY }] });
  };
  tap(4, 2);
  page.onUndo();
  await new Promise(resolve => setTimeout(resolve, 115));
  assert.equal(page.data.steps, 0);
  const box = { x: page._offX + 3.5 * page._cell, y: page._offY + 2.5 * page._cell };
  page.onTouchStart({ touches: [box] });
  page.onTouchEnd({ changedTouches: [box] });
  assert.equal(page._state.boxes[0], start.player + 2);
  tap(3, 2, 80);
  assert.equal(page.data.gameState, 'settling');
  assert.equal(page.data.steps, 2);
  page._loadLevel(1);
  await new Promise(resolve => setTimeout(resolve, 510));
  assert.equal(page.data.gameState, 'playing');
  assert.equal(page.data.levelName, '热身');
});
