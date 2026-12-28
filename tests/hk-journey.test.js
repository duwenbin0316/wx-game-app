const test = require('node:test');
const assert = require('node:assert/strict');
const plan = require('../miniprogram/pkg-hk-trip/pages/index/plan');
const journey = require('../cloudfunctions/quickstartFunctions/hk-journey');

test('UTC+8 日期、跨年、下一站和已打卡状态', () => {
  const { DAYS } = require('../miniprogram/pkg-hk-trip/data/trip-data');
  const at = (day, time, delta = 0) => plan.clock(Date.parse(DAYS[day].dateStr + 'T' + time + '+08:00') + delta);
  assert.equal(at(0, '00:00', -1).liveDayId, '');
  assert.equal(at(0, '00:00').liveDayId, 'd1');
  assert.equal(at(2, '00:00').liveDayId, 'd3');
  assert.equal(at(4, '23:59').liveDayId, 'd5');
  assert.equal(at(4, '23:59', 60000).liveDayId, '');
  const day = plan.buildDays('peakFirst', 'avenue', {})[1];
  const next = plan.nextStop(day, at(1, '18:15'));
  assert.equal(next.item.time, '18:30');
  assert.equal(next.photo, '/pkg-hk-trip/images/fireworks.jpg');
  assert.ok(next.label.includes('15 分钟'));
  day.items.forEach(item => { item.done = true; });
  const finished = plan.nextStop(day, at(1, '18:16'));
  assert.equal(finished.complete, true);
  assert.equal(finished.photo, '/pkg-hk-trip/images/fireworks.jpg');

  const fs = require('node:fs');
  const path = require('node:path');
  const initialPhotos = plan.buildDays('peakFirst', 'harbour', {})
    .map(d => plan.nextStop(d, at(0, '00:00', -1)).photo);
  assert.equal(new Set(initialPhotos).size, 5);
  for (const mode of ['peakFirst', 'busFirst']) {
    for (const d of plan.buildDays(mode, 'harbour', {})) {
      for (let i = 0; i < d.items.length; i++) {
        const snap = plan.nextStop(d, at(0, '00:00', -1));
        assert.ok(snap.photo.startsWith('/pkg-hk-trip/images/'));
        assert.ok(fs.existsSync(path.join(__dirname, '../miniprogram', snap.photo)));
        d.items[i].done = true;
      }
    }
  }

  // Day 2 跨年倒计时与 Day 4 日落倒计时
  const built = plan.buildDays('peakFirst', 'harbour', {});
  assert.equal(plan.liveMoment(built[0], at(0, '14:00')), null);
  const nyeLive = plan.liveMoment(built[1], at(1, '23:15'));
  assert.equal(nyeLive.canFireworks, true);
  assert.ok(nyeLive.title.includes('45 分钟'));
  const sunsetBefore = plan.liveMoment(built[3], at(3, '17:08'));
  assert.ok(sunsetBefore.title.includes('40 分钟'));
  const blueHour = plan.liveMoment(built[3], at(3, '18:00'));
  assert.ok(blueHour.badge.includes('蓝调'));
});

test('两套晚间路线和三个跨年候选点均投影到总览、时间轴和地图', () => {
  for (const mode of ['peakFirst', 'busFirst']) {
    for (const [spot, time] of Object.entries({ harbour: '21:00', westk: '20:00', avenue: '18:30' })) {
      const days = plan.buildDays(mode, spot, { 'd4-4b': true });
      assert.equal(days[1].items[5].time, time);
      assert.ok(days[1].highlights[2].startsWith(time));
      assert.equal(plan.routeFor(days[1], 'hkg').stops[5].time, time);
      assert.equal(days[3].doneCount, mode === 'busFirst' ? 1 : 0);
      assert.equal(days[3].title.includes('山顶夜景'), mode === 'busFirst');
      for (const day of days) {
        const route = plan.routeFor(day, 'hkg');
        assert.ok(route.markers.length > 0);
        assert.ok(route.stops.every(loc => loc.latitude < 30));
        if (route.crossCity) assert.equal(plan.routeFor(day, 'xiy').markers.length, 1);
      }
    }
  }
});

