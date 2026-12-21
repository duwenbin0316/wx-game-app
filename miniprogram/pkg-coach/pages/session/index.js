const plan = require('../../plan');
const store = require('../../store');
const { createPlayer } = require('../../player');
const { createCues } = require('../../cues');

Page({
  data: {
    stage: 'loading', feelings: plan.FEELINGS, paused: false, minutes: '', example: null,
    sound: true, motion: true
  },

  onLoad(options) {
    const state = store.load();
    if (!state) return this.setData({ stage: 'error' });
    this.player = createPlayer(this);
    this.cues = createCues();
    const active = state.active;
    const recover = !!active && (options.recover === '1' ||
      (active.date === Number(options.date) && active.slot === options.slot));
    const source = recover ? active : options;
    const date = Number(source.date);
    const slot = source.slot;
    const mode = Number(source.mode);
    const course = plan.course(state.start, date, slot, mode);
    if (!course || state.stopped || (active && !recover) || (state.log[date] && state.log[date][slot])) {
      wx.navigateBack();
      return;
    }
    const manual = !recover && options.manual === '1' && date <= plan.today();
    this.setData({
      sound: state.sound !== false, motion: state.motion !== false,
      date, slot, course, mode, level: plan.MODES[mode], preview: date !== plan.today(),
      stage: manual ? 'feedback' : 'detail',
      minutes: manual ? String(course.minutes) : ''
    });
    if (recover) {
      this.origin = active.origin;
      this.elapsed = active.elapsed;
      if (active.stage === 'feedback') {
        this.setData({ stage: 'feedback', minutes: active.minutes });
      } else {
        this.setData({ stage: 'running', paused: active.paused });
        if (active.paused) this.display(this.elapsed, true);
      }
    }
  },

  // Save only on transitions. A suspended or evicted page needs no background task.
  checkpoint() {
    const state = store.load();
    if (!state) return;
    const { date, slot, mode, stage, paused, minutes } = this.data;
    state.active = { date, slot, mode, stage, paused, minutes, origin: this.origin, elapsed: this.elapsed };
    store.save(state);
  },

  toggleSound() {
    const sound = !this.data.sound;
    this.setData({ sound });
    if (sound) this.cues.play('start');
    else this.cues.stop();
    const state = store.load();
    if (state) store.save({ ...state, sound });
  },

  toggleMotion() {
    const motion = !this.data.motion;
    this.player.stop();
    this.setData({ motion }, () => this.showMotion());
    const state = store.load();
    if (state) store.save({ ...state, motion });
  },

  showMotion() {
    const { stage, motion, example, step, paused, offsetMs } = this.data;
    if (!motion || this.hidden) return;
    if (stage === 'detail' && example) {
      this.player.show(example, Date.now(), undefined, true);
    } else if (stage === 'running' && step) {
      this.player.show(step, this.origin + offsetMs, paused ? this.elapsed - offsetMs : undefined);
    }
  },

  showExample(e) {
    this.setData({ example: this.data.course.steps[e.currentTarget.dataset.index] }, () => this.showMotion());
  },

  closeExample() {
    this.player.stop();
    this.setData({ example: null });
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
    if (this.data.sound) this.cues.play('start');
  },

  resume() {
    this.origin = Date.now() - this.elapsed;
    this.setData({ paused: false });
    this.checkpoint();
    this.startDisplay();
  },

  startDisplay() {
    if (this.timer !== undefined) return;
    this.tick(true);
    if (this.data.stage !== 'running') return;
    wx.setKeepScreenOn({ keepScreenOn: true });
    this.timer = setInterval(() => this.tick(), 250);
  },

  tick(sync = false) {
    if (this.data.stage === 'running' && !this.data.paused) {
      this.display(Math.max(0, Date.now() - this.origin), sync);
    }
  },

  display(elapsed, sync = false) {
    const frame = plan.atTime(this.data.course.steps, elapsed);
    const audible = this.data.sound && !sync && !this.hidden;
    if (!frame) {
      this.finish(this.data.course.minutes);
      if (audible) this.cues.play('finish');
      return;
    }
    const changed = frame.pos !== this.data.pos;
    if (!sync && !changed && frame.clock === this.data.clock) return;
    if (changed && !sync && this.data.pos !== undefined) {
      if (wx.vibrateShort) wx.vibrateShort({ type: 'light' });
      const recovery = frame.step.move === 'rest' || frame.step.move === 'slow';
      if (audible) this.cues.play(recovery ? 'rest' : 'start');
    } else if (audible && frame.left <= 3) {
      this.cues.play('count');
    }
    if (changed || sync) this.setData(frame, () => this.showMotion());
    else this.setData({ left: frame.left, clock: frame.clock });
  },

  clearTimer() {
    if (this.player) this.player.stop();
    if (this.cues) this.cues.stop();
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
      wx.setKeepScreenOn({ keepScreenOn: false });
    }
  },

  toggle() {
    if (this.data.stage !== 'running') return;
    if (this.data.paused) return this.resume();
    this.elapsed = Math.max(0, Date.now() - this.origin);
    this.clearTimer();
    this.setData({ paused: true });
    this.display(this.elapsed, true);
    this.checkpoint();
  },

  early() {
    const ms = this.data.paused ? this.elapsed : Date.now() - this.origin;
    const minutes = Math.floor(Math.max(0, ms) / 60000);
    this.finish(Math.min(minutes, this.data.course.minutes));
  },

  finish(minutes) {
    this.clearTimer();
    this.setData({ stage: 'feedback', minutes: minutes ? String(minutes) : '' });
    this.checkpoint();
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },

  onInput(e) {
    this.setData({ minutes: e.detail.value });
  },

  record(e) {
    if (this.data.stage !== 'feedback') return;
    const { minutes, mode, course, date, slot } = this.data;
    const feel = plan.FEELINGS[e.currentTarget.dataset.index];
    if (!feel || !/^[1-9]\d{0,2}$/.test(minutes) || Number(minutes) > 180) {
      wx.showToast({ title: '请填 1 到 180 的整分钟数', icon: 'none' });
      return;
    }
    const state = store.load();
    if (!state || state.stopped || date > plan.today()) return;
    const log = state.log[date] || {};
    if (log[slot]) return;
    log[slot] = {
      type: course.type, title: course.title, mode, goal: course.minutes,
      minutes: Number(minutes), feel
    };
    state.log[date] = log;
    state.active = null;
    if (store.save(state)) {
      const advice = feel === '吃力' ? '下次同类训练默认减到 4 分钟。' :
        feel === '轻松' && mode === 0 ? '恢复良好时，下次可以试试常规版。' : '按实际感受调整下一次训练。';
      this.setData({ stage: 'done', advice, feel });
    }
  },

  stop() {
    this.clearTimer();
    const state = store.load();
    if (state) store.save({ ...state, active: null, stopped: true });
    this.setData({ stage: 'stopped' });
  },

  back() {
    if (this.data.stage === 'feedback') {
      const state = store.load();
      if (!state || !store.save({ ...state, active: null })) return;
    }
    wx.navigateBack();
  },

  onShow() {
    this.hidden = false;
    if (this.data.stage === 'running' && !this.data.paused) this.startDisplay();
    else this.showMotion();
  },

  onHide() {
    this.hidden = true;
    this.clearTimer();
  },

  onUnload() {
    this.hidden = true;
    this.clearTimer();
    if (this.cues) this.cues.destroy();
  }
});
