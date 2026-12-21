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

const monday = plan.today(new Date(2026, 11, 21));
function startMonday(t) {
  setup();
  t.mock.method(plan, 'today', () => monday);
}

test('任意星期开始均按实际工作日分两段，周末为室内整课', () => {
  for (let offset = 0; offset < 7; offset++) {
    const start = monday + offset;
    for (let w = 0; w < 4; w++) {
      const state = { start, log: {} };
      const expected = [7, 5, 3];
      const { days, rings } = plan.summary(state, w);
      assert.deepEqual(rings.map(x => x.goal), expected);
      let minutes = 0;
      for (const { index } of days) {
        const date = start + index;
        const list = plan.slots(date);
        const day = (offset + index) % 7;
        assert.deepEqual(list.map(x => x.key), day < 5 ? ['lunch', 'evening'] : ['indoor']);
        if (day < 5) assert.equal(list[0].type, 'walk');
        assert.equal(list.at(-1).type, ['strength', 'cardio', 'mobility', 'strength', 'mobility', 'strength', 'cardio'][day]);
        state.log[date] = {};
        for (const { key, type } of list) {
          const lengths = [0, 1, 2].map(mode => {
            const course = plan.course(start, date, key, mode);
            let elapsed = 0;
            course.steps.forEach((step, i) => {
              assert.equal(plan.atTime(course.steps, elapsed).pos, i);
              elapsed += step.seconds * 1000;
              assert.equal(plan.atTime(course.steps, elapsed - 1).clock, '00:01');
            });
            assert.equal(plan.atTime(course.steps, elapsed), null);
            assert.equal(course.minutes * 60000, elapsed);
            return course.minutes;
          });
          assert.equal(lengths[0], 4);
          assert.ok(lengths[2] > lengths[1] && lengths[1] > 4);
          if (type === 'walk') assert.equal(lengths[1], [12, 15, 18, 20][w]);
          state.log[date][key] = { type, minutes: lengths[1] };
          minutes += lengths[1];
        }
      }
      const result = plan.summary(state, w);
      assert.deepEqual(result.rings.map(x => x.value), expected);
      assert.equal(result.minutes, minutes);
    }
  }
});

test('所有课程的每个计时段都有本地动作图，预览可放大和关闭', t => {
  startMonday(t);
  const sessionDir = path.join(__dirname, '../miniprogram/pkg-coach/pages/session');
  const images = new Set();
  for (let date = monday; date < monday + 28; date++) {
    for (const { key } of plan.slots(date)) {
      for (const mode of [0, 1, 2]) {
        for (const step of plan.course(monday, date, key, mode).steps) {
          assert.match(step.image, /^\.\.\/\.\.\/moves\/[a-z-]+\.png$/, step.title);
          images.add(step.image);
        }
      }
    }
  }
  for (const image of images) {
    const png = fs.readFileSync(path.join(sessionDir, image));
    assert.equal(png.toString('ascii', 1, 4), 'PNG', image);
  }
  const session = page('session');
  session.onLoad({ date: monday, slot: 'evening', mode: 1 });
  session.showExample(event({ index: 1 }));
  assert.equal(session.data.example.image, '../../moves/sit-stand.png');
  session.closeExample();
  assert.equal(session.data.example, null);
  assert.equal(session.data.stage, 'detail');
});

test('反馈只对同类生效，只有足量两次轻松才提示进阶', () => {
  const state = { start: monday, log: {} };
  const easy = { type: 'walk', mode: 1, minutes: 12, goal: 12, feel: '轻松' };
  state.log[monday] = { lunch: easy };
  state.log[monday + 1] = { lunch: { ...easy, minutes: 4 } };
  assert.doesNotMatch(plan.advice(state, monday + 2, 'walk').tip, /进阶/);
  state.log[monday + 1].lunch = easy;
  assert.match(plan.advice(state, monday + 2, 'walk').tip, /进阶/);
  assert.equal(plan.advice(state, monday + 2, 'walk').mode, 1);
  state.log[monday + 2] = { lunch: { ...easy, feel: '吃力' } };
  assert.equal(plan.advice(state, monday + 3, 'strength').mode, 1);
  assert.equal(plan.advice(state, monday + 3, 'walk').mode, 0);
});

