const { today, label, MODES, SLOT_NAMES } = require('../../plan');
const store = require('../../store');
const charts = require('../../charts');

function average(points) {
  if (!points.length) return '—';
  const sum = points.reduce((total, item) => total + item.kg, 0);
  return (sum / points.length).toFixed(1);
}

Page({
  data: { input: '', points: [], history: [] },

  onShow() {
    const state = store.load();
    if (state) this.refresh(state);
  },

  onReady() {
    if (this.data.points.length) charts.trend(this);
  },

  refresh(state) {
    const now = today();
    const all = Object.keys(state.weights).map(Number).sort((a, b) => a - b)
      .map(day => ({ day, date: label(day), kg: state.weights[day] }));
    const points = all.filter(x => x.day > now - 28 && x.day <= now);
    const history = [];
    Object.keys(state.log).map(Number).sort((a, b) => b - a).forEach(day => {
      for (const slot of ['evening', 'lunch', 'indoor']) {
        const item = state.log[day][slot];
        if (!item) continue;
        history.push({
          ...item, day, date: label(day), slot, id: day + '-' + slot,
          when: item.legacy ? '旧版' : SLOT_NAMES[slot], level: MODES[item.mode] || ''
        });
      }
    });
    this.setData({
      points, history, input: '', current: state.weights[now] || '',
      latest: points.length ? points[points.length - 1].date : '',
      week: average(points.filter(x => x.day > now - 7)),
      previous: average(points.filter(x => x.day > now - 14 && x.day <= now - 7)),
      entries: all.reverse()
    }, () => {
      if (points.length) charts.trend(this);
    });
  },

  onInput(e) {
    this.setData({ input: e.detail.value });
  },

  weigh() {
    const value = this.data.input.trim();
    if (!/^\d{1,3}(\.\d)?$/.test(value) || Number(value) < 25 || Number(value) > 300) {
      wx.showToast({ title: '请输入 25–300 kg，最多一位小数', icon: 'none' });
      return;
    }
    const state = store.load();
    if (!state) return;
    state.weights[today()] = Number(value);
    if (store.save(state)) {
      this.refresh(state);
      wx.showToast({ title: '体重已保存' });
    }
  },

  remove(e) {
    const { kind, day, slot } = e.currentTarget.dataset;
    if (kind !== 'log' && kind !== 'weights') return;
    wx.showModal({
      title: '删除这条记录？',
      content: '删除后无法恢复。对应日期的打卡或体重趋势会更新。',
      success: res => {
        if (!res.confirm) return;
        const state = store.load();
        if (!state) return;
        if (kind === 'log') {
          if (!state.log[day] || !SLOT_NAMES[slot]) return;
          delete state.log[day][slot];
          if (!Object.keys(state.log[day]).length) delete state.log[day];
        } else {
          delete state.weights[day];
        }
        if (store.save(state)) this.refresh(state);
      }
    });
  }
});
