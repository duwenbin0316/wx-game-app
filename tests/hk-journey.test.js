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