test('五天的香港路线均按游览顺序连线，首尾衔接香港机场，西安单独显示', () => {
  const days = plan.buildDays('peakFirst', 'harbour', {});
  const routes = days.map(day => plan.routeFor(day, 'hkg'));
  for (const route of routes) {
    assert.ok(route.stops.length >= 2);
    const [sw, ne] = route.bounds;
    const points = route.stops.map(({ latitude, longitude }) => ({ latitude, longitude }));
    assert.deepEqual(route.lines[0].points, points);
    route.stops.forEach((stop, index) => {
      assert.equal(route.markers[index].id, index + 1);
      assert.equal(route.markers[index].label.content, String(index + 1));
      assert.ok(stop.latitude > sw.latitude && stop.latitude < ne.latitude);
      assert.ok(stop.longitude > sw.longitude && stop.longitude < ne.longitude);
    });
  }
  const arrival = routes[0].stops[0];
  assert.match(arrival.name, /香港国际机场/);
  assert.equal(arrival.time, plan.flights.out.arrival);
  assert.deepEqual(routes[4].stops.map(stop => stop.label), ['龙堡国际', '九龙站', '香港机场']);
  assert.equal(routes[4].stops[2].longitude, arrival.longitude);
  for (const day of [days[0], days[4]]) {
    const xian = plan.routeFor(day, 'xiy');
    assert.equal(xian.stops.length, 1);
    assert.match(xian.stops[0].name, /西安/);
    assert.deepEqual(xian.lines, []);
  }
});

test('每日页默认带路线，打卡保留当前视野，换日或换方案更新站点', () => {
  let page;
  global.Page = config => { page = config; };
  try {
    require('../miniprogram/pkg-hk-trip/pages/index/index');
  } finally {
    delete global.Page;
  }
  const state = { day4Mode: 'peakFirst', nyeId: 'harbour' };
  page._session = { state };
  page._coverId = 0;
  page.setData = patch => { page.data = { ...page.data, ...patch }; };
  page._switchTab('overview');
  assert.equal(page.data.route, null);
  for (const id of ['d1', 'd2', 'd3', 'd4', 'd5']) {
    page._switchTab(id);
    assert.equal(page.data.route.key, id + '-hkg');
    if (id === 'd1' || id === 'd5') page.onMapCity();
    const before = page.data.route;
    assert.equal(before.city, id === 'd1' || id === 'd5' ? 'xiy' : 'hkg');
    state[id + '-1'] = true;
    page._renderPlan();
    assert.equal(page.data.route, before);
    if (id === 'd2') {
      state.nyeId = 'westk';
      page._renderPlan();
      assert.equal(page.data.route.stops[5].label, '艺术公园');
      assert.equal(page.data.route.stops[5].time, '20:00');
    }
    if (id === 'd4') {
      state.day4Mode = 'busFirst';
      page._renderPlan();
      assert.deepEqual(page.data.route.stops.slice(3).map(s => s.key), ['d4-4b', 'd4-5b', 'd4-6b']);
    }
  }
  page._switchTab('d1');
  assert.equal(page.data.currentDay.items[0].id, 'petBoarding');
  assert.equal(page.data.currentDay.items[1].id, 'd1-1');
  assert.equal(page.data.currentDay.items[0].done, false);
  page._persistJourney = () => {};
  const event = { currentTarget: { dataset: { id: 'petBoarding' } } };
  page.onToggleStep(event);
  assert.equal(page.data.currentDay.items[0].done, true);
  assert.equal(page.data.currentDay.doneCount, 2);
  page._switchTab('d2');
  assert.ok(!page.data.currentDay.items.some(item => item.id === 'petBoarding'));
  page._switchTab('tips');
  assert.equal(page.data.route, null);
  assert.equal(page.data.checklist.find(item => item.id === 'petBoarding').done, true);
  assert.equal(page.data.doneCount, 1);
  page.onToggleCheck(event);
  page._switchTab('d1');
  assert.equal(page.data.currentDay.items[0].done, false);
  assert.equal(page.data.doneCount, 0);
});

// 模拟条件写入，以便真实并发执行两个云函数请求。
function memoryDb() {
  const docs = new Map();
  return {
    collection() {
      return {
        async add({ data }) { docs.set(data._id, { ...data }); },
        where({ _id, rev }) {
          return {
            limit() { return this; },
            async get() { return { data: docs.has(_id) ? [{ ...docs.get(_id) }] : [] }; },
            async update({ data }) {
              if (!docs.has(_id) || docs.get(_id).rev !== rev) return { stats: { updated: 0 } };
              docs.set(_id, { ...docs.get(_id), ...data });
              return { stats: { updated: 1 } };
            },
            async remove() {
              const removed = docs.has(_id) && docs.get(_id).rev === rev && docs.delete(_id);
              return { stats: { removed: Number(removed) } };
            }
          };
        }
      };
    }
  };
}

test('同行支持全部行前清单项，旧行程可补勾和撤销寄养项', async () => {
  const { DEFAULT_CHECKLIST } = require('../miniprogram/pkg-hk-trip/data/trip-data');
  const db = memoryDb();
  const patch = Object.fromEntries(DEFAULT_CHECKLIST.map(item => [item.id, item.done]));
  assert.equal((await journey(db, 'owner', { action: 'create', patch })).success, true);
  const { room } = (await journey(db, 'owner', { action: 'create', patch: { pass: true } })).data;
  for (const petBoarding of [true, false]) {
    const result = await journey(db, 'owner', { action: 'edit', room, patch: { petBoarding } });
    assert.deepEqual(result.data.state, { pass: true, petBoarding });
  }
});

