const plan = require('../../plan');
const store = require('../../store');

Page({
  data: {
    stage: 'loading', feelings: plan.FEELINGS, paused: false, minutes: ''
  },

  onLoad(options) {
    const date = Number(options.date);
    const mode = Number(options.mode);
    const state = store.load();
    if (!state) return this.setData({ stage: 'error' });
    const index = date - state.start;
    if (!Number.isInteger(index) || index < 0 || index > 27 || !plan.MODES[mode] ||
        plan.activity(index) === 'rest' || state.stopped || state.log[date]) {
      wx.navigateBack();
      return;
    }
    const course = plan.course(index, mode);
    course.steps.forEach((step, i) => { step.id = i; });
    const manual = options.manual === '1' && date <= plan.today();
    this.setData({
      date, course, mode, level: plan.MODES[mode], preview: date !== plan.today(),
      stage: manual ? 'feedback' : 'detail',
      minutes: manual ? String(course.minutes) : ''
    });
  },

  start() {
    if (this.data.stage !== 'detail' || this.data.preview) return;
    if (this.data.date !== plan.today()) {
      wx.showToast({ title: '日期已更新，请返回今日计划', icon: 'none' });
      return;
    }
    if (this.data.mode !== 2) return this.begin();
    wx.showModal({
      title: '今天适合进阶吗？',
      content: '常规版完成轻松、次日恢复良好且没有不适时再进阶。有身体不适时请暂停训练。',
      confirmText: '开始训练',
      cancelText: '暂不加量',
      success: res => {
        if (res.confirm && this.data.stage === 'detail') this.begin();
      }
    });
  },

  begin() {
    this.elapsed = 0;
    this.setData({ stage: 'running' });
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
    this.resume();
  },

  resume() {
    this.origin = Date.now() - this.elapsed;
    this.setData({ paused: false });
    wx.setKeepScreenOn({ keepScreenOn: true });
    this.timer = setInterval(() => this.tick(), 250);
    this.tick();
  },

  tick() {
    const elapsed = Math.max(0, Date.now() - this.origin);
    const frame = plan.atTime(this.data.course.steps, elapsed);
    if (!frame) {
      this.finish(this.data.course.minutes);
      return;
    }
    if (frame.pos !== this.data.pos || frame.clock !== this.data.clock) {
      if (this.data.pos !== undefined && frame.pos !== this.data.pos && wx.vibrateShort) {
        wx.vibrateShort({ type: 'light' });
      }
      this.setData(frame);
    }
  },

  clearTimer() {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
      wx.setKeepScreenOn({ keepScreenOn: false });
    }
  },

  pause() {
    if (this.data.stage !== 'running' || this.data.paused) return;
    this.elapsed = Math.max(0, Date.now() - this.origin);
    this.clearTimer();
    this.setData({ paused: true });
  },

  toggle() {
    if (this.data.stage !== 'running') return;
    if (this.data.paused) this.resume();
    else this.pause();
  },

  early() {
    this.pause();
    const minutes = Math.floor(this.elapsed / 60000);
    this.finish(Math.min(minutes, this.data.course.minutes));
  },

  finish(minutes) {
    this.clearTimer();
    this.setData({ stage: 'feedback', minutes: minutes ? String(minutes) : '' });
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },

  onInput(e) {
    this.setData({ minutes: e.detail.value });
  },

  record(e) {
    if (this.data.stage !== 'feedback') return;
    const { minutes, mode, course, date } = this.data;
    const feel = plan.FEELINGS[e.currentTarget.dataset.index];
    if (!feel || !/^[1-9]\d{0,2}$/.test(minutes) || Number(minutes) > 180) {
      wx.showToast({ title: '请填 1 到 180 的整分钟数', icon: 'none' });
      return;
    }
    const state = store.load();
    if (!state || state.stopped || state.log[date] || date > plan.today()) return;
    state.log[date] = {
      type: course.type, title: course.title, mode, goal: course.minutes,
      minutes: Number(minutes), feel
    };
    if (store.save(state)) {
      const advice = feel === '吃力' ? '下次同类训练默认减到 4 分钟。' :
        feel === '轻松' && mode === 0 ? '恢复良好时，下次可以试试常规版。' : '注意休息，明天看看身体的感受。';
      this.setData({ stage: 'done', advice, feel });
    }
  },

  stop() {
    this.pause();
    const state = store.load();
    if (state) store.save({ ...state, stopped: true });
    this.setData({ stage: 'stopped' });
  },

  back() {
    wx.navigateBack();
  },

  onHide() {
    this.pause();
  },

  onUnload() {
    this.clearTimer();
  }
});
