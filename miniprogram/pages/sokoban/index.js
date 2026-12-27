// 木质推箱子。关卡、寻路和本地进度独立于画布渲染。
const { LEVELS, PER_TIER, TIERS } = require('./levels');
const puzzle = require('./puzzle');
const progress = require('./progress');
const { GRID_COLS, GRID_ROWS, drawClawd } = require('../../utils/clawd');
const { buildCubeAtlas, drawCubeAt, woodFill, rng, shade, toHex } = require('../../utils/wood-art.js');
const { createWoodPlayer } = require('../../utils/wood-sfx.js');

const SLIDE_MS = 90;    // 推动滑动动画时长
const LAND_MS  = 140;   // 箱子到位弹一下

// ─── 配色 ────────────────────────────────────────────────
const C_BG      = '#1A1A2E';
const C_FLOOR_A = '#20203C';
const C_FLOOR_B = '#232345';
const C_WALL_A  = '#3B3B60';
const C_WALL_B  = '#383858';
const C_MORTAR  = '#262648';
const C_BOX     = '#8B5E3C';
const C_BOX_D   = '#6A4428';
const C_BOX_S   = '#4E2F1B';
const C_DONE    = '#F5C842';
const C_DONE_D  = '#C9992B';
const C_TARGET  = '#5C87C9';

// 木质:W 墙(胡桃木)、B 木箱、D 到位的木箱(金色染木)
const SOKO_WOOD = { W: '#6E4226', B: '#C68C52', D: '#E6B84A' };
const FLOOR_OAK = '#B4875A';

// 木箱 / 墙块顶面的装饰:箱子是边框 + 斜撑 + 四角钉,到位再烙个勾;墙是横向拼板
function decorateBlock(g, key, c) {
  g.save();
  const lw = Math.max(0.8, c * 0.035);
  if (key === 'W') {
    g.strokeStyle = 'rgba(15, 6, 0, 0.55)';
    g.lineWidth = lw;
    [1 / 3, 2 / 3].forEach(t => {
      g.beginPath();
      g.moveTo(c * 0.06, c * t);
      g.lineTo(c * 0.94, c * t);
      g.stroke();
    });
    g.strokeStyle = 'rgba(255, 220, 170, 0.12)';
    [1 / 3, 2 / 3].forEach(t => {
      g.beginPath();
      g.moveTo(c * 0.06, c * t + lw);
      g.lineTo(c * 0.94, c * t + lw);
      g.stroke();
    });
    g.restore();
    return;
  }
  const f = c * 0.17;
  // 边框四条板:颜色略浅,内沿一道深线
  g.fillStyle = 'rgba(255, 236, 200, 0.14)';
  g.fillRect(c * 0.05, c * 0.05, c * 0.9, f);
  g.fillRect(c * 0.05, c * 0.95 - f, c * 0.9, f);
  g.fillRect(c * 0.05, c * 0.05 + f, f, c * 0.9 - f * 2);
  g.fillRect(c * 0.95 - f, c * 0.05 + f, f, c * 0.9 - f * 2);
  g.strokeStyle = 'rgba(40, 18, 4, 0.6)';
  g.lineWidth = lw;
  g.strokeRect(c * 0.05 + f, c * 0.05 + f, c * 0.9 - f * 2, c * 0.9 - f * 2);
  // 斜撑
  g.save();
  g.beginPath();
  g.rect(c * 0.05 + f, c * 0.05 + f, c * 0.9 - f * 2, c * 0.9 - f * 2);
  g.clip();
  g.translate(c / 2, c / 2);
  g.rotate(-Math.PI / 4);
  g.fillStyle = 'rgba(255, 236, 200, 0.16)';
  g.fillRect(-c, -f * 0.5, c * 2, f);
  g.strokeStyle = 'rgba(40, 18, 4, 0.55)';
  g.strokeRect(-c, -f * 0.5, c * 2, f);
  g.restore();
  // 四角钉
  g.fillStyle = 'rgba(40, 20, 6, 0.75)';
  [[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]].forEach(([u, v]) => {
    g.beginPath();
    g.arc(c * u, c * v, Math.max(0.8, c * 0.035), 0, Math.PI * 2);
    g.fill();
  });
  if (key === 'D') {
    // 烙上去的勾
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(1.5, c * 0.1);
    g.strokeStyle = 'rgba(255, 245, 210, 0.55)';
    g.beginPath();
    g.moveTo(c * 0.3, c * 0.53 + lw);
    g.lineTo(c * 0.45, c * 0.68 + lw);
    g.lineTo(c * 0.72, c * 0.36 + lw);
    g.stroke();
    g.strokeStyle = '#5A3A08';
    g.beginPath();
    g.moveTo(c * 0.3, c * 0.53);
    g.lineTo(c * 0.45, c * 0.68);
    g.lineTo(c * 0.72, c * 0.36);
    g.stroke();
  }
  g.restore();
}