test('一次性邀请、拒绝第三人、并发合并、撤销、解散', async () => {
  const db = memoryDb();
  const created = await journey(db, 'owner', { action: 'create', patch: { pass: true, parkingNote: 'test' } });
  const { room, token } = created.data;
  const request = (user, action, patch) => journey(db, user, { action, room, token, patch });
  assert.equal((await request('peer', 'read')).success, false);
  const joins = await Promise.all(['first', 'second'].map(user => request(user, 'join')));
  assert.equal(joins.filter(r => r.success).length, 1);
  const peer = joins[0].success ? 'first' : 'second';
  assert.equal((await request('other', 'join')).success, false);
  assert.equal((await request('other', 'edit', { pass: false })).success, false);
  assert.equal((await request(peer, 'edit', { invalid: true })).success, false);
  const updates = await Promise.all([
    request('owner', 'edit', { parkingNote: '', pass: false }),
    request(peer, 'edit', { 'd4-4b': true, day4Mode: 'busFirst' })
  ]);
  assert.ok(updates.every(u => u.success));
  const { state } = (await request(peer, 'read')).data;
  assert.equal(state.parkingNote, '');
  assert.equal(state.pass, false);
  assert.equal(state['d4-4b'], true);
  assert.equal((await request(peer, 'leave')).success, true);
  assert.equal((await request('owner', 'read')).ended, true);
});

test('首日按出发时间切换寄养、机场和航班提醒，不给寄养虚构时间或地图点', () => {
  const day = plan.buildDays('peakFirst', 'harbour', {})[0];
  const at = minutes => plan.nextStop(day, { liveDayId: 'd1', minutes });
  const departure = 12 * 60 + 15;
  assert.equal(at(departure - 1).item.id, 'petBoarding');
  assert.equal(at(departure - 1).label, '行前待办');
  assert.equal(at(departure).item.id, 'd1-1');
  assert.equal(at(departure + 1).item.id, 'd1-2');
  assert.equal(plan.flights.out.time, '15:55');
  day.items[0].done = true;
  assert.equal(at(departure - 1).label, '距计划时间 1 分钟');
  day.items.forEach(item => { item.done = item.id !== 'petBoarding'; });
  assert.equal(at(1380).item.id, 'petBoarding');
  day.items[0].done = true;
  assert.equal(at(1380).complete, true);
});

function companionPage(t, callFunction) {
  const previous = global.wx;
  t.after(() => {
    if (previous) global.wx = previous;
    else delete global.wx;
  });
  let stored;
  const messages = [];
  global.wx = {
    cloud: { callFunction },
    getStorageSync: key => key === 'hk_trip_journey_v2' ? structuredClone(stored) : null,
    setStorageSync: (key, value) => { stored = structuredClone(value); },
    showLoading() {}, hideLoading() {},
    showModal({ content }) { messages.push(content); }
  };
  const page = {
    ...require('../miniprogram/pkg-hk-trip/pages/index/companion'),
    messages, data: {},
    setData(patch) { Object.assign(this.data, patch); },
    _renderPlan() {}
  };
  page._restoreJourney({});
  t.after(() => clearTimeout(page._editTimer));
  return page;
}

test('旧云端拒绝寄养时仍可创建、配对、互相打卡，升级后补传撤销操作', async t => {
  const db = memoryDb();
  let legacy = true;
  const calls = [];
  const page = companionPage(t, async ({ data }) => {
    calls.push(data.action);
    if (legacy && data.patch && 'petBoarding' in data.patch) {
      return { result: { success: false, errMsg: '行程数据无效' } };
    }
    return { result: await journey(db, 'owner', data) };
  });
  page._editJourney('petBoarding', true);
  await page._pairAction('create', '', { patch: page._session.state });
  const { room, token } = page._session;
  assert.ok(page.data.canInvite);
  assert.deepEqual(page._session.pending, { petBoarding: true });
  const peer = (action, patch) => journey(db, 'peer', { action, room, token, patch });
  assert.ok((await peer('join')).success);
  page._restoreJourney({});
  page._editJourney('pass', true);
  await page._syncJourney(true);
  assert.equal((await peer('read')).data.state.pass, true);
  assert.equal(page._session.paired, true);
  assert.equal(page._session.state.petBoarding, true);
  assert.deepEqual(page._session.pending, { petBoarding: true });
  assert.match(page.data.syncStatus, /寄养待同步/);
  await peer('edit', { 'd1-2': true });
  calls.length = 0;
  await page._syncJourney();
  assert.deepEqual(calls, ['read']);
  assert.equal(page._session.state['d1-2'], true);
  page._editJourney('petBoarding', false);
  await page._syncJourney();
  assert.deepEqual(page._session.pending, { petBoarding: false });
  legacy = false;
  await page.onPairStatus();
  assert.equal((await peer('read')).data.state.petBoarding, false);
  assert.deepEqual(page._session.pending, {});
  assert.equal(page.data.syncStatus, '双人同行 · 已连接');
  assert.equal(page._session.room, room);
  await peer('leave');
  await page._syncJourney();
  assert.equal(page.data.hasRoom, false);
  assert.equal(page._session.state.pass, true);
});

