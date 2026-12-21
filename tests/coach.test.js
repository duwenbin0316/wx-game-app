const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plan = require('../miniprogram/pkg-coach/plan');
const store = require('../miniprogram/pkg-coach/store');

function page(name) {
  let instance;
  global.Page = definition => { instance = definition; };
  const file = require.resolve('../miniprogram/pkg-coach/pages/' + name + '/index');
  delete require.cache[file];
  require(file);
  instance.setData = (patch, done) => {
    Object.assign(instance.data, patch);
    if (done) done();
  };
  return instance;
}

function setup() {
  let saved;
  const events = [];
  global.wx = {
    getStorageSync: () => saved && JSON.parse(saved),
    setStorageSync: (key, value) => { saved = JSON.stringify(value); },
    navigateTo: ({ url }) => events.push(url),
    navigateBack: () => events.push('back'),
    showModal: args => { if (args.success) args.success({ confirm: true }); },
    showToast: args => events.push(args.title),
    setKeepScreenOn: args => events.push(args.keepScreenOn),
    createSelectorQuery: () => ({
      in() { return this; }, select() { return this; }, fields() { return this; }, exec() {}
    }),
    pageScrollTo() {},
    vibrateShort() {}
  };
  return events;
}

const event = dataset => ({ currentTarget: { dataset } });

test('大厅入口和三个分包路由均指向存在的页面', () => {
  const app = require('../miniprogram/app.json');
  const root = app.subpackages.find(p => p.name === 'coach');
  assert.equal(root.pages.length, 3);
  const home = fs.readFileSync(path.join(__dirname, '../miniprogram/pages/home/index.js'), 'utf8');
  assert.ok(home.includes('/' + root.root + '/' + root.pages[0]));
  for (const route of root.pages) {
    for (const ext of ['js', 'json', 'wxml', 'wxss']) {
      assert.ok(fs.existsSync(path.join(__dirname, '../miniprogram', root.root, route + '.' + ext)));
    }
  }
});

test('28 天 3 档时长、组间休息、每周目标和计时边界一致', () => {
  for (let w = 0; w < 4; w++) {
    const { days, rings } = plan.summary({ start: 0, log: {} }, w);
    assert.equal(days.length, 7);
    assert.equal(days.filter(d => d.type === 'strength').length, rings[2].goal);
    assert.equal(days.filter(d => d.type === 'walk').length, 3);
    assert.equal(days.filter(d => d.type === 'mobility').length, w < 2 ? 3 : 2);
    for (const { index, type } of days) {
      const lengths = type === 'walk' ? [4, [8, 10, 10, 12][w], [12, 12, 14, 16][w]] :
        type === 'strength' ? [4, 8, 10] : [4, 6, 8];
      lengths.forEach((minutes, mode) => {
        const course = plan.course(index, mode);
        assert.equal(course.minutes, minutes);
        let elapsed = 0;
        course.steps.forEach((step, i) => {
          assert.equal(plan.atTime(course.steps, elapsed).pos, i);
          elapsed += step.seconds * 1000;
          assert.equal(plan.atTime(course.steps, elapsed - 1).clock, '00:01');
        });
        assert.equal(plan.atTime(course.steps, elapsed), null);
      });
    }
  }
});

test('反馈按动作分类，只在两次足量轻松后建议进阶，吃力则减量', () => {
  const state = { start: 100, log: {} };
  const easy = { type: 'walk', mode: 1, minutes: 8, goal: 8, feel: '轻松' };
  state.log[100] = easy;
  state.log[102] = { ...easy, minutes: 4 };
  assert.doesNotMatch(plan.advice(state, 4).tip, /进阶/);
  state.log[102] = easy;
  assert.match(plan.advice(state, 4).tip, /进阶/);
  assert.equal(plan.advice(state, 4).mode, 1);
  state.log[104] = { ...easy, feel: '吃力' };
  assert.equal(plan.advice(state, 5).mode, 1);
  assert.equal(plan.advice(state, 7).mode, 0);
});

test('本地日历跨年及闰日按自然日计算', () => {
  assert.equal(plan.today(new Date(2024, 2, 1)) - plan.today(new Date(2024, 1, 28)), 2);
  assert.equal(plan.label(plan.today(new Date(2025, 11, 31, 23, 59)) + 1), '1/1');
});

test('新计划只允许当日开练，未来只可预览，补记不重复计数', () => {
  const events = setup();
  const home = page('index');
  home.onShow();
  assert.equal(home.data.index, 0);
  home.pickDay(event({ index: 2 }));
  home.rest();
  assert.deepEqual(store.load().log, {});
  const future = page('session');
  future.onLoad({ date: plan.today() + 2, mode: 1, manual: '1' });
  future.start();
  assert.equal(future.data.stage, 'detail');
  home.pickDay(event({ index: 0 }));
  home.openSession(event({ manual: 'yes' }));
  assert.match(events[0], /manual=1/);
  const s = page('session');
  s.onLoad({ date: plan.today(), mode: 1, manual: '1' });
  s.onInput({ detail: { value: '0' } });
  s.record(event({ index: 0 }));
  assert.equal(s.data.stage, 'feedback');
  s.onInput({ detail: { value: '9' } });
  s.record(event({ index: 2 }));
  s.record(event({ index: 0 }));
  assert.equal(s.data.stage, 'done');
  home.onShow();
  assert.equal(home.data.item.feel, '吃力');
  assert.equal(home.data.item.minutes, 9);
  assert.deepEqual(home.data.rings.map(x => x.value), [1, 1, 0]);
  home.pickDay(event({ index: 2 }));
  assert.equal(home.data.mode, 0);
});

