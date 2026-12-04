const Board = require('./board');
const Art = require('./art');
const { createWoodPlayer } = require('../../utils/wood-sfx');

const SAVE_KEY = 'pimple_pop_v1';
const RELEASE_MS = 460;
const READY_TIP = '单指按住痘痘，或用两指向内捏';
const clamp = n => Math.max(0, Math.min(1, n));

Page({
  data: {
    round: 1, name: '', cleared: 0, total: 0, dots: [], muted: false,
    complete: false, tip: READY_TIP, failed: false,
  },

  onLoad() {
    this._visible = true;
    this._effects = new Map();
    let saved;
    try { saved = wx.getStorageSync(SAVE_KEY); } catch (e) {}
    const round = saved && Number.isSafeInteger(saved.round) && saved.round > 0 ? saved.round : 1;
    const mask = saved && Number.isInteger(saved.mask) && saved.mask >= 0 ? saved.mask : 0;
    this.setData({ muted: !!(saved && saved.muted) });
    this._open(round, mask);
  },

  onReady() { this._measure(); },
  onResize() { this._measure(); },
  onShow() { this._visible = true; this._paint(); },
  onHide() {
    this._visible = false;
    this._cancelPress();
    this._effects.clear();
    this._rebound = null;
    this._stopFrame();
    if (this._player) this._player.stopAll();
  },
  onUnload() {
    this.onHide();
    this._disposed = true;
    if (this._audio) {
      try { this._audio.close(); } catch (e) {}
    }
    this._audio = this._player = this._base = null;
  },

  _open(round, mask) {
    this._spots = Board.makeBoard(round);
    this._mask = mask & ((1 << this._spots.length) - 1);
    this._face = Board.FACES[(round - 1) % Board.FACES.length];
    this._press = this._rebound = null;
    this._effects.clear();
    this.setData({ round, name: this._face.name, total: this._spots.length, dots: this._spots.map((_, i) => i) });
    this._syncCount();
    this._cacheBase();
    this._paint();
  },

  _syncCount() {
    const cleared = this._spots.reduce((n, _, i) => n + ((this._mask >> i) & 1), 0);
    const complete = cleared === this._spots.length;
    this.setData({ cleared, complete, tip: complete ? '这一张清好啦，换张脸接着捏' : READY_TIP });
  },
  _save() {
    try { wx.setStorageSync(SAVE_KEY, { round: this.data.round, mask: this._mask, muted: this.data.muted }); }
    catch (e) { console.warn('保存挤痘进度失败', e); }
  },

  _measure() {
    if (this._disposed) return;
    const request = this._measureId = (this._measureId || 0) + 1;
    wx.createSelectorQuery().in(this).select('#cheek').fields({ node: true, size: true }).exec(rows => {
      if (this._disposed || request !== this._measureId) return;
      const info = rows && rows[0];
      if (!info || !info.node || !info.width || !info.height) {
        this.setData({ failed: true });
        return;
      }
      this._cancelPress();
      this._stopFrame();
      this._canvas = info.node;
      this._ctx = info.node.getContext('2d');
      this._width = info.width;
      this._height = info.height;
      this._dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1);
      this._canvas.width = Math.round(info.width * this._dpr);
      this._canvas.height = Math.round(info.height * this._dpr);
      this._ctx.scale(this._dpr, this._dpr);
      this._layout = Board.layout(info.width, info.height);
      this._cacheBase();
      this.setData({ failed: false });
      this._paint();
    });
  },

  _cacheBase() {
    this._base = null;
    if (!this._canvas) return;
    try {
      const base = wx.createOffscreenCanvas({ type: '2d', width: this._canvas.width, height: this._canvas.height });
      const g = base.getContext('2d');
      const m = this._layout;
      g.scale(this._dpr, this._dpr);
      g.translate(m.x, m.y);
      g.scale(m.scale, m.scale);
      Art.drawBase(g, this._face);
      this._base = base;
    } catch (e) {}
  },

  _paint() {
    if (!this._visible || !this._ctx) return;
    this._stopFrame();
    const now = Date.now(), g = this._ctx, m = this._layout;
    const press = this._press;
    let pressure = this._pressure(now);
    if (press && pressure >= 1) { this._pop(press.index, now); pressure = 0; }
    let rebound = 0;
    if (this._rebound) {
      rebound = this._rebound.pressure * (1 - clamp((now - this._rebound.start) / 140)) ** 2;
      if (!rebound) this._rebound = null;
    }
    g.clearRect(0, 0, this._width, this._height);
    if (this._base) g.drawImage(this._base, 0, 0, this._width, this._height);
    g.save();
    g.translate(m.x, m.y);
    g.scale(m.scale, m.scale);
    if (!this._base) Art.drawBase(g, this._face);
    let smile = this.data.complete ? 1 : 0;
    this._effects.forEach((born, index) => {
      const t = clamp((now - born) / RELEASE_MS);
      if (t >= 1) this._effects.delete(index);
      else smile = Math.max(smile, Math.sin(t * Math.PI));
    });
    Art.expression(g, Math.max(pressure, rebound), smile);
    this._spots.forEach((p, index) => {
      const popped = (this._mask & (1 << index)) !== 0;
      const age = this._effects.has(index) ? clamp((now - this._effects.get(index)) / 160) : 1;
      const squeeze = this._press && this._press.index === index ? pressure :
        (this._rebound && this._rebound.index === index ? rebound : 0);
      Art.drawSpot(g, p, squeeze, popped ? age : 0, press && press.index === index ? press.angle : 0);
    });
    this._effects.forEach((born, index) => Art.discharge(g, this._spots[index], clamp((now - born) / RELEASE_MS)));
    g.restore();
    if ((this._press && !this._press.pair) || this._rebound || this._effects.size) {
      this._frame = this._canvas.requestAnimationFrame(() => { this._frame = null; this._paint(); });
    }
  },

  _stopFrame() {
    if (this._frame != null && this._canvas) this._canvas.cancelAnimationFrame(this._frame);
    this._frame = null;
  },
  _pop(index, now) {
    if (!this._visible || this._mask & (1 << index)) return;
    this._mask |= 1 << index;
    this._press = this._rebound = null;
    this._effects.set(index, now);
    this._syncCount();
    this._save();
    if (!this.data.muted) {
      const p = this._spots[index];
      if (this._player) this._player.play('porePop', [1.16, 0.99, 0.81][p.kind], 0.92, p.x / 360);
      try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
    }
  },

  _pressure(now) {
    const p = this._press;
    if (!p) return 0;
    return p.pair ? p.force : clamp((now - p.start) / this._spots[p.index].hold);
  },

  _pinch(touches) {
    const [a, b] = touches, m = this._layout;
    const dx = b.x - a.x, dy = b.y - a.y;
    const x = ((a.x + b.x) / 2 - m.x) / m.scale;
    const y = ((a.y + b.y) / 2 - m.y) / m.scale;
    const index = Board.hitSpot(this._spots, this._mask, x, y, m.scale);
    const gap = Math.hypot(dx, dy);
    if (index < 0) return null;
    const p = this._spots[index], px = m.x + p.x * m.scale, py = m.y + p.y * m.scale;
    if ((a.x - px) * (b.x - px) + (a.y - py) * (b.y - py) >= 0) return null;
    return { index, gap, angle: Math.atan2(dy, dx) };
  },

  onPress(e) {
    const touches = e.touches || [];
    if (!this._visible || !this._layout || this.data.complete) return;
    if (touches.length !== 1) {
      this._cancelPress();
      const pinch = touches.length === 2 && this._pinch(touches);
      if (pinch && pinch.gap >= 30 && pinch.gap <= 105) {
        this._ensureAudio();
        this._rebound = null;
        this._press = { ...pinch, pair: touches.map(t => t.identifier), force: 0 };
        this.setData({ tip: '两指慢慢合拢…' });
      }
      this._paint();
      return;
    }
    const t = touches[0], m = this._layout;
    const index = Board.hitSpot(this._spots, this._mask, (t.x - m.x) / m.scale, (t.y - m.y) / m.scale, m.scale);
    if (index < 0) return;
    this._ensureAudio();
    this._rebound = null;
    this._press = { index, id: t.identifier, start: Date.now() };
    this.setData({ tip: '按住不动，正在蓄力…' });
    this._paint();
  },
  onMove(e) {
    if (!this._press) return;
    const touches = e.touches || [], t = touches[0], m = this._layout;
    if (this._press.pair) {
      const pinch = touches.length === 2 && this._pinch(touches);
      if (!pinch || pinch.index !== this._press.index || !touches.every(touch => this._press.pair.includes(touch.identifier))) {
        this.onCancel();
        return;
      }
      this._press.force = clamp((this._press.gap - pinch.gap) / Math.min(32, this._press.gap * 0.44));
      this._press.angle = pinch.angle;
      if (this._press.force >= 1) this._pop(pinch.index, Date.now());
      this._paint();
      return;
    }
    const p = this._spots[this._press.index];
    if (touches.length !== 1 || t.identifier !== this._press.id ||
        Math.hypot((t.x - m.x) / m.scale - p.x, (t.y - m.y) / m.scale - p.y) > Math.max(27 / m.scale, p.r * 1.95)) {
      this.onCancel();
    }
  },
  onRelease(e) {
    if (!this._press) return;
    if (this._press.pair) {
      const last = [...(e.touches || []), ...(e.changedTouches || [])];
      if (last.length === 2) this.onMove({ touches: last });
      this.onCancel();
      return;
    }
    const t = (e.changedTouches || []).find(touch => touch.identifier === this._press.id);
    if (t) {
      // 在两帧间松开也按真实按压时长结算，并检查最后一次触点位置。
      this.onMove({ touches: [t] });
      if (this._press && Date.now() - this._press.start >= this._spots[this._press.index].hold) {
        this._pop(this._press.index, Date.now());
      }
    }
    this.onCancel();
  },
  onCancel() { this._cancelPress(); this._paint(); },
  _cancelPress() {
    if (!this._press) return;
    const now = Date.now();
    this._rebound = { index: this._press.index, start: now, pressure: this._pressure(now) };
    this._press = null;
    this.setData({ tip: READY_TIP });
  },

  _ensureAudio() {
    if (this.data.muted) return;
    try {
      if (!this._audio) {
        this._audio = wx.createWebAudioContext();
        this._player = createWoodPlayer(this._audio, ['porePop']);
      }
      if (this._audio.state === 'suspended') this._audio.resume();
    } catch (e) {}
  },
  onMute() {
    this.setData({ muted: !this.data.muted });
    if (this.data.muted && this._player) this._player.stopAll();
    this._save();
  },
  onNext() {
    this._open(this.data.round + 1, 0);
    this._save();
  },
  onShareAppMessage() {
    return { title: '噗叽挤痘 · 来捏捏这张软脸蛋', path: '/pages/pimple-pop/index' };
  },
});