test('断网保留房间和本机修改，手动重试不解散同行，传输中再次编辑不被回包覆盖', async t => {
  const db = memoryDb();
  let offline = false;
  const page = companionPage(t, async ({ data }) => {
    if (offline) throw { errCode: -1 };
    return { result: await journey(db, 'owner', data) };
  });
  await page._pairAction('create', '', { patch: page._session.state });
  const { room, token } = page._session;
  await journey(db, 'peer', { action: 'join', room, token });
  offline = true;
  page._editJourney('petBoarding', true);
  await page._syncJourney();
  assert.match(page.data.syncStatus, /连接中断/);
  await page.onPairStatus();
  assert.match(page.messages.at(-1), /自动重试/);
  assert.equal(page._session.room, room);
  page._restoreJourney({});
  assert.deepEqual(page._session.pending, { petBoarding: true });
  offline = false;
  const syncing = page._syncJourney();
  page._editJourney('petBoarding', false);
  await syncing;
  assert.deepEqual(page._session.pending, { petBoarding: false });
  assert.equal(page._session.state.petBoarding, false);
  await page._syncJourney();
  assert.equal(page.data.syncStatus, '双人同行 · 已连接');
  const result = await journey(db, 'peer', { action: 'read', room });
  assert.equal(result.data.state.petBoarding, false);
});

test('云函数 145 异常不展示堆栈或重复建房，已有同行恢复后继续补传', async t => {
  const db = memoryDb();
  const calls = [];
  let down = true;
  const page = companionPage(t, async ({ data }) => {
    calls.push(data.action);
    if (down) {
      throw new Error('cloud.callFunction:fail Error: errCode: -504002 | errMsg: 145 code exit unexpected (callId: test)');
    }
    return { result: await journey(db, 'owner', data) };
  });
  const create = () => page._pairAction('create', '', { patch: page._session.state });
  await create();
  assert.deepEqual(calls, ['create']);
  assert.match(page.messages.at(-1), /服务暂时不可用/);
  assert.equal(page.data.hasRoom, false);
  down = false;
  await page._pairAction('join', 'abc', { token: 'expired' });
  assert.equal(page.messages.at(-1), '无效的同行邀请');
  await create();
  const { room, token } = page._session;
  await journey(db, 'peer', { action: 'join', room, token });
  down = true;
  page._editJourney('pass', true);
  await page._syncJourney();
  await page.onPairStatus();
  assert.match(page.messages.at(-1), /自动重试/);
  await page._pairAction('leave', room, {});
  assert.match(page.messages.at(-1), /无法确认/);
  assert.doesNotMatch(page.messages.join(' '), /callId|504002|cloud\.callFunction|code exit/);
  page._restoreJourney({});
  assert.equal(page._session.room, room);
  assert.deepEqual(page._session.pending, { pass: true });
  down = false;
  await page._syncJourney();
  assert.equal(page.data.syncStatus, '双人同行 · 已连接');
  assert.equal((await journey(db, 'peer', { action: 'read', room })).data.state.pass, true);
});

test('网络恢复时只唤醒前台行程，离开页面移除监听', t => {
  const file = require.resolve('../miniprogram/pkg-hk-trip/pages/index/index');
  let page, listener;
  global.Page = config => { page = config; };
  global.wx = {
    onNetworkStatusChange(callback) { listener = callback; },
    offNetworkStatusChange(callback) { assert.equal(callback, listener); listener = null; }
  };
  t.after(() => {
    if (page) page.onUnload();
    delete global.wx;
    delete global.Page;
    delete require.cache[file];
  });
  delete require.cache[file];
  require(file);
  let syncs = 0;
  page.setData = patch => Object.assign(page.data, patch);
  page._initCustomNav = () => {};
  page._restoreJourney = () => { page._session = { state: { day4Mode: 'peakFirst' }, pending: {} }; };
  page._syncJourney = () => { syncs++; };
  page.onLoad({});
  page.onShow();
  listener({ isConnected: false });
  assert.equal(syncs, 1);
  listener({ isConnected: true });
  assert.equal(syncs, 2);
  page.onHide();
  listener({ isConnected: true });
  assert.equal(syncs, 2);
  page.onUnload();
  assert.equal(listener, null);
  page = null;
});
