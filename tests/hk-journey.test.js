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
  assert.deepEqual(page.data.dayChecks.map(item => item.id), ['petBoarding']);
  assert.equal(page.data.dayChecks[0].done, false);
  page._persistJourney = () => {};
  const event = { currentTarget: { dataset: { id: 'petBoarding' } } };
  page.onToggleCheck(event);
  assert.equal(page.data.dayChecks[0].done, true);
  page._switchTab('d2');
  assert.deepEqual(page.data.dayChecks, []);
  page._switchTab('tips');
  assert.equal(page.data.route, null);
  assert.equal(page.data.checklist.find(item => item.id === 'petBoarding').done, true);
  assert.equal(page.data.doneCount, 1);
  page.onToggleCheck(event);
  page._switchTab('d1');
  assert.equal(page.data.dayChecks[0].done, false);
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