test('午间与晚间分别记录、删除和计数，不能重复打卡', t => {
  startMonday(t);
  const home = page('index');
  home.onShow();
  assert.equal(plan.pickSlot(monday, {}, 12), 'lunch');
  assert.equal(plan.pickSlot(monday, {}, 18), 'evening');
  for (const slot of ['lunch', 'evening']) {
    home.pickSession(event({ slot }));
    const s = page('session');
    s.onLoad({ date: monday, slot, mode: 1, manual: '1' });
    s.onInput({ detail: { value: '0' } });
    s.record(event({ index: 0 }));
    assert.equal(s.data.stage, 'feedback');
    s.onInput({ detail: { value: '10' } });
    s.record(event({ index: 1 }));
    s.record(event({ index: 2 }));
    assert.equal(s.data.stage, 'done');
    home.onShow();
    if (slot === 'lunch') {
      assert.equal(home.data.slot, 'evening');
      assert.equal(home.data.days[0].partial, true);
    }
  }
  assert.equal(home.data.days[0].done, true);
  assert.equal(home.data.minutes, 20);
  assert.deepEqual(home.data.rings.map(x => x.value), [1, 1, 1]);
  const r = page('records');
  r.onShow();
  assert.deepEqual(r.data.history.map(x => x.slot), ['evening', 'lunch']);
  r.remove(event({ day: monday, kind: 'log', slot: 'evening' }));
  assert.equal(r.data.history.length, 1);
  home.onShow();
  assert.equal(home.data.slot, 'evening');
  home.rest();
  assert.equal(home.data.minutes, 10);
  assert.deepEqual(home.data.rings.map(x => x.value), [1, 1, 0]);
  assert.equal(store.load().log[monday].lunch.feel, '刚好');
});

test('未来只预览，拒绝错误时段、日期和档位', t => {
  startMonday(t);
  const home = page('index');
  home.onShow();
  home.pickDay(event({ index: 2 }));
  home.rest();
  assert.deepEqual(store.load().log, {});
  const future = page('session');
  future.onLoad({ date: monday + 2, slot: 'evening', mode: 1, manual: '1' });
  future.start();
  assert.equal(future.data.stage, 'detail');
  assert.equal(plan.course(monday, monday, 'indoor', 1), null);
  assert.equal(plan.course(monday, monday + 28, 'lunch', 1), null);
  assert.equal(plan.course(monday, monday, 'lunch', 5), null);
});

test('后台计入进度，自动跨段，到点只进入待确认，不虚报完成', t => {
  startMonday(t);
  const s = page('session');
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  s.onLoad({ date: monday, slot: 'lunch', mode: 1 });
  s.start();
  try {
    assert.equal(s.data.step.image, '../../moves/stroll.png');
    s.onHide();
    assert.equal(s.timer, undefined);
    assert.equal(s.data.paused, false);
    now += 125000;
    s.onShow();
    assert.equal(s.data.step.title, '稳步走');
    assert.equal(s.data.step.image, '../../moves/walk.png');
    assert.equal(s.data.clock, '07:55');
    s.onHide();
    now += 600000;
    s.onShow();
    assert.equal(s.data.stage, 'feedback');
    assert.equal(s.data.minutes, '12');
    assert.equal(s.timer, undefined);
    assert.deepEqual(store.load().log, {});
    s.record(event({ index: 1 }));
    assert.equal(store.load().active, null);
  } finally { s.onUnload(); }
});