test('切后台暂停，恢复后不计后台时间，结束和退出清除定时器', t => {
  const events = setup();
  const s = page('session');
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  s.onLoad({ date: plan.today(), mode: 2 });
  s.start();
  try {
    assert.equal(s.data.clock, '02:00');
    now += 125000;
    s.tick();
    assert.match(s.data.step.title, /快走/);
    s.onHide();
    assert.equal(s.timer, undefined);
    now += 600000;
    s.toggle();
    assert.equal(s.data.clock, '00:55');
    now += 595000;
    s.tick();
    assert.equal(s.data.stage, 'feedback');
    assert.equal(s.data.minutes, '12');
    assert.equal(s.timer, undefined);
    assert.deepEqual(events, [true, false, true, false]);
  } finally {
    s.onUnload();
  }
});

test('提前结束按实际整分钟，身体不适会持久暂停，恢复后采用轻量档', () => {
  setup();
  const s = page('session');
  s.onLoad({ date: plan.today(), mode: 1 });
  s.start();
  s.origin -= 75000;
  s.early();
  assert.equal(s.data.minutes, '1');
  s.stop();
  const home = page('index');
  home.onShow();
  assert.equal(home.data.stopped, true);
  home.confirmChange(event({}));
  assert.equal(home.data.mode, 0);
  assert.equal(home.data.stopped, false);
  home.onShow();
  assert.equal(home.data.mode, 0);
});

test('体重按天更新，周均排除空白日，删除记录同步进度', () => {
  setup();
  const state = store.load();
  const now = plan.today();
  state.weights[now - 8] = 72;
  state.weights[now - 2] = 71;
  store.save(state);
  const r = page('records');
  r.onShow();
  for (const value of ['0', 'NaN', '10.55', '2999']) {
    r.onInput({ detail: { value } });
    r.weigh();
    assert.equal(r.data.entries.length, 2);
  }
  for (const value of ['70', '70.2']) {
    r.onInput({ detail: { value } });
    r.weigh();
  }
  assert.equal(r.data.entries.length, 3);
  assert.equal(r.data.week, '70.6');
  assert.equal(r.data.previous, '72.0');
  r.remove(event({ day: now, kind: 'weights' }));
  assert.equal(r.data.entries.length, 2);
  const home = page('index');
  home.onShow();
  home.rest();
  assert.equal(home.data.rings[0].value, 1);
  r.remove(event({ day: now, kind: 'log' }));
  home.onShow();
  assert.equal(home.data.rings[0].value, 0);
});

test('存储写入失败不显示成功，下一轮保留已完成的历史', () => {
  setup();
  const state = store.load();
  state.start -= 28;
  state.log[state.start] = { title: '休息', type: 'rest', minutes: 0 };
  store.save(state);
  const home = page('index');
  home.onShow();
  home.confirmChange(event({ action: 'cycle' }));
  assert.equal(store.load().start, plan.today());
  assert.ok(store.load().log[state.start]);
  wx.setStorageSync = () => { throw Error('quota'); };
  home.rest();
  assert.equal(home.data.item, null);
  assert.equal(store.load().log[plan.today()], undefined);
});

test('原休息日可跟练舒展，反馈独立，保留旧休息打卡', () => {
  setup();
  const state = store.load();
  state.start -= 3;
  state.log[state.start + 1] = { type: 'rest', title: '休息', minutes: 0 };
  store.save(state);
  const home = page('index');
  home.onShow();
  assert.equal(home.data.days[1].name, '休息');
  assert.equal(home.data.days[3].name, '舒展');
  assert.equal(home.data.course.minutes, 6);
  const session = page('session');
  session.onLoad({ date: plan.today(), mode: 1 });
  session.start();
  try {
    assert.equal(session.data.stage, 'running');
    assert.equal(session.data.step.title, '原地踏步');
    session.origin -= 360000;
    session.tick();
    session.record(event({ index: 2 }));
  } finally {
    session.onUnload();
  }
  home.onShow();
  assert.deepEqual(home.data.rings.map(x => x.value), [2, 0, 0]);
  assert.equal(home.data.item.type, 'mobility');
  assert.equal(plan.advice(store.load(), 6).mode, 0);
  assert.equal(plan.advice(store.load(), 4).mode, 1);
  assert.equal(plan.advice(store.load(), 5).mode, 1);
});
