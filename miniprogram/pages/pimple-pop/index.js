const Board = require('./board');
const Art = require('./art');
const { createWoodPlayer } = require('../../utils/wood-sfx');

const SAVE_KEY = 'pimple_extract_v2';
const SQUEEZE = '从亮线旁向毛孔推，也可以用两指合拢';
const CORE_NAMES = ['短芯', '弯芯', '深芯'];
const PULL = '按住露出的深色尖端，向外慢慢拖';
const SNAP_MS = 320;

Page({
  data: { round: 1, name: '', cleared: 0, total: 0, samples: [], coreName: '', pullMode: false, muted: false,
    complete: false, tip: SQUEEZE, failed: false },

  onLoad() {
    this._visible = true;
    let saved, legacy;
    try {
      saved = wx.getStorageSync(SAVE_KEY);
      if (!saved) legacy = wx.getStorageSync('pimple_pop_v1');
    } catch (e) {}
    const progress = saved || legacy || {};
    const round = Number.isSafeInteger(progress.round) && progress.round > 0 ? progress.round : 1;
    this.setData({ muted: !!progress.muted });
    this._open(round, saved && saved.spots);
  },
  onReady() { this._measure(); },
  onResize() { this._measure(); },
  onShow() { this._visible = true; this._paint(); },
  onHide() {
    this._visible = false;
    this._endGesture();
    this._loupe = this._skin = this._effect = null;
    this._stopFrame();
    if (this._player) this._player.stopAll();
  },
  onUnload() {
    this.onHide();
    this._disposed = true;
    if (this._audio) {
      try { this._audio.close(); } catch (e) {}
    }
    this._audio = this._player = this._base = this._photo = null;
  },

  _open(round, saved) {
    if (this._player) this._player.endMotion();
    this._spots = Board.makeBoard(round, saved);
    const partial = this._spots.findIndex(p => !p.done && p.exposed > 0);
    this._focus = partial >= 0 ? partial : this._spots.findIndex(p => !p.done);
    this._gesture = this._effect = this._skin = this._loupe = null;
    this.setData({ round, name: Board.ZONES[(round - 1) % Board.ZONES.length],
      total: this._spots.length });
    this._sync();
    this._cacheBase();
    this._paint();
  },
  _sync() {
    const cleared = this._spots.filter(p => p.done).length;
    const complete = cleared === this._spots.length;
    const p = this._spots[this._focus];
    const pullMode = !!p && p.exposed === 1 && !p.done;
    const samples = this._spots.map((spot, index) => ({ index, kind: spot.kind, done: spot.done }));
    this.setData({ cleared, complete, samples, coreName: p ? CORE_NAMES[p.kind] : '', pullMode, tip: complete ? '这一片清干净了' : (pullMode ? PULL : SQUEEZE) });
  },
  _save() {
    const spots = this._spots.map(({ exposed, dx, dy, done }) => ({ exposed, dx, dy, done }));
    try { wx.setStorageSync(SAVE_KEY, { round: this.data.round, muted: this.data.muted, spots }); }
    catch (e) { console.warn('保存清理进度失败', e); }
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
      this._endGesture();
      this._stopFrame();
      this._skin = this._loupe = null;
      this._canvas = info.node;
      this._ctx = info.node.getContext('2d');
      this._width = info.width;
      this._height = info.height;
      this._dpr = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1);
      this._canvas.width = Math.round(info.width * this._dpr);
      this._canvas.height = Math.round(info.height * this._dpr);
      this._ctx.scale(this._dpr, this._dpr);
      this._layout = Board.layout(info.width, info.height);
      if (!this._photo && !this._loadingPhoto) {
        this._loadingPhoto = true;
        const image = this._canvas.createImage();
        image.onload = () => {
          if (this._disposed) return;
          this._photo = image;
          this._cacheBase();
          this._paint();
        };
        image.onerror = () => { this._loadingPhoto = false; };
        image.src = '/pages/pimple-pop/nose.jpg';
      }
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
      Art.drawBase(g, this._photo, this.data.round);
      this._base = base;
    } catch (e) {}
  },

  _stopFrame() {
    if (this._frame != null && this._canvas) this._canvas.cancelAnimationFrame(this._frame);
    this._frame = null;
  },
  _requestPaint() {
    if (this._frame != null || !this._visible || !this._canvas) return;
    this._frame = this._canvas.requestAnimationFrame(() => { this._frame = null; this._paint(); });
  },
  _paint() {
    if (!this._visible || !this._ctx) return;
    const g = this._ctx, m = this._layout;
    const now = Date.now();
    g.clearRect(0, 0, this._width, this._height);
    if (this._base) g.drawImage(this._base, 0, 0, this._width, this._height);
    g.save();
    g.translate(m.x, m.y); g.scale(m.scale, m.scale);
    if (!this._base) Art.drawBase(g, this._photo, this.data.round);
    const p = this._spots[this._focus], action = this._gesture;
    const skin = this._skin && this._skin.spot === p ? this._skin : null;
    if (skin) {
      const target = action && action.mode === 'push' ? action.force : 0;
      const elapsed = Math.max(0, now - skin.time);
      skin.time = now;
      const response = target > skin.force ? 45 : 75;
      skin.force += (target - skin.force) * (1 - Math.exp(-elapsed / response));
      if (Math.abs(target - skin.force) > 0.005) this._requestPaint();
      else skin.force = target;
    }
    const effect = this._effect;
    const snap = effect ? Board.clamp((now - effect.start) / SNAP_MS, 0, 1) : 0;
    // 主镜和微距镜重绘同一帧，形变和脱出动画只推进一次。
    const drawScene = () => {
      if (skin) Art.deform(g, this._photo, this.data.round, p, skin.force, skin.angle);
      this._spots.forEach(spot => Art.drawPore(g, spot));
      if (effect) Art.drawSnap(g, effect, snap);
      else if (p && p.exposed < 1) Art.guide(g, p, skin ? skin.force : 0, skin ? skin.angle : 0);
      else if (p) Art.tweezers(g, Board.tip(p), action && action.mode === 'pull');
    };
    drawScene();
    g.restore();
    if (effect) {
      if (snap >= 1) this._effect = null;
      this._requestPaint();
    }
    const loupe = this._loupe;
    if (loupe) {
      const enter = Board.clamp((now - loupe.start) / 125, 0, 1);
      const leave = Board.clamp((now - loupe.close) / 155, 0, 1);
      if (leave >= 1) this._loupe = null;
      else {
        const visibility = (1 - (1 - enter) ** 3) * (1 - leave * leave);
        Art.drawLoupe(g, loupe, visibility, this._photo, this.data.round, drawScene);
        if (enter < 1 || loupe.close !== Infinity) this._requestPaint();
      }
    }
  },

  _point(t) {
    const m = this._layout;
    return { x: (t.x - m.x) / m.scale, y: (t.y - m.y) / m.scale };
  },
  onPress(e) {
    if (!this._visible || !this._layout || this.data.complete) return;
    const ts = e.touches || [];
    this._endGesture();
    if (!ts.length || ts.length > 2) return;
    const a = this._point(ts[0]), b = ts.length === 2 ? this._point(ts[1]) : a;
    const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const index = Board.hit(this._spots, center, this._layout.scale, this._focus);
    if (index < 0) return;
    const p = this._spots[index];
    const gap = Math.hypot(a.x - b.x, a.y - b.y);
    if (ts.length === 2 && (p.exposed === 1 || gap < 20 || gap > 128 ||
        (a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y) >= 0)) return;
    this._ensureAudio();
    this._focus = index;
    this._effect = null;
    const mode = p.exposed === 1 ? 'pull' : 'push';
    if (this._canvas) {
      if (this._loupe && this._loupe.spot === p) this._loupe.close = Infinity;
      else this._loupe = Board.placeLoupe(this._width, this._height, p, a, b, Date.now());
    }
    const angle = gap ? Math.atan2(b.y - a.y, b.x - a.x) : Math.atan2(p.y - a.y, p.x - a.x);
    if (mode === 'push') {
      const force = this._skin && this._skin.spot === p ? this._skin.force : 0;
      this._skin = { spot: p, force, angle, time: Date.now() };
    } else {
      this._skin = null;
    }
    this._gesture = { mode, ids: ts.map(t => t.identifier), gap, angle, force: 0, dirty: false,
      soundTime: null, soundDistance: Math.hypot(p.dx, p.dy),
      centered: !gap && Math.hypot(a.x - p.x, a.y - p.y) < 6,
      start: { ...a, dx: p.dx, dy: p.dy }, exposed: p.exposed };
    this._sync();
    if (mode === 'pull') this._sound('poreGrip', 1, 0.62);
    this._paint();
  },
  onMove(e) {
    const action = this._gesture;
    if (!action) return;
    const ts = e.touches || [];
    if (ts.length !== action.ids.length) { this.onCancel(); return; }
    const points = action.ids.map(id => ts.find(t => t.identifier === id));
    if (points.some(t => !t || !Number.isFinite(t.x) || !Number.isFinite(t.y))) { this.onCancel(); return; }
    const a = this._point(points[0]), p = this._spots[this._focus];
    if (action.mode === 'pull') {
      const oldX = p.dx, oldY = p.dy;
      if (Board.pull(p, action.start, a)) { this._detach(p); return; }
      if (p.dx !== oldX || p.dy !== oldY) {
        action.dirty = true;
        const length = Math.hypot(p.dx, p.dy);
        if (length > Math.hypot(oldX, oldY)) this._motionSound(action, length, length / p.limit);
      }
    } else {
      let distance;
      if (points.length === 2) {
        const b = this._point(points[1]);
        if (Math.hypot((a.x + b.x) / 2 - p.x, (a.y + b.y) / 2 - p.y) > 32) { this.onCancel(); return; }
        distance = (action.gap - Math.hypot(a.x - b.x, a.y - b.y)) * 0.92;
      } else {
        const dx = a.x - action.start.x, dy = a.y - action.start.y;
        if (action.centered && Math.hypot(dx, dy) > 2) {
          action.angle = Math.atan2(dy, dx); action.centered = false;
        }
        const side = Math.abs(dy * Math.cos(action.angle) - dx * Math.sin(action.angle));
        if (side > 21) { this.onCancel(); return; }
        distance = dx * Math.cos(action.angle) + dy * Math.sin(action.angle);
      }
      if (this._skin.force === action.force) this._skin.time = Date.now();
      action.force = Board.clamp(distance / p.resistance, 0, 1);
      this._skin.angle = action.angle;
      const value = Board.pushExposure(p, action.exposed, distance);
      if (value > p.exposed) {
        p.exposed = value;
        action.dirty = true;
        if (value < 1) this._motionSound(action, distance, value);
      }
      if (p.exposed === 1) {
        this._sound('poreRise', 1.06 - 0.06 * p.kind, 0.69);
        this._endGesture(); this._sync();
      }
    }
    this._requestPaint();
  },
  _motionSound(action, distance, pressure) {
    if (!this._visible || this.data.muted || !this._player) return;
    const now = Date.now();
    const elapsed = action.soundTime === null ? 32 : now - action.soundTime;
    const travel = distance - action.soundDistance;
    if (elapsed < 16 || travel < 0.12) return;
    const speed = Board.clamp(travel / elapsed / 0.22, 0, 1);
    const pulling = action.mode === 'pull';
    const rate = pulling ? 0.86 + 0.34 * pressure : 1.05 - 0.19 * pressure;
    const gain = (0.24 + pressure * 0.15 + speed * 0.18) * (pulling ? 0.68 : 1);
    this._player.playMotion('poreSqueeze', rate + speed * 0.13, gain);
    action.soundTime = now;
    action.soundDistance = distance;
  },
  _detach(p) {
    const end = Board.tip(p);
    p.done = true;
    this._gesture = null;
    this._effect = { spot: p, end, start: Date.now() };
    if (this._loupe) this._loupe.close = this._effect.start + SNAP_MS;
    if (this._player) this._player.endMotion();
    this._sound('porePop', [1.08, 1, 0.91][p.kind], 0.77);
    if (!this.data.muted) {
      try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
    }
    this._focus = this._spots.findIndex(spot => !spot.done);
    this._sync(); this._save(); this._paint();
  },
  _endGesture() {
    if (this._gesture && this._player) this._player.endMotion();
    if (this._gesture && this._loupe) {
      this._loupe.close = Date.now() + 95;
      this._requestPaint();
    }
    if (this._gesture && this._gesture.dirty) this._save();
    if (this._gesture && this._gesture.mode === 'push' && this._skin) this._skin.time = Date.now();
    this._gesture = null;
  },
  onRelease(e) {
    if (!this._gesture) return;
    // 处理最后一个抬手采样，不依赖设备是否派发最后一次 move。
    this.onMove({ touches: [...(e.touches || []), ...(e.changedTouches || [])] });
    this.onCancel();
  },
  onCancel() { this._endGesture(); this._paint(); },
  _sound(name, rate, gain) {
    if (this._visible && !this.data.muted && this._player) this._player.play(name, rate, gain);
  },

  _ensureAudio() {
    if (this.data.muted) return;
    try {
      if (!this._audio) {
        this._audio = wx.createWebAudioContext();
        this._player = createWoodPlayer(this._audio, ['poreSqueeze', 'porePop', 'poreGrip', 'poreRise']);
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
    this._open(this.data.round + 1, null);
    this._save();
  },
  onShareAppMessage() {
    return { title: '噗叽挤痘 · 鼻翼清理室', path: '/pages/pimple-pop/index' };
  },
});
