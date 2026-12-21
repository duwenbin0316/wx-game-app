const plan = require('../../plan');
const store = require('../../store');
const charts = require('../../charts');

Page({
  data: { weeks: [1, 2, 3, 4], ready: false },

  onShow() {
    this.state = store.load();
    if (!this.state) return this.setData({ ready: false });
    const day = plan.today() - this.state.start;
    this.showDay(Math.min(27, Math.max(day, 0)));
  },

  onReady() {
    if (this.data.ready) charts.rings(this);
  },

  showDay(index, key, selected) {
    const state = this.state;
    const week = Math.floor(index / 7);
    const date = state.start + index;
    const current = plan.today() - state.start;
    const log = state.log[date] || {};
    const slot = key || plan.pickSlot(date, log, index === current ? new Date().getHours() : 0);
    const sessions = plan.slots(date).map(entry => {
      const item = log[entry.key];
      return {
        key: entry.key, label: plan.SLOT_NAMES[entry.key],
        name: plan.NAMES[item ? item.type : entry.type], done: !!item, type: entry.type
      };
    });
    const advice = plan.advice(state, date, sessions.find(x => x.key === slot).type);
    const mode = selected === undefined ? advice.mode : selected;
    const course = plan.course(state.start, date, slot, mode);
    const levels = plan.MODES.map((name, i) => name + ' · ' + plan.course(state.start, date, slot, i).minutes);
    const active = state.active;
    const pending = active && plan.course(state.start, active.date, active.slot, active.mode);
    this.setData({
      ...plan.summary(state, week),
      ready: true, index, week, course, mode, levels, current, slot, sessions,
      item: log[slot] || null, stopped: state.stopped, tip: advice.tip,
      pending: pending ? plan.label(active.date) + ' · ' + pending.title : ''
    }, () => charts.rings(this));
  },

  pickSession(e) {
    this.showDay(this.data.index, e.currentTarget.dataset.slot);
  },

  recover() {
    wx.navigateTo({ url: '../session/index?recover=1' });
  },

  discard() {
    wx.showModal({
      title: '放弃这次训练？', content: '该时段不会自动打卡，其他记录不受影响。',
      success: res => {
        if (res.confirm && store.save({ ...this.state, active: null })) this.onShow();
      }
    });
  },

  pickDay(e) {
    this.showDay(Number(e.currentTarget.dataset.index));
  },

  pickWeek(e) {
    const start = Number(e.currentTarget.dataset.index) * 7;
    const current = this.data.current;
    this.showDay(current >= start && current < start + 7 ? current : start);
  },

  changeMode(e) {
    this.showDay(this.data.index, this.data.slot, Number(e.currentTarget.dataset.index));
  },

  openSession(e) {
    const { index, mode } = this.data;
    const date = this.state.start + index;
    const manual = e.currentTarget.dataset.manual === 'yes';
    wx.navigateTo({ url: '../session/index?date=' + date + '&slot=' + this.data.slot + '&mode=' + mode + '&manual=' + (manual ? 1 : 0) });
  },

  openRecords() {
    wx.navigateTo({ url: '../records/index' });
  },

  rest() {
    const date = this.state.start + this.data.index;
    const slot = this.data.slot;
    const log = this.state.log[date] || {};
    if (date > plan.today() || log[slot] || this.state.active) return;
    const rest = { type: 'rest', title: '休息', minutes: 0 };
    const next = { ...this.state, log: { ...this.state.log, [date]: { ...log, [slot]: rest } } };
    if (store.save(next)) {
      this.state = next;
      this.showDay(this.data.index);
    }
  },

  confirmChange(e) {
    const reset = e.currentTarget.dataset.action === 'cycle';
    wx.showModal({
      title: reset ? '开始下一轮 28 天？' : '恢复轻量训练？',
      content: reset ? '从今天重新排课，保留历史记录。' : '请确认身体已恢复，适合轻量活动。如仍有不适，请先就医。',
      success: res => {
        if (!res.confirm) return;
        const next = { ...this.state };
        if (reset) next.start = plan.today();
        else {
          next.stopped = false;
          next.recovery = plan.today();
        }
        if (store.save(next)) {
          this.state = next;
          this.showDay(reset ? 0 : this.data.index, null, reset ? 1 : 0);
        }
      }
    });
  }
});
