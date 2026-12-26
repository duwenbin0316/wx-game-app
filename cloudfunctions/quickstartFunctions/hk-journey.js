const crypto = require('crypto');
const COLLECTION = 'hkJourneyPairs';
const randomId = () => crypto.randomBytes(16).toString('hex');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = errMsg => ({ success: false, errMsg });
const checks = ['petBoarding', 'pass', 'octopus', 'cash', 'disney', 'nye', 'gear'];
const stepId = /^d(1-[1-4]|2-[1-6]|3-[1-5]|4-([1-3]|[4-6]b?)|5-[1-4])$/;

function valid(key, value) {
  if (key === 'nyeId') return ['harbour', 'westk', 'avenue'].includes(value);
  if (key === 'day4Mode') return ['peakFirst', 'busFirst'].includes(value);
  if (key === 'parkingNote') return typeof value === 'string' && value.length <= 64;
  return typeof value === 'boolean' && (checks.includes(key) || stepId.test(key));
}

function snapshot(room) {
  return { success: true, data: {
    room: room._id, rev: room.rev, paired: !!room.peer, state: room.state
  } };
}

async function insert(db, room) {
  const add = () => db.collection(COLLECTION).add({ data: room });
  try {
    await add();
  } catch (error) {
    // 首次使用时创建独立集合。并行初始化时另一个请求可能已创建。
    try { await db.createCollection(COLLECTION); } catch (ignored) {}
    await add();
  }
}

module.exports = async function journey(db, openid, event) {
  if (!openid) return fail('请先登录微信');
  const user = hash(openid);
  const { action, room, token, patch = {} } = event;
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)
      || !Object.keys(patch).every(key => valid(key, patch[key]))) return fail('行程数据无效');
  try {
    if (action === 'create') {
      const secret = randomId();
      const record = {
        _id: randomId(), owner: user, peer: '', rev: 1, state: patch,
        invite: hash(secret), expires: Date.now() + 30 * 60000
      };
      await insert(db, record);
      const result = snapshot(record);
      result.data.token = secret;
      result.data.expires = record.expires;
      return result;
    }
    if (typeof room !== 'string' || !/^[a-f0-9]{32}$/.test(room)) return fail('无效的同行邀请');
    const rooms = db.collection(COLLECTION);
    // 所有写入按版本做条件更新。不同字段并发修改时，读最新状态后重新应用增量。
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await rooms.where({ _id: room }).limit(1).get();
      const doc = response.data[0];
      if (!doc) return { ...fail('同行已结束'), ended: true };
      const member = user === doc.owner || user === doc.peer;
      const current = rooms.where({ _id: room, rev: doc.rev });
      let change;
      if (action === 'join' && !member) {
        if (doc.peer || doc.expires <= Date.now() || typeof token !== 'string'
            || token.length !== 32 || hash(token) !== doc.invite) return fail('邀请已失效或同行已满');
        change = { peer: user, invite: '', expires: 0 };
      } else {
        if (!member) return { ...fail('无权访问此行程'), ended: true };
        if (action === 'leave') {
          const removed = await current.remove();
          if (removed.stats.removed) return { success: true, data: { ended: true } };
          continue;
        }
        if (action === 'join' || action === 'read') return snapshot(doc);
        if (action !== 'edit') return fail('未知行程操作');
        change = { state: { ...doc.state, ...patch } };
      }
      change.rev = doc.rev + 1;
      const result = await current.update({ data: change });
      if (result.stats.updated === 1) return snapshot({ ...doc, ...change });
    }
    return fail('行程正在更新，请稍后再试');
  } catch (error) {
    console.error('hkJourney', action, error.errCode || error.code);
    return fail('云端暂不可用，请稍后重试');
  }
};
