const { LEVELS, PER_TIER } = require('./levels');
const KEY = 'sokoban_progress_v2';

function load() {
  let stored, old, unlocked;
  try {
    stored = wx.getStorageSync(KEY);
    if (stored && stored.best) {
      unlocked = stored.legacy;
    } else {
      old = wx.getStorageSync('sokoban_best') || {};
      unlocked = wx.getStorageSync('sokoban_unlocked');
    }
  } catch (error) {
    // 读取失败时本次只试玩，不能用空进度覆盖本机存档。
    wx.showToast({ title: '存档读取失败，本次进度不会保存', icon: 'none' });
    return { best: {}, paths: {}, current: LEVELS[0].id, legacy: -1, readOnly: true };
  }
  const best = {};
  const paths = {};
  for (const { id, legacy, par } of LEVELS) {
    const score = old ? old[legacy] : stored.best[id];
    if (Number.isInteger(score) && score >= par) best[id] = score;
    const path = stored && stored.paths && stored.paths[id];
    if (typeof path === 'string' && /^[udlr]+$/.test(path)) paths[id] = path;
  }
  const current = old ? (LEVELS.find(l => l.legacy === unlocked && unlocked > 0) || LEVELS[0]).id : stored.current;
  return { best, paths, current, legacy: Number.isInteger(unlocked) ? unlocked : -1 };
}

function available(save, index) {
  const level = LEVELS[index];
  return !!level && (index % PER_TIER === 0 || level.legacy <= save.legacy ||
    !!save.best[level.id] || !!save.best[LEVELS[index - 1].id]);
}

function persist(save) {
  if (save.readOnly) return false;
  try {
    wx.setStorageSync(KEY, save);
    return true;
  } catch (error) {
    wx.showToast({ title: '进度未保存，请检查空间', icon: 'none' });
    return false;
  }
}

module.exports = { load, available, persist };