Page({
  data: {
    gameState: 'playing',
    levelIndex: 0,
    levelName: '',
    levelCount: LEVELS.length,
    tiers: TIERS,
    tier: 0,
    selectTier: 0,
    steps: 0,
    par: 0,
    best: 0,
    placed: 0,
    total: 0,
    message: '',
    searching: false,
    hinting: false,
    blocked: false,
    isPerfect: false,
    isAllDone: false,
    showSelect: false,
    levelList: [],
    cleared: 0,
  },

  onLoad() {
    this._save = progress.load();
  },

  onReady() {
    this._dpr = wx.getSystemInfoSync().pixelRatio || 2;
    this._atlases = {};
    this._initAudio();
    this._measure();
  },

  onResize() {
    if (this._canvas) wx.nextTick(() => this._measure());
  },

  _measure() {
    wx.createSelectorQuery().select('#sokoban-canvas')
      .fields({ node: true, size: true, rect: true })
      .exec(res => {
        const box = res && res[0];
        if (this._disposed || !box || !box.node || !box.width || !box.height) return;
        this._canvas = box.node;
        this._left = box.left;
        this._top = box.top;
        this._W = box.width;
        this._H = box.height;
        box.node.width = Math.round(box.width * this._dpr);
        box.node.height = Math.round(box.height * this._dpr);
        this._ctx = box.node.getContext('2d');
        this._ctx.scale(this._dpr, this._dpr);
        if (this._board) {
          this._layout();
        } else {
          const index = LEVELS.findIndex(level => level.id === this._save.current);
          this._loadLevel(progress.available(this._save, index) ? index : 0);
        }
        if (!this._hidden) this._startLoop();
      });
  },

  onUnload() {
    this._disposed = true;
    clearTimeout(this._winTimer);
    this.onHide();
    if (this._ac && this._ac.close) this._ac.close();
  },

  onHide() {
    this._hidden = true;
    this._cancelActions();
    this._stopLoop();
    if (this._board) progress.persist(this._save);
  },

  onShow() {
    this._hidden = false;
    if (this._canvas) this._startLoop();
  },

  _canMove() {
    return this._board && this.data.gameState === 'playing' && !this.data.showSelect;
  },

  _cancelActions() {
    clearTimeout(this._walkTimer);
    clearTimeout(this._hintTimer);
    this._touch = null;
    if (this.data.searching && !this._disposed) this.setData({ searching: false });
  },

  noop() {},

  onTouchCancel() { this._touch = null; },

  _canvasPoint(touch) {
    // CanvasTouch 的 x/y 已相对画布，普通 Touch 的 clientX/Y 相对页面。
    if (Number.isFinite(touch.x) && Number.isFinite(touch.y)) return touch;
    return { x: touch.clientX - this._left, y: touch.clientY - this._top };
  },

  onTouchStart(e) {
    if (!this._canMove()) return;
    this._cancelActions();
    this._touch = this._canvasPoint(e.touches[0]);
  },

  onTouchEnd(e) {
    if (!this._canMove() || !this._touch) return;
    const t = this._canvasPoint(e.changedTouches[0]);
    const dx = t.x - this._touch.x;
    const dy = t.y - this._touch.y;
    this._touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= Math.min(24, this._cell * 0.55)) {
      this._move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 1 : 0));
      return;
    }
    const x = Math.floor((t.x - this._offX) / this._cell);
    const y = Math.floor((t.y - this._offY) / this._cell);
    const { width, offsets } = this._board;
    const dest = y * width + x;
    if (x < 0 || x >= width || !this._interior.has(dest)) return;
    if (this._state.boxes.includes(dest)) {
      const dir = offsets.indexOf(dest - this._state.player);
      if (dir >= 0) this._move(dir);
      else this.setData({ message: '先走到箱子旁边，再点箱子推一步' });
      return;
    }
    const path = puzzle.walk(this._board, this._state, dest);
    if (path === null) {
      this.setData({ message: '路被挡住了，试着先挪开箱子' });
      return;
    }
    // 点地板只走路，不替玩家推箱子。新输入可随时中断。
    let i = 0;
    const step = () => {
      if (i === path.length || !this._canMove()) return;
      this._move(puzzle.DIRECTIONS.indexOf(path[i++]));
      if (i < path.length) this._walkTimer = setTimeout(step, SLIDE_MS);
    };
    step();
  },

  onDirection(e) {
    this._cancelActions();
    this._move(Number(e.currentTarget.dataset.dir));
  },

  onUndo() {
    if (!this._canMove() || !this._history.length) return;
    this._cancelActions();
    this._hint = '';
    this._anim = this._landPulse = null;
    this._state = this._history.pop();
    this._path = this._path.slice(0, -1);
    this._updateBoard();
    this._sfxUndo();
  },

  onRestartLevel() {
    if (!this._canMove() || !this.data.steps) return;
    this._cancelActions();
    wx.showModal({
      title: '重开本关？',
      content: '当前步数将清零，个人纪录会保留。',
      confirmText: '重开',
      cancelText: '继续玩',
      success: res => {
        if (res.confirm && !this._disposed) this._loadLevel(this.data.levelIndex, true);
      }
    });
  },

  onHint() {
    if (!this._canMove() || this.data.searching) return;
    this._cancelActions();
    if (this.data.blocked) {
      // 死局时一次退到上次推箱之前，省去连续撤销走位。
      while (this._history.length && this._state.push === undefined) {
        this._state = this._history.pop();
        this._path = this._path.slice(0, -1);
      }
      this.onUndo();
      return;
    }
    if (this._hint) {
      this._hint = '';
      this._updateBoard();
      return;
    }
    const advance = puzzle.search(this._board, this._state);
    this.setData({ searching: true });
    const run = () => {
      const result = advance();
      if (!result) {
        this._hintTimer = setTimeout(run, 0);
        return;
      }
      this.setData({ searching: false });
      if (result.limited) {
        this.setData({ message: '暂时找不到路线，试着撤销上一推' });
      } else if (!result.path) {
        this.setData({ blocked: true, message: '当前局面无解，可以退回上一推' });
      } else {
        this._hint = result.path;
        this._updateBoard();
      }
    };
    run();
  },

  onSelectShow() {
    if (!this._board || this.data.gameState === 'settling') return;
    this._cancelActions();
    this._showTier(this.data.tier);
  },

  _showTier(tier) {
    const start = tier * PER_TIER;
    const levelList = LEVELS.slice(start, start + PER_TIER).map((level, i) => {
      const index = start + i;
      const best = this._save.best[level.id] || 0;
      return {
        index, name: level.name, par: level.par, best, perfect: best === level.par,
        locked: !progress.available(this._save, index),
        current: index === this.data.levelIndex,
        saved: !!this._save.paths[level.id],
      };
    });
    this.setData({ showSelect: true, selectTier: tier, levelList });
  },

  onTier(e) {
    this._showTier(Number(e.currentTarget.dataset.tier));
  },

  onSelectClose() {
    this.setData({ showSelect: false });
  },

  onSelectLevel(e) {
    const idx = Number(e.currentTarget.dataset.index);
    if (!progress.available(this._save, idx)) {
      wx.showToast({ title: '先通过第 ' + idx + ' 关', icon: 'none' });
      return;
    }
    this._loadLevel(idx);
  },

  onRestart() {
    this._loadLevel(this.data.levelIndex, true);
  },

  onNext() {
    if (this.data.gameState !== 'win') return;
    if (this.data.isAllDone) return this.onSelectShow();
    const next = this.data.levelIndex + 1;
    this._loadLevel(next < LEVELS.length ? next : LEVELS.findIndex(level => !this._save.best[level.id]));
  },

  _loadLevel(idx, restart = false) {
    this._cancelActions();
    clearTimeout(this._winTimer);
    const level = LEVELS[idx];
    this._board = puzzle.parse(level.map);
    this._state = this._board.start;
    this._history = [];
    this._path = '';
    this._hint = '';
    this._winAt = 0;
    this._anim = this._landPulse = null;
    this._blinkAt = Date.now() + 3000;
    this._save.current = level.id;
    if (!restart) {
      // 只存方向串，恢复时用正常移动规则重演，同时还原撤销栈。
      for (const key of this._save.paths[level.id] || '') {
        const next = puzzle.move(this._board, this._state, puzzle.DIRECTIONS.indexOf(key));
        if (!next || puzzle.solved(this._board, next)) break;
        this._history.push(this._state);
        this._state = next;
        this._path += key;
      }
    }
    this.setData({
      gameState: 'playing', showSelect: false, levelIndex: idx, levelName: level.name,
      tier: Math.floor(idx / PER_TIER), par: level.par, best: this._save.best[level.id] || 0,
      total: this._state.boxes.length, cleared: Object.keys(this._save.best).length,
      isPerfect: false, isAllDone: false,
    });
    this._updateBoard();
    this._interior = this._floodInterior(this._map, this._px, this._py);
    this._layout();
    progress.persist(this._save);
  },

  _layout() {
    const cols = this._board.width;
    const rows = this._map.length;
    this._cell = Math.min(72, Math.floor(Math.min(this._W / (cols + 0.6), this._H / (rows + 0.6))));
    this._depth = Math.max(2, Math.round(this._cell * 0.26));
    this._offX = Math.round((this._W - cols * this._cell + this._depth) / 2);
    this._offY = Math.round((this._H - rows * this._cell + this._depth) / 2);
    this._buildLevelArt();
  },

  _updateBoard() {
    const level = LEVELS[this.data.levelIndex];
    this._save.paths[level.id] = this._path;
    const { player, boxes } = this._state;
    this._map = puzzle.toMap(this._board, this._state);
    this._px = player % this._board.width;
    this._py = Math.floor(player / this._board.width);
    const blocked = puzzle.stuck(this._board, this._state);
    let message = this._path ? '点空地自动走位，点身边的箱子推一步' : level.tip;
    if (blocked) message = '箱子卡住了，可以退回上一推';
    if (this._hint) {
      const dir = puzzle.DIRECTIONS.indexOf(this._hint[0]);
      const push = boxes.includes(player + this._board.offsets[dir]);
      message = '下一步  ' + puzzle.ARROWS[dir] + (push ? '  推箱子' : '  走一格') + '   ·   还需 ' + this._hint.length + ' 步';
    }
    this.setData({
      steps: this._path.length, message, blocked, hinting: !!this._hint,
      placed: boxes.filter(i => this._board.floor[i] === '.').length,
    });
  },

  _move(dir) {
    if (!this._canMove()) return;
    const next = puzzle.move(this._board, this._state, dir);
    if (!next) return;
    const fx = this._px, fy = this._py;
    const key = puzzle.DIRECTIONS[dir];
    this._history.push(this._state);
    this._path += key;
    this._state = next;
    this._hint = this._hint[0] === key ? this._hint.slice(1) : '';
    this._updateBoard();
    const tx = this._px, ty = this._py;
    this._anim = { fx, fy, tx, ty, start: Date.now() };
    if (next.push !== undefined) {
      const bx = 2 * tx - fx, by = 2 * ty - fy;
      Object.assign(this._anim, { bfx: tx, bfy: ty, btx: bx, bty: by });
      if (this._board.floor[next.push] === '.') {
        this._landPulse = { x: bx, y: by, at: Date.now() + SLIDE_MS };
        try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
        this._sfxDing();
      } else {
        this._sfxPush();
      }
    } else {
      this._sfxStep();
    }
    if (puzzle.solved(this._board, next)) this._win();
  },

  _win() {
    const { levelIndex, steps, par, best } = this.data;
    const id = LEVELS[levelIndex].id;
    if (!best || steps < best) this._save.best[id] = steps;
    delete this._save.paths[id];
    const cleared = Object.keys(this._save.best).length;
    const isAllDone = cleared === LEVELS.length;
    const next = levelIndex + 1;
    if (!isAllDone) this._save.current = (LEVELS[next] || LEVELS.find(level => !this._save.best[level.id])).id;
    progress.persist(this._save);
    // 先锁定输入再播放落箱动画，防止结算期间步数和纪录不一致。
    this.setData({
      gameState: 'settling', isAllDone, cleared, best: this._save.best[id], isPerfect: steps === par,
    });
    this._winAt = Date.now();
    this._sfxWin();
    this._winTimer = setTimeout(() => this.setData({ gameState: 'win' }), 480);
  },

  // 从玩家出发洪水填充，标记地图内部（外部空格不画地板）
  _floodInterior(map, px, py) {
    const rows = map.length, cols = map[0].length;
    const interior = new Set();
    const queue = [[px, py]];
    interior.add(py * cols + px);
    while (queue.length) {
      const [x, y] = queue.pop();
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const k = ny * cols + nx;
        if (interior.has(k) || map[ny][nx] === '#') continue;
        interior.add(k);
        queue.push([nx, ny]);
      }
    }
    return interior;
  },

  // 只标出到下一次推箱为止的走位和推向，避免把整条解法铺满棋盘。
  _drawHint() {
    if (!this._hint || this._anim) return;
    const { _ctx: ctx, _cell: c, _board: board } = this;
    let pos = this._state.player;
    ctx.save();
    for (const key of this._hint) {
      const dir = puzzle.DIRECTIONS.indexOf(key);
      pos += board.offsets[dir];
      const push = this._state.boxes.includes(pos);
      const lift = push && this._art ? this._depth : 0;
      const x = this._offX + (pos % board.width + 0.5) * c - lift;
      const y = this._offY + (Math.floor(pos / board.width) + 0.5) * c - lift;
      ctx.beginPath();
      ctx.arc(x, y, c * (push ? 0.30 : 0.09), 0, Math.PI * 2);
      ctx.fillStyle = '#115f55';
      ctx.fill();
      ctx.lineWidth = Math.max(1, c * 0.035);
      ctx.strokeStyle = '#fff3c7';
      ctx.stroke();
      if (push) {
        ctx.translate(x, y);
        ctx.rotate([0, Math.PI, -Math.PI / 2, Math.PI / 2][dir]);
        ctx.lineWidth = c * 0.065;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, c * 0.16);
        ctx.lineTo(0, -c * 0.15);
        ctx.moveTo(-c * 0.13, -c * 0.02);
        ctx.lineTo(0, -c * 0.15);
        ctx.lineTo(c * 0.13, -c * 0.02);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  },

  // ─── 渲染主循环 ───────────────────────────────────────
  _startLoop() {
    this._stopLoop();
    const loop = () => {
      this._draw(Date.now());
      this._drawHint();
      this._raf = this._canvas.requestAnimationFrame(loop);
    };
    loop();
  },

  _stopLoop() {
    if (this._raf && this._canvas) {
      this._canvas.cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  },

  // ─── 木质美术 ─────────────────────────────────────────
  // 每关换格子大小时:取(或建)对应尺寸的木块图集,再把地板 + 目标烙印画进一层静态图。
  // 离屏 canvas 不可用时 _art 为空,退回原来的平面画法
  _buildLevelArt() {
    this._art = null;
    try {
      const make = (w, h) => wx.createOffscreenCanvas({ type: '2d', width: w, height: h });
      const C = this._cell;
      if (!this._atlases[C]) {
        this._atlases[C] = buildCubeAtlas(make, C, this._dpr, SOKO_WOOD, {
          variants: 2, depth: 0.26, radius: 0.08, decorate: decorateBlock,
        });
      }
      const floor = make(Math.round(this._W * this._dpr), Math.round(this._H * this._dpr));
      const g = floor.getContext('2d');
      g.scale(this._dpr, this._dpr);
      this._paintFloor(g);
      this._art = { atlas: this._atlases[C], floor };
    } catch (e) {
      this._art = null;
    }
  },

  // 橡木拼花地板:相邻格纹理方向交替;目标点是烙进地板的圆圈
  _paintFloor(g) {
    const { _map: map, _cell: C, _offX: ox, _offY: oy } = this;
    const cols = map[0].length;
    const lw = Math.max(0.6, C / 40);
    map.forEach((row, r) => row.forEach((ch, c) => {
      if (ch === '#' || !this._interior.has(r * cols + c)) return;
      const x = ox + c * C;
      const y = oy + r * C;
      const rand = rng(r * 31 + c * 7 + 5);
      const base = toHex(shade(FLOOR_OAK, (rand() - 0.5) * 0.16));
      g.save();
      g.beginPath();
      g.rect(x, y, C, C);
      g.clip();
      woodFill(g, x, y, C, C, base, rand, { vertical: (r + c) % 2 === 0, lines: 4, lineWidth: lw, knot: 0.12 });
      // 拼缝:左上一道暗线、右下一道亮线
      g.fillStyle = 'rgba(40, 18, 4, 0.45)';
      g.fillRect(x, y, C, 1);
      g.fillRect(x, y, 1, C);
      g.fillStyle = 'rgba(255, 230, 190, 0.12)';
      g.fillRect(x, y + C - 1, C, 1);
      g.fillRect(x + C - 1, y, 1, C);
      g.restore();
      if (ch === '.' || ch === '*' || ch === '+') this._paintTargetBurn(g, x + C / 2, y + C / 2, C);
    }));
  },

  _paintTargetBurn(g, cx, cy, C) {
    g.save();
    const halo = g.createRadialGradient(cx, cy, C * 0.1, cx, cy, C * 0.42);
    halo.addColorStop(0, 'rgba(60, 25, 5, 0.35)');
    halo.addColorStop(1, 'rgba(60, 25, 5, 0)');
    g.fillStyle = halo;
    g.fillRect(cx - C / 2, cy - C / 2, C, C);
    g.lineWidth = Math.max(1.5, C * 0.07);
    g.strokeStyle = 'rgba(255, 230, 190, 0.25)';
    g.beginPath();
    g.arc(cx, cy + 1, C * 0.24, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#4A2208';
    g.beginPath();
    g.arc(cx, cy, C * 0.24, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#4A2208';
    g.beginPath();
    g.arc(cx, cy, C * 0.07, 0, Math.PI * 2);
    g.fill();
    g.restore();
  },

  _draw(now) {
    if (this._art) {
      this._drawWood(now);
      return;
    }
    const { _ctx: ctx, _map: map, _cell: C, _offX: ox, _offY: oy } = this;
    if (!ctx || !map) return;
    const cols = map[0].length;

    ctx.fillStyle = C_BG;
    ctx.fillRect(0, 0, this._W, this._H);

    // 第一遍：整张地图的像素硬阴影
    ctx.fillStyle = '#0E0E22';
    map.forEach((row, r) => row.forEach((ch, c) => {
      if (ch === '#' || this._interior.has(r * cols + c)) {
        ctx.fillRect(ox + c * C + 5, oy + r * C + 5, C, C);
      }
    }));

    // 第二遍：地基（墙 / 地板 / 目标点）
    map.forEach((row, r) => {
      row.forEach((ch, c) => {
        const x = ox + c * C;
        const y = oy + r * C;
        if (ch === '#') {
          this._drawWall(ctx, x, y, C, r, c);
        } else if (this._interior.has(r * cols + c)) {
          this._drawFloor(ctx, x, y, C, r, c);
          if (ch === '.' || ch === '*' || ch === '+') {
            this._drawTarget(ctx, x, y, C, now, ch === '*');
          }
        }
      });
    });

    // 滑动动画插值
    const anim = this._anim;
    let t = 1;
    if (anim) {
      t = Math.min(1, (now - anim.start) / SLIDE_MS);
      if (t >= 1) this._anim = null;
    }
    const lerp = (from, to) => to + (from - to) * (1 - t);

    // 第三遍：箱子
    map.forEach((row, r) => {
      row.forEach((ch, c) => {
        if (ch !== '$' && ch !== '*') return;
        let bx = ox + c * C, by = oy + r * C;
        if (anim && t < 1 && c === anim.btx && r === anim.bty) {
          bx = ox + lerp(anim.bfx, anim.btx) * C;
          by = oy + lerp(anim.bfy, anim.bty) * C;
        }
        let scale = 1;
        if (this._landPulse && this._landPulse.x === c && this._landPulse.y === r) {
          const pt = (now - this._landPulse.at) / LAND_MS;
          if (pt >= 0 && pt < 1) scale = 1 + Math.sin(pt * Math.PI) * 0.13;
          else if (pt >= 1) this._landPulse = null;
        }
        this._drawBox(ctx, bx, by, C, ch === '*', now, scale);
      });
    });

    // 第四遍：玩家
    let pxPix = ox + this._px * C, pyPix = oy + this._py * C;
    if (anim && t < 1) {
      pxPix = ox + lerp(anim.fx, anim.tx) * C;
      pyPix = oy + lerp(anim.fy, anim.ty) * C;
    }
    this._drawPlayer(ctx, pxPix, pyPix, C, now);
  },

  // 木质画法:地板静态图 → 目标点呼吸光 → 逐行(行内按列)画墙块 / 木箱 / Clawd,
  // 后画的(下方 / 右方)盖住前面伸出来的侧面
  _drawWood(now) {
    const { _ctx: ctx, _map: map, _cell: C, _offX: ox, _offY: oy } = this;
    if (!ctx || !map) return;
    const { atlas, floor } = this._art;
    const h = atlas.h;
    const cols = map[0].length;
    const rows = map.length;

    ctx.clearRect(0, 0, this._W, this._H);
    ctx.drawImage(floor, 0, 0, this._W, this._H);

    // 没被压住的目标点:暖光呼吸
    const pulse = 0.5 + Math.sin(now / 450) * 0.5;
    map.forEach((row, r) => row.forEach((ch, c) => {
      if (ch !== '.' && ch !== '+') return;
      const cx = ox + c * C + C / 2;
      const cy = oy + r * C + C / 2;
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, C * 0.42);
      glow.addColorStop(0, `rgba(255, 200, 110, ${0.18 + pulse * 0.22})`);
      glow.addColorStop(1, 'rgba(255, 200, 110, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - C / 2, cy - C / 2, C, C);
    }));

    // 滑动动画插值
    const anim = this._anim;
    let t = 1;
    if (anim) {
      t = Math.min(1, (now - anim.start) / SLIDE_MS);
      if (t >= 1) this._anim = null;
    }
    const lerp = (from, to) => to + (from - to) * (1 - t);

    // 每行要画的东西:{ c(列,可带小数), draw() }
    const lines = Array.from({ length: rows }, () => []);
    map.forEach((row, r) => row.forEach((ch, c) => {
      if (ch === '#') {
        lines[r].push({ c, draw: () => drawCubeAt(ctx, atlas, null, 'W', (r * 3 + c) % 2, ox + c * C, oy + r * C) });
      } else if (ch === '$' || ch === '*') {
        let gx = c, gy = r;
        if (anim && t < 1 && c === anim.btx && r === anim.bty) {
          gx = lerp(anim.bfx, anim.btx);
          gy = lerp(anim.bfy, anim.bty);
        }
        let scale = 1;
        if (this._landPulse && this._landPulse.x === c && this._landPulse.y === r) {
          const pt = (now - this._landPulse.at) / LAND_MS;
          if (pt >= 0 && pt < 1) scale = 1 + Math.sin(pt * Math.PI) * 0.1;
          else if (pt >= 1) this._landPulse = null;
        }
        const done = ch === '*';
        lines[r].push({ c: gx, draw: () => {
          const bx = ox + gx * C;
          const by = oy + gy * C;
          if (done && this._winAt) {
            const a = 0.18 + 0.16 * Math.abs(Math.sin((now - this._winAt) / 180));
            const glow = ctx.createRadialGradient(bx - h + C / 2, by - h + C / 2, C * 0.2, bx - h + C / 2, by - h + C / 2, C * 0.85);
            glow.addColorStop(0, `rgba(255, 210, 100, ${a})`);
            glow.addColorStop(1, 'rgba(255, 210, 100, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(bx - h - C * 0.4, by - h - C * 0.4, C * 1.8, C * 1.8);
          }
          drawCubeAt(ctx, atlas, null, done ? 'D' : 'B', (r + c) % 2, bx, by, 1, scale);
        } });
      }
    }));
    let pgx = this._px, pgy = this._py;
    if (anim && t < 1) {
      pgx = lerp(anim.fx, anim.tx);
      pgy = lerp(anim.fy, anim.ty);
    }
    lines[this._py].push({ c: pgx, draw: () => {
      const x = ox + pgx * C;
      const y = oy + pgy * C;
      // Clawd 站在地板上:脚下一圈影子,身体和木块顶面差不多高
      ctx.save();
      ctx.translate(x + C * 0.48, y + C * 0.8);
      ctx.scale(1, 0.35);
      ctx.fillStyle = 'rgba(12, 5, 0, 0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, C * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this._drawPlayer(ctx, x - h * 0.5, y - h * 0.6, C, now);
    } });

    lines.forEach(items => {
      items.sort((a, b) => a.c - b.c);
      items.forEach(it => it.draw());
    });
  },

  // ── 墙（砖纹 + 立体棱边）──
  _drawWall(ctx, x, y, C, r, c) {
    ctx.fillStyle = (r + c) % 2 === 0 ? C_WALL_A : C_WALL_B;
    ctx.fillRect(x, y, C, C);
    // 砖缝：上下两层砖，错缝排列
    ctx.fillStyle = C_MORTAR;
    const mid = Math.round(C / 2);
    ctx.fillRect(x, y + mid - 1, C, 2);
    if ((r + c) % 2 === 0) {
      ctx.fillRect(x + Math.round(C / 2) - 1, y, 2, mid);
      ctx.fillRect(x + Math.round(C / 4) - 1, y + mid, 2, C - mid);
      ctx.fillRect(x + Math.round(C * 3 / 4) - 1, y + mid, 2, C - mid);
    } else {
      ctx.fillRect(x + Math.round(C / 4) - 1, y, 2, mid);
      ctx.fillRect(x + Math.round(C * 3 / 4) - 1, y, 2, mid);
      ctx.fillRect(x + Math.round(C / 2) - 1, y + mid, 2, C - mid);
    }
    // 左上亮棱 / 右下暗棱
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y, C, 2);
    ctx.fillRect(x, y, 2, C);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + C - 2, y, 2, C);
    ctx.fillRect(x, y + C - 2, C, 2);
  },

  // ── 地板（棋盘格双色）──
  _drawFloor(ctx, x, y, C, r, c) {
    ctx.fillStyle = (r + c) % 2 === 0 ? C_FLOOR_A : C_FLOOR_B;
    ctx.fillRect(x, y, C, C);
  },

  // ── 目标点（呼吸发光圆点；箱子压住时只留微光）──
  _drawTarget(ctx, x, y, C, now, covered) {
    const cx = x + C / 2;
    const cy = y + C / 2;
    const pulse = 0.5 + Math.sin(now / 450) * 0.5;   // 0~1 呼吸
    if (covered) {
      ctx.fillStyle = 'rgba(245,200,66,0.10)';
      ctx.fillRect(x, y, C, C);
      return;
    }
    // 外圈光晕
    ctx.fillStyle = `rgba(92,135,201,${0.10 + pulse * 0.12})`;
    ctx.beginPath();
    ctx.arc(cx, cy, C * 0.34, 0, Math.PI * 2);
    ctx.fill();
    // 圆环
    ctx.strokeStyle = C_TARGET;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, C * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    // 中心亮点
    ctx.fillStyle = `rgba(140,180,235,${0.35 + pulse * 0.5})`;
    ctx.beginPath();
    ctx.arc(cx, cy, C * (0.06 + pulse * 0.03), 0, Math.PI * 2);
    ctx.fill();
  },

  // ── 箱子（木板条纹 + 角钉；到位换金色打勾）──
  _drawBox(ctx, x, y, C, onTarget, now, scale) {
    const pad = Math.max(3, Math.round(C * 0.07));
    let bw = C - pad * 2;
    let bx = x + pad, by = y + pad;
    if (scale !== 1) {
      const grow = (bw * (scale - 1)) / 2;
      bx -= grow; by -= grow; bw += grow * 2;
    }

    if (onTarget) {
      // 通关时全体金箱脉动光晕
      if (this._winAt) {
        const glow = 0.10 + 0.10 * Math.abs(Math.sin((now - this._winAt) / 180));
        ctx.fillStyle = `rgba(245,200,66,${glow})`;
        ctx.fillRect(x - 4, y - 4, C + 8, C + 8);
      }
      ctx.fillStyle = C_DONE;
      ctx.fillRect(bx, by, bw, bw);
      ctx.fillStyle = C_DONE_D;
      const f = Math.max(2, Math.round(bw * 0.09));
      ctx.fillRect(bx, by, bw, f);
      ctx.fillRect(bx, by, f, bw);
      ctx.fillRect(bx + bw - f, by, f, bw);
      ctx.fillRect(bx, by + bw - f, bw, f);
      // 打勾
      ctx.strokeStyle = '#7A5B12';
      ctx.lineWidth = Math.max(2, Math.round(bw * 0.1));
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.26, by + bw * 0.52);
      ctx.lineTo(bx + bw * 0.44, by + bw * 0.70);
      ctx.lineTo(bx + bw * 0.76, by + bw * 0.32);
      ctx.stroke();
    } else {
      ctx.fillStyle = C_BOX;
      ctx.fillRect(bx, by, bw, bw);
      // 三条木板 + 顶部受光
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(bx, by + Math.round(bw / 3) - 1, bw, 2);
      ctx.fillRect(bx, by + Math.round(bw * 2 / 3) - 1, bw, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fillRect(bx, by, bw, Math.max(2, Math.round(bw * 0.08)));
      // 外框
      ctx.fillStyle = C_BOX_D;
      const f = Math.max(2, Math.round(bw * 0.08));
      ctx.fillRect(bx, by, f, bw);
      ctx.fillRect(bx + bw - f, by, f, bw);
      // 四角铆钉
      ctx.fillStyle = C_BOX_S;
      const s = Math.max(2, Math.round(bw * 0.09));
      const o = f + 1;
      ctx.fillRect(bx + o, by + o, s, s);
      ctx.fillRect(bx + bw - o - s, by + o, s, s);
      ctx.fillRect(bx + o, by + bw - o - s, s, s);
      ctx.fillRect(bx + bw - o - s, by + bw - o - s, s, s);
    }
  },

  // ── 玩家（共享 Clawd 造型，带眨眼）──
  _drawPlayer(ctx, x, y, C, now) {
    let closed = false;
    if (now >= this._blinkAt) {
      if (now > this._blinkAt + 160) {
        this._blinkAt = now + 3000 + Math.random() * 1500;
      } else {
        closed = true;
      }
    }
    const ps = C / 28;
    drawClawd(ctx, x + (C - GRID_COLS * ps) / 2, y + (C - GRID_ROWS * ps) / 2, ps, { closed });
  },

  // ─── 音频:木头音效(utils/wood-sfx.js),不支持 WebAudio 时静默 ───
  _initAudio() {
    try {
      this._ac = wx.createWebAudioContext();
    } catch (e) {
      this._ac = null;
    }
    this._sfxPlayer = this._ac ? createWoodPlayer(this._ac, ['step', 'push', 'ding', 'undo', 'win']) : null;
  },

  _sfx(name) {
    if (this._sfxPlayer) this._sfxPlayer.play(name);
  },

  _sfxStep() { this._sfx('step'); },   // 走一步:木地板轻响
  _sfxPush() { this._sfx('push'); },   // 推箱子:木箱蹭过地板
  _sfxDing() { this._sfx('ding'); },   // 推到位:木琴"叮"
  _sfxUndo() { this._sfx('undo'); },
  _sfxWin()  { this._sfx('win'); },
});
