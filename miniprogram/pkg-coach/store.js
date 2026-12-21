const { today, slots } = require('./plan');
const KEY = 'coach_v1';

function error() {
  wx.showModal({ title: '本机记录不可用', content: '请检查存储空间后重试。', showCancel: false });
}

function load() {
  try {
    const state = wx.getStorageSync(KEY);
    if (!state) {
      const initial = { start: today(), log: {}, weights: {}, stopped: false };
      return save(initial) ? initial : null;
    }
    if (Number.isInteger(state.start) && state.log && state.weights) {
      // Old installs saved a single entry per date. Never duplicate its minutes.
      for (const date of Object.keys(state.log)) {
        const item = state.log[date];
        if (!item.type) continue;
        const day = slots(Number(date));
        const key = day.length === 1 ? 'indoor' : item.type === 'walk' ? 'lunch' : 'evening';
        state.log[date] = { [key]: { ...item, legacy: true } };
      }
      return state;
    }
  } catch (e) {
    console.warn('Coach storage read failed');
  }
  error();
  return null;
}

function save(state) {
  try {
    wx.setStorageSync(KEY, state);
    return true;
  } catch (e) {
    error();
    return false;
  }
}

module.exports = { load, save };
