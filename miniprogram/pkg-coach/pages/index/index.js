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

  showDay(index, selected) {
    const state = this.state;
    const week = Math.floor(index / 7);
    const current = plan.today() - state.start;
    const advice = plan.advice(state, index);
    const mode = selected === undefined ? advice.mode : selected;
    const course = plan.course(index, mode);
    const levels = plan.MODES.map((name, i) => name + ' · ' + plan.course(index, i).minutes);
    this.setData({
      ...plan.summary(state, week),
      ready: true, index, week, course, mode, levels, current,
      item: state.log[state.start + index] || null,
      stopped: state.stopped, tip: advice.tip
    }, () => charts.rings(this));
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
    this.showDay(this.data.index, Number(e.currentTarget.dataset.index));
  },

  openSession(e) {
    const { index, mode } = this.data;
    const date = this.state.start + index;
    const manual = e.currentTarget.dataset.manual === 'yes';
    wx.navigateTo({ url: '../session/index?date=' + date + '&mode=' + mode + '&manual=' + (manual ? 1 : 0) });
  },

  openRecords() {
    wx.navigateTo({ url: '../records/index' });
  },

  rest() {
    const date = this.state.start + this.data.index;
    if (date > plan.today() || this.state.log[date]) return;
    const next = { ...this.state, log: { ...this.state.log, [date]: { type: 'rest', title: '休息', minutes: 0 } } };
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
          this.showDay(reset ? 0 : this.data.index, 0);
        }
      }
    });
  }
});