test('被回收后按原时间恢复，手动暂停不计时，跨午夜保存到开始日期', t => {
  startMonday(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  let s = page('session');
  try {
    s.onLoad({ date: monday, slot: 'evening', mode: 1 });
    s.start();
    s.onUnload();
    now += 50000;
    const home = page('index');
    home.onShow();
    assert.ok(home.data.pending);
    s = page('session');
    s.onLoad({ recover: '1' });
    s.onShow();
    assert.equal(s.data.clock, '01:10');
    s.toggle();
    s.onHide();
    s.onUnload();
    now += 300000;
    s = page('session');
    s.onLoad({ recover: '1' });
    s.onShow();
    assert.equal(s.timer, undefined);
    assert.equal(s.data.clock, '01:10');
    s.toggle();
    now += 20000;
    s.early();
    assert.equal(s.data.minutes, '1');
    s.onUnload();
    plan.today.mock.mockImplementation(() => monday + 1);
    s = page('session');
    s.onLoad({ recover: '1' });
    assert.equal(s.data.stage, 'feedback');
    s.record(event({ index: 1 }));
    assert.equal(store.load().log[monday].evening.minutes, 1);
    assert.equal(store.load().log[monday + 1], undefined);
  } finally { s.onUnload(); }
});

test('旧版单日记录迁移不复制时长，午间已练仍可选晚课', t => {
  startMonday(t);
  const state = store.load();
  state.start -= 2;
  state.log[monday] = { type: 'walk', title: '午间轻松走', minutes: 8 };
  state.log[monday - 1] = { type: 'rest', title: '休息', minutes: 0 };
  state.weights[monday] = 70;
  store.save(state);
  const home = page('index');
  home.onShow();
  assert.equal(home.data.slot, 'evening');
  assert.equal(home.data.minutes, 8);
  home.rest();
  const saved = store.load();
  assert.equal(saved.log[monday].lunch.minutes, 8);
  assert.equal(saved.log[monday - 1].indoor.type, 'rest');
  assert.equal(saved.weights[monday], 70);
});
test('本地日历跨年及闰日按自然日计算', () => {
  assert.equal(plan.today(new Date(2024, 2, 1)) - plan.today(new Date(2024, 1, 28)), 2);
  assert.equal(plan.label(plan.today(new Date(2025, 11, 31, 23, 59)) + 1), '1/1');
});
test('提前结束按实际整分钟，身体不适会持久暂停，恢复后采用轻量档', () => {
  setup();
  const s = page('session');
  s.onLoad({ date: plan.today(), slot: plan.slots(plan.today())[0].key, mode: 1 });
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
  assert.equal(home.data.rings[0].value, 0);
  r.onShow();
  assert.equal(r.data.history[0].type, 'rest');
  r.remove(event({ day: now, kind: 'log', slot: r.data.history[0].slot }));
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

test('各动作在计时段内有不同姿势，关节坐标有效，力量动画使用课程次数', () => {
  const { paint } = require('../miniprogram/pkg-coach/motion');
  const moves = new Map();
  for (let date = monday; date < monday + 28; date++) {
    for (const { key } of plan.slots(date)) {
      for (const mode of [0, 1, 2]) {
        const { steps } = plan.course(monday, date, key, mode);
        let elapsed = 0;
        for (const step of steps) {
          assert.equal(plan.atTime(steps, elapsed + 300).offsetMs, elapsed);
          elapsed += step.seconds * 1000;
          if (step.title.includes(' × ')) assert.ok(step.title.endsWith(' × ' + step.reps));
          moves.set(step.move, step);
        }
      }
    }
  }
  function pose(step, seconds) {
    const calls = [];
    const ctx = {};
    for (const name of ['save', 'translate', 'rotate', 'scale', 'restore', 'beginPath', 'moveTo',
      'lineTo', 'stroke', 'arc', 'quadraticCurveTo', 'fill', 'fillRect']) {
      ctx[name] = (...args) => {
        assert.ok(args.every(Number.isFinite), step.title);
        calls.push([name, ...args]);
      };
    }
    paint(ctx, step.move, seconds, step.reps, step.seconds);
    return calls;
  }
  for (const step of moves.values()) {
    assert.notDeepEqual(pose(step, 0), pose(step, 0.42), step.move);
    pose(step, step.seconds / 2);
  }
});

test('只在前台按秒播放音效，静音与图解设置会保留，退出释放播放器', t => {
  startMonday(t);
  const played = [];
  const released = [];
  wx.createInnerAudioContext = () => ({
    play() {
      const name = path.basename(this.src, '.mp3');
      assert.ok(fs.existsSync(path.join(__dirname, '../miniprogram', this.src)));
      assert.equal(this.obeyMuteSwitch, true);
      played.push(name);
    },
    stop() {},
    destroy() { released.push(this.src); }
  });
  const s = page('session');
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  s.onLoad({ date: monday, slot: 'evening', mode: 1 });
  s.start();
  try {
    for (const ms of [117000, 117250, 118000, 119000, 120000, 160000]) {
      now = s.origin + ms;
      s.tick();
    }
    assert.deepEqual(played, ['start', 'count', 'count', 'count', 'start', 'rest']);
    s.onHide();
    now += 143000;
    s.onShow();
    assert.equal(played.length, 6);
    s.toggleMotion();
    s.toggleSound();
    now += 15000;
    s.tick();
    assert.equal(played.length, 6);
    const restored = page('session');
    restored.onLoad({ recover: '1' });
    assert.equal(restored.data.sound, false);
    assert.equal(restored.data.motion, false);
    restored.onUnload();
    s.toggleSound();
    now = s.origin + 780000;
    s.tick();
    s.tick();
    assert.deepEqual(played.slice(6), ['start', 'finish']);
  } finally { s.onUnload(); }
  assert.equal(released.length, 4);
});
