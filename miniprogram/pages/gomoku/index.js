// 棋盘用 Canvas 绘制(utils/gomoku-board.js),人机对战用 utils/gomoku-ai.js
const { BoardRenderer, LETTERS } = require('../../utils/gomoku-board');
const { chooseMove, explainMove } = require('../../utils/gomoku-ai');

function compactLayout() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
  return info.windowHeight < info.windowWidth * 1.72;
}

function position(row, col) {
  return LETTERS[col] + (15 - row);
}

const PREF_KEY = 'gomoku_prefs';        // { confirm, numbers }
const RECORD_KEY = 'gomoku_ai_record';  // { easy: { w, l }, medium, hard }
const HINTS_PER_GAME = 3;
const DIFF_LABELS = { easy: '简单', medium: '普通', hard: '困难' };
// 电脑"思考"的最短展示时间(毫秒);困难档的搜索本身就要几百毫秒
const THINK_MS = { easy: [350, 750], medium: [450, 950], hard: [250, 500] };

Page({
  data: {
    board: [],
    currentPlayer: 'black',
    winner: null,
    boardSize: 15,
    mode: 'local', // local or online
    roomId: null,
    myColor: null, // black or white
    myOpenid: null,
    roomInfo: null,
    roomName: '',
    inviteJoin: false,
    roomError: false,
    userInfo: null,
    blackName: '玩家1',
    whiteName: '玩家2',
    moveHistory: [],
    canPlay: false,
    canUndo: false,
    myUndoCount: 0,
    undoLimit: 3,
    undoLeft: 0,
    isUndoWaiting: false,
    isRestartWaiting: false,
    isFlipping: false,
    hasClosedRoom: false,
    isAiMode: false,
    aiDifficulty: 'medium',
    lastMoveKey: '',
    winCellSet: {},
    showResult: false,
    resultTitle: '',
    resultSub: '',
    // 落子确认 / 手数显示(本地偏好)
    confirmMode: false,
    showNumbers: false,
    ghostTip: '',
    ghostLabel: '',        // 有预落子时的坐标(如 'H8'),显示大号"落子"按钮
    // 提示(本地 / 人机)
    hintLeft: HINTS_PER_GAME,
    // 复盘
    canReview: false,
    reviewMode: false,
    reviewStep: 0,
    reviewTotal: 0,
    playingBack: false,
    compact: false,
    settingsOpen: false,
    sound: true,
    haptic: true,
    moveCount: 0,
    activeSide: 'black',
    lastNotation: '',
    turnText: '黑棋先行',
    status: ''
  },

  onLoad(options) {
    const { roomId, mode, roomName, invite, ai, difficulty } = options;
    const decodedRoomName = roomName ? decodeURIComponent(roomName) : '';

    // 所有 setData 之后顺手重绘棋盘:棋盘状态散落在十几处 setData 里,
    // 统一在这里接管,不用每个调用点都记得刷新 canvas
    const rawSetData = this.setData;
    this._rawSetData = rawSetData;
    this.setData = (patch, cb) => {
      if (this._disposed) return;
      rawSetData.call(this, patch, cb);
      this.renderBoard();
    };
    this._clearSelection();
    this.setData({ compact: compactLayout() });
    this.loadPrefs();
    this.initAudio();
    this.pendingMove = null;
    this.isUndoModalOpen = false;
    this.isRestartModalOpen = false;
    this.lastRestartPromptKey = null;
    this.lastWinnerNotice = null;
    this.handledFlipAt = null;

    if (mode === 'online' && roomId) {
      this.setData({
        mode: 'online',
        roomId,
        roomName: decodedRoomName,
        inviteJoin: invite === '1'
      }, () => {
        if (decodedRoomName) {
          wx.setNavigationBarTitle({ title: `房间：${decodedRoomName}` });
        }
        this.initOnlineGame();
      });
    } else {
      wx.setNavigationBarTitle({ title: ai === '1' ? '人机对战 · ' + (DIFF_LABELS[difficulty] || '普通') : '同屏双人' });
      this.setData({
        isAiMode: ai === '1',
        aiDifficulty: DIFF_LABELS[difficulty] ? difficulty : 'medium'
      }, () => {
        this.initLocalGame();
      });
    }
  },

  onReady() {
    this._mountBoard();
  },

  onResize() {
    this.onBoardTouchCancel();
    this.setData({ compact: compactLayout() }, () => this._mountBoard());
  },

  _mountBoard() {
    wx.createSelectorQuery().in(this)
      .select('#board-canvas')
      .fields({ node: true, size: true, rect: true })
      .exec(res => {
        const info = res && res[0];
        if (this._disposed || !info || !info.node || !info.width) return;
        if (this._renderer) this._renderer.stop();
        const system = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const dpr = Math.min(system.pixelRatio || 2, 3);
        const canvas = info.node;
        canvas.width = Math.round(info.width * dpr);
        canvas.height = Math.round(info.height * dpr);
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        this._boardRect = { left: info.left, top: info.top };
        this._renderer = new BoardRenderer(canvas, ctx, info.width, {
          dpr,
          createCanvas: (w, h) => wx.createOffscreenCanvas({ type: '2d', width: w, height: h }),
        });
        this.renderBoard();
      });
  },

  onUnload() {
    this._disposed = true;
    this._stopPlayback();
    this._clearSelection();
    clearTimeout(this._aiTimer);
    clearTimeout(this._flipTimer);
    this.isPageActive = false;
    if (this._renderer) this._renderer.stop();
    this.clearWatchRetry();
    this.stopRoomWatch();
    this.stopRoomPolling();
    if (this.data.isUndoWaiting || this.data.isRestartWaiting) {
      wx.hideLoading();
      this.setData({ isUndoWaiting: false, isRestartWaiting: false });
    }
    this.stopUndoPolling();
    if (this.audioContext) {
      this.audioContext.destroy();
      this.audioContext = null;
    }
    if (this.opponentAudioContext) {
      this.opponentAudioContext.destroy();
      this.opponentAudioContext = null;
    }
    // 页面卸载时不自动删除房间，保留房间供其他玩家使用
  },

  onShow() {
    this.isPageActive = true;
    if (this._renderer) this.renderBoard();
    if (this.data.isAiMode && this.data.currentPlayer === 'white' && !this.data.winner) this.scheduleAi();
    if (this.hasRoomReady && this.data.mode === 'online' && this.data.roomId && !this.data.hasClosedRoom) {
      this.startRoomWatch();
      this.startRoomPolling();
      this.pollRoomInfo();
      if (this.data.isUndoWaiting) {
        this.startUndoPolling();
      }
    }
  },

  onHide() {
    this.isPageActive = false;
    this._stopPlayback();
    this.onBoardTouchCancel();
    clearTimeout(this._aiTimer);
    if (this._renderer) this._renderer.stop();
    this.clearWatchRetry();
    this.stopRoomWatch();
    this.stopRoomPolling();
    if (this.data.isUndoWaiting || this.data.isRestartWaiting) {
      wx.hideLoading();
      this.setData({ isUndoWaiting: false, isRestartWaiting: false });
    }
    this.stopUndoPolling();
    // 页面隐藏时不自动删除房间，保留房间供其他玩家使用
  },

  _clearSelection() {
    clearTimeout(this._loupeTimer);
    this._aim = null;
    this._ghost = null;
    this._hint = null;
  },

  initLocalGame() {
    clearTimeout(this._aiTimer);
    this._stopPlayback();
    this._clearSelection();
    const boardSize = this.data.boardSize;
    const board = Array(boardSize).fill(null).map(() => Array(boardSize).fill(''));
    const isAiMode = this.data.isAiMode;
    this.setData({
      board,
      currentPlayer: 'black',
      winner: null,
      canPlay: true,
      blackName: isAiMode ? '玩家' : '玩家1',
      whiteName: isAiMode ? '电脑' : '玩家2',
      moveHistory: [],
      canUndo: false,
      myUndoCount: 0,
      undoLeft: this.data.undoLimit,
      isUndoWaiting: false,
      showResult: false,
      lastMoveKey: '',
      winCellSet: {},
      ghostTip: '',
      hintLeft: HINTS_PER_GAME,
      canReview: false,
      reviewMode: false
    });
    this.lastWinnerNotice = null;
  },

  async initOnlineGame() {
    if (this._joining) return;
    this._joining = true;
    this.setData({ roomError: false });
    try {
      wx.showLoading({ title: '加载游戏...' });

      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'getRoomInfo',
          roomId: this.data.roomId
        }
      });

      if (result.result && result.result.success) {
        const room = result.result.room;

        const openidResult = await wx.cloud.callFunction({
          name: 'quickstartFunctions',
          data: { type: 'getOpenId' }
        });
        const myOpenid = openidResult && openidResult.result && openidResult.result.openid;
        if (!myOpenid || this._disposed) throw new Error('无法确认玩家身份');
        const myColor = room.blackPlayer === myOpenid ? 'black' : (room.whitePlayer === myOpenid ? 'white' : null);
        const last = room.moveHistory && room.moveHistory[room.moveHistory.length - 1];
        const canPlay = !!myColor && room.currentPlayer === myColor && room.status === 'playing';

        const undoState = this.getOnlineUndoState(room, myColor);
        this.setData({
          roomInfo: room,
          roomName: room.name || this.data.roomName,
          board: room.board,
          lastMoveKey: last ? last.row + '-' + last.col : '',
          currentPlayer: room.currentPlayer,
          winner: room.winner,
          myColor,
          myOpenid,
          blackName: room.creatorInfo && room.creatorInfo.nickName ? room.creatorInfo.nickName : '玩家1',
          whiteName: room.whitePlayerInfo && room.whitePlayerInfo.nickName ? room.whitePlayerInfo.nickName : '等待加入...',
          canPlay,
          status: room.status,
          canUndo: undoState.canUndo,
          myUndoCount: undoState.myUndoCount,
          undoLeft: undoState.undoLeft
        });
        this.hasRoomReady = true;
        if (room.winner) this.notifyWinner(room.winner);
        if (room.name) {
          wx.setNavigationBarTitle({ title: `房间：${room.name}` });
        }

        // 进房时若本局已被掀翻，标记为已处理，避免回放旧的掀桌动画
        if (room.lastActionType === 'flip' && room.flippedAt) {
          this.handledFlipAt = String(new Date(room.flippedAt).getTime());
          this.setData({ showResult: true, resultTitle: '本局作废', resultSub: '棋盘已被掀翻', canPlay: false });
        }

        this.handlePendingUndo(room);

        if (this.data.inviteJoin) {
          await this.tryJoinRoomFromInvite(room, myOpenid);
        }

        this.startRoomWatch();
        this.startRoomPolling();
      } else {
        this.setData({ roomError: true });
        wx.showToast({
          title: (result && result.result && result.result.errMsg) || '加载游戏失败',
          icon: 'none'
        });
      }
    } catch (e) {
      this.setData({ roomError: true });
      console.error('初始化在线游戏失败', e);
      wx.showToast({
        title: '网络错误',
        icon: 'none'
      });
    } finally {
      this._joining = false;
      wx.hideLoading();
    }
  },

  // ── 棋盘绘制 ────────────────────────────────────────────
  // 当前对局的落子顺序(本地用自己的记录,联机以服务器为准)
  getHistory() {
    if (this.data.mode === 'online') {
      const room = this.data.roomInfo;
      const history = room && Array.isArray(room.moveHistory) ? room.moveHistory : [];
      // 等待房间监听返回时，手数、复盘和棋盘使用同一份乐观落子。
      return this.pendingMove ? history.concat(this.pendingMove) : history;
    }
    return this.data.moveHistory || [];
  },

  _syncTable(moves) {
    const d = this.data;
    const last = moves[moves.length - 1];
    const side = d.currentPlayer;
    let activeSide = side;
    let turnText = side === 'black' ? (last ? '黑棋落子' : '黑棋先行') : '白棋落子';
    if (d.reviewMode) {
      turnText = '棋局复盘';
      activeSide = last ? last.player : '';
    } else if (d.winner || d.showResult) {
      activeSide = d.winner || '';
      turnText = d.winner === 'black' ? '黑棋胜' : d.winner === 'white' ? '白棋胜' : '对局结束';
    } else if (d.mode === 'online') {
      if (d.roomError) { turnText = '连接失败'; activeSide = ''; }
      else if (d.status === 'waiting') { turnText = '等待好友'; activeSide = ''; }
      else if (!d.myColor) { turnText = d.status === 'playing' ? '观战中' : '连接中'; }
      else turnText = d.canPlay ? '轮到你了' : '对方回合';
    } else if (d.isAiMode) {
      turnText = side === 'black' ? '你的回合' : '电脑思考中';
    }
    const patch = {
      turnText, activeSide, moveCount: moves.length,
      lastNotation: last ? (last.player === 'black' ? '黑 ' : '白 ') + position(last.row, last.col) : '',
      ghostLabel: this._ghost && !d.reviewMode ? position(this._ghost.r, this._ghost.c) : ''
    };
    if (Object.keys(patch).some(k => patch[k] !== d[k])) this._rawSetData.call(this, patch);
  },

  renderBoard() {
    const renderer = this._renderer;
    if (!renderer || this._disposed || this.isPageActive === false) return;
    const d = this.data;
    const history = this.getHistory();
    const size = d.boardSize;

    let board = d.board;
    let lastKey = d.lastMoveKey;
    let winCells = Object.keys(d.winCellSet || {});
    let moves = history;
    if (d.reviewMode) {
      // 复盘:按手数重建棋盘
      moves = history.slice(0, d.reviewStep);
      board = Array.from({ length: size }, () => Array(size).fill(''));
      moves.forEach(m => { board[m.row][m.col] = m.player; });
      const last = moves[moves.length - 1];
      lastKey = last ? `${last.row}-${last.col}` : '';
      if (d.reviewStep < d.reviewTotal) winCells = [];
    }
    if (!Array.isArray(board) || board.length !== size) {
      this._syncTable(moves);
      return;
    }

    let numbers = null;
    if (d.showNumbers || d.reviewMode) {
      numbers = {};
      moves.forEach((m, i) => { numbers[`${m.row}-${m.col}`] = i + 1; });
    }
    // 预落子点被占了(比如对手先下到那里)就作废
    if (this._ghost && board[this._ghost.r] && board[this._ghost.r][this._ghost.c]) this._ghost = null;
    if (this._hint && board[this._hint.r] && board[this._hint.r][this._hint.c]) this._hint = null;
    if (!this._canAim() && !d.settingsOpen) this._clearSelection();
    this._syncTable(moves);

    renderer.setState({
      board,
      lastKey,
      winCells,
      numbers,
      ghost: d.reviewMode ? null : this._ghost,
      aim: d.reviewMode ? null : this._aim,
      hint: d.reviewMode ? null : this._hint,
      dim: d.mode === 'online' && d.roomInfo && d.roomInfo.status === 'waiting',
      noAnim: d.reviewMode,
      still: d.reviewMode || d.showResult || d.settingsOpen,
    });
  },

  // ── 触摸:按住拖动瞄准,松手落子 / 预落子 ──────────────────
  // 手指会挡住小小的交叉点,所以按住时画十字引导线,按住超过 140ms 或拖动后
  // 在手指上方弹出 2 倍放大镜;每换一个交叉点轻震一下。
  _touchPoint(e, list) {
    const t = e[list] && e[list][0];
    if (!t) return null;
    let x = t.x;
    let y = t.y;
    // canvas 触摸事件一般带相对 canvas 的 x/y;没有就用 clientX 减去 canvas 位置
    if (typeof x !== 'number' && this._boardRect) {
      x = t.clientX - this._boardRect.left;
      y = t.clientY - this._boardRect.top;
    }
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  },

  // 只接受始于当前回合的单指操作。
  _canAim() {
    const d = this.data;
    if (d.winner || d.reviewMode || d.isFlipping || d.settingsOpen || d.showResult || d.isUndoWaiting || d.isRestartWaiting) return false;
    if (d.mode === 'online' && (!d.canPlay || !d.myColor || d.roomError)) return false;
    if (d.isAiMode && d.currentPlayer === 'white') return false;
    return true;
  },

  _redrawAim() {
    if (this._renderer) this._renderer.setState({ aim: this._aim });
  },

  onBoardTouchStart(e) {
    if (e.touches.length !== 1) { this.onBoardTouchCancel(); return; }
    const p = this._touchPoint(e, 'touches');
    if (!p || !this._renderer || !this._canAim()) {
      this._aim = null;
      return;
    }
    const cell = this._renderer.hitTest(p.x, p.y);
    if (!cell) return;
    this._aimStart = { x: p.x, y: p.y };
    this._aimDragged = false;
    this._aim = { r: cell.r, c: cell.c, color: this.data.currentPlayer, touch: null, at: p };
    clearTimeout(this._loupeTimer);
    this._loupeTimer = setTimeout(() => {
      if (this._aim && !this._aim.outside) {
        this._aim.touch = this._aim.at;
        this._redrawAim();
      }
    }, 140);
    this._redrawAim();
  },

  onBoardTouchMove(e) {
    if (!this._aim || e.touches.length !== 1) return;
    const p = this._touchPoint(e, 'touches');
    if (!p) return;
    const dx = p.x - this._aimStart.x;
    const dy = p.y - this._aimStart.y;
    if (!this._aimDragged && dx * dx + dy * dy > 64) this._aimDragged = true;
    const cell = this._renderer.hitTest(p.x, p.y);
    this._aim.outside = !cell;
    if (!cell) {
      if (this._renderer) this._renderer.setState({ aim: null });
      return;
    }
    if (cell.r !== this._aim.r || cell.c !== this._aim.c) {
      this.vibrate('light');
    }
    this._aim.r = cell.r;
    this._aim.c = cell.c;
    this._aim.at = p;
    if (this._aimDragged) this._aim.touch = p;
    this._redrawAim();
  },

  onBoardTouchEnd(e) {
    clearTimeout(this._loupeTimer);
    const aim = this._aim;
    this._aim = null;
    if (!aim) return;
    this._redrawAim();
    if (!this._canAim() || this.data.currentPlayer !== aim.color) return;
    const p = this._touchPoint(e, 'changedTouches') || aim.at;
    const cell = this._renderer.hitTest(p.x, p.y);
    if (!cell || aim.outside) return;
    const board = this.data.board;
    if (!board[cell.r] || board[cell.r][cell.c] !== '') {
      wx.showToast({ title: '这里已有棋子', icon: 'none', duration: 800 });
      return;
    }
    // 落子确认模式下:拖着瞄准后松手停在预落子上,只是"再看一眼",不直接落子
    const g = this._ghost;
    const sameAsGhost = g && g.r === cell.r && g.c === cell.c;
    if (this.data.confirmMode && sameAsGhost && this._aimDragged) return;
    this.onCellTap(cell.r, cell.c);
  },

  onBoardTouchCancel() {
    clearTimeout(this._loupeTimer);
    this._aim = null;
    this._redrawAim();
  },

  // 大号"落子"按钮:确认预落子
  onGhostConfirm() {
    const g = this._ghost;
    if (g && this._canAim() && g.color === this.data.currentPlayer) this.onCellTap(g.r, g.c);
  },

  onGhostCancel() {
    this._clearSelection();
    this.setData({ ghostTip: '' });
  },

  // ── 偏好:落子确认 / 手数 ─────────────────────────────────
  loadPrefs() {
    let prefs = {};
    try { prefs = wx.getStorageSync(PREF_KEY) || {}; } catch (e) {}
    this.setData({
      confirmMode: prefs.confirm === true,
      showNumbers: !!prefs.numbers,
      sound: prefs.sound !== false,
      haptic: prefs.haptic !== false
    });
  },

  savePrefs() {
    try {
      wx.setStorageSync(PREF_KEY, { confirm: this.data.confirmMode, numbers: this.data.showNumbers, sound: this.data.sound, haptic: this.data.haptic });
    } catch (e) {}
  },

  noop() {},

  onSettings() {
    this.onBoardTouchCancel();
    this._stopPlayback();
    this.setData({ settingsOpen: !this.data.settingsOpen });
  },

  onPreference(e) {
    const key = e.currentTarget.dataset.key;
    if (key !== 'sound' && key !== 'haptic') return;
    this.setData({ [key]: !this.data[key] });
    this.savePrefs();
    if (key === 'sound' && this.data.sound) this.playPlaceSound();
    if (key === 'haptic') this.vibrate('light');
  },

  vibrate(type) {
    if (!this.data.haptic || !wx.vibrateShort) return;
    try { wx.vibrateShort({ type, fail: this.noop }); } catch (e) {}
  },

  onToggleConfirm() {
    this._clearSelection();
    this.setData({ confirmMode: !this.data.confirmMode, ghostTip: '' });
    this.savePrefs();
  },

  onToggleNumbers() {
    this.setData({ showNumbers: !this.data.showNumbers });
    this.savePrefs();
  },

  // ── 提示(本地 / 人机):用困难档 AI 替当前一方想一步 ─────────
  onHint() {
    const d = this.data;
    if (d.mode === 'online' || !this._canAim() || this._hint) return;
    if (d.isAiMode && d.currentPlayer === 'white') return;
    if (d.hintLeft <= 0) {
      wx.showToast({ title: '本局提示已用完', icon: 'none' });
      return;
    }
    const move = chooseMove(d.board, d.currentPlayer, 'hard', { budgetMs: 170 });
    if (!move) return;
    this._hint = { r: move.r, c: move.c };
    this._ghost = null;
    const reason = explainMove(d.board, d.currentPlayer, move);
    this.setData({ hintLeft: d.hintLeft - 1, ghostTip: position(move.r, move.c) + ' · ' + reason });
  },

  onUseHint() {
    if (!this._hint || !this._canAim()) return;
    if (!this.data.confirmMode) {
      this.onCellTap(this._hint.r, this._hint.c);
      return;
    }
    this._ghost = { ...this._hint, color: this.data.currentPlayer };
    this._hint = null;
    this.setData({ ghostTip: '' });
  },

  // ── 复盘 ────────────────────────────────────────────────
  onReview() {
    const total = this.getHistory().length;
    if (!total) return;
    this._ghost = null;
    this._hint = null;
    this.setData({ showResult: false, reviewMode: true, reviewTotal: total, reviewStep: total, ghostTip: '' });
  },

  _stopPlayback() {
    clearInterval(this._playTimer);
    this._playTimer = null;
    if (this.data.playingBack) this.setData({ playingBack: false });
  },

  onPlayback() {
    const d = this.data;
    if (!d.reviewMode || !d.reviewTotal) return;
    if (d.playingBack) { this._stopPlayback(); return; }
    this.setData({ playingBack: true, reviewStep: d.reviewStep === d.reviewTotal ? 0 : d.reviewStep });
    this._playTimer = setInterval(() => {
      const { reviewStep, reviewTotal, reviewMode } = this.data;
      if (!reviewMode || reviewStep >= reviewTotal) { this._stopPlayback(); return; }
      this.setData({ reviewStep: reviewStep + 1 });
      this.playPlaceSound();
      if (reviewStep + 1 === reviewTotal) this._stopPlayback();
    }, 700);
  },

  onSeek(e) {
    this._stopPlayback();
    this.setData({ reviewStep: Math.max(0, Math.min(this.data.reviewTotal, Number(e.detail.value))) });
  },

  onReviewStep(e) {
    this._stopPlayback();
    const d = this.data;
    const act = e.currentTarget.dataset.act;
    let step = d.reviewStep;
    if (act === 'first') step = 0;
    else if (act === 'prev') step = Math.max(0, step - 1);
    else if (act === 'next') step = Math.min(d.reviewTotal, step + 1);
    else if (act === 'last') step = d.reviewTotal;
    if (step !== d.reviewStep) this.setData({ reviewStep: step });
  },

  onReviewExit() {
    this._stopPlayback();
    this.setData({ reviewMode: false, showResult: true });
  },

  // ── 人机战绩 ────────────────────────────────────────────
  recordAiResult(isWin) {
    const diff = this.data.aiDifficulty;
    let rec = {};
    try { rec = wx.getStorageSync(RECORD_KEY) || {}; } catch (e) {}
    const r = rec[diff] || { w: 0, l: 0 };
    if (isWin) r.w++; else r.l++;
    rec[diff] = r;
    try { wx.setStorageSync(RECORD_KEY, rec); } catch (e) {}
    return `对${DIFF_LABELS[diff] || ''}电脑 ${r.w} 胜 ${r.l} 负`;
  },

  // 胜利小旋律(Web Audio 合成,不支持时静默)
  playWinSound(isWin) {
    if (!this.data.sound || !this.isPageActive) return;
    try {
      const ac = wx.createWebAudioContext ? wx.createWebAudioContext() : null;
      if (!ac) return;
      const now = ac.currentTime;
      const notes = isWin ? [523, 659, 784, 1046] : [392, 330, 262];
      notes.forEach((f, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.connect(g);
        g.connect(ac.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.12);
        g.gain.setValueAtTime(0.22, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.3);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.32);
      });
      setTimeout(() => {
        try { ac.close(); } catch (e) {}
      }, 1400);
    } catch (e) {}
  },

  initAudio() {
    if (this.audioContext) return;
    const audioContext = wx.createInnerAudioContext();
    audioContext.src = '/assets/sounds/place.wav';
    audioContext.autoplay = false;
    audioContext.onError((err) => {
      console.error('音效播放失败', err);
    });
    this.audioContext = audioContext;

    const opponentAudioContext = wx.createInnerAudioContext();
    opponentAudioContext.src = '/assets/sounds/place-opponent.wav';
    opponentAudioContext.autoplay = false;
    opponentAudioContext.onError((err) => {
      console.error('对手音效播放失败', err);
    });
    this.opponentAudioContext = opponentAudioContext;
  },

  notifyWinner(winner) {
    if (!winner) return;
    const noticeKey = `${this.data.mode}:${this.data.roomId || 'local'}:${winner}`;
    if (this.lastWinnerNotice === noticeKey) return;
    this.lastWinnerNotice = noticeKey;

    const moveCount = this.getHistory().length;
    let sub = moveCount ? `共落子 ${moveCount} 步` : '';
    this._clearSelection();
    this.vibrate('medium');
    if (winner === 'draw') {
      this.setData({ showResult: true, resultTitle: '平局', resultSub: sub, canReview: moveCount > 0, ghostTip: '' });
      return;
    }

    // Highlight the winning 5 cells on the board
    const winCellKeys = this.findWinCells(this.data.board, winner);
    const winCellSet = {};
    winCellKeys.forEach(k => { winCellSet[k] = true; });
    this.setData({ winCellSet });

    let title, isWin;
    if (this.data.mode === 'online') {
      isWin = winner === this.data.myColor;
      title = isWin ? '你赢了！' : '对手获胜';
    } else if (this.data.isAiMode) {
      isWin = winner === 'black';
      title = isWin ? '你赢了！' : '电脑获胜';
      sub = `${sub} · ${this.recordAiResult(isWin)}`;
    } else {
      isWin = true;
      title = `${winner === 'black' ? this.data.blackName : this.data.whiteName} 获胜`;
    }
    this.playWinSound(isWin);

    this.setData({
      ghostTip: '', canReview: moveCount > 0, showResult: true, resultTitle: title,
      resultSub: sub
    });
  },

  findWinCells(board, winner) {
    const directions = [
      [[0, 1], [0, -1]],
      [[1, 0], [-1, 0]],
      [[1, 1], [-1, -1]],
      [[1, -1], [-1, 1]]
    ];
    const size = this.data.boardSize;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r][c] !== winner) continue;
        for (const dir of directions) {
          const cells = [{ r, c }];
          for (const [dx, dy] of dir) {
            let nr = r + dx, nc = c + dy;
            while (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr][nc] === winner) {
              cells.push({ r: nr, c: nc });
              nr += dx; nc += dy;
            }
          }
          if (cells.length >= 5) return cells.map(p => `${p.r}-${p.c}`);
        }
      }
    }
    return [];
  },

  onResultRestart() {
    if (this.data.mode === 'online') {
      if (!this.data.myColor) return;
      this.restartOnlineGame();
      return;
    }
    this.initLocalGame();
  },

  // 终局后同房间直接重开（不需要对方确认，对方通过同步自动进入新局）
  async restartOnlineGame() {
    try {
      wx.showLoading({ title: '开始新一局...', mask: true });
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'restartRoom',
          roomId: this.data.roomId
        }
      });
      wx.hideLoading();
      const res = result.result || {};
      if (res.success) {
        this.resetOnlineGameState(res.room);
        wx.showToast({ title: '新一局开始，黑棋先行', icon: 'none' });
      } else {
        wx.showToast({ title: res.errMsg || '重新开始失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '网络错误', icon: 'none' });
    }
  },

  // 对局进行中申请重开（需对方同意；若对方也已申请则直接重开）
  async requestRestartOnline() {
    if (this.data.isRestartWaiting) return;
    try {
      wx.showLoading({ title: '发送申请...' });
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'requestRestart',
          roomId: this.data.roomId
        }
      });
      wx.hideLoading();
      const res = result.result || {};
      if (!res.success) {
        wx.showToast({ title: res.errMsg || '申请失败', icon: 'none' });
        return;
      }
      if (res.restarted) {
        this.resetOnlineGameState(res.room);
        wx.showToast({ title: '新一局开始，黑棋先行', icon: 'none' });
        return;
      }
      this.setData({ isRestartWaiting: true });
      wx.showLoading({ title: '等待对方同意...' });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '网络错误', icon: 'none' });
    }
  },

  // 收到对方的重开申请 → 弹框确认
  handlePendingRestart(room) {
    const pending = room && room.pendingRestart;
    if (!pending || !pending.byOpenid || !this.data.myOpenid) {
      this.isRestartModalOpen = false;
      // 注意：不重置 lastRestartPromptKey——乱序到达的旧快照可能仍带着已处理
      // 的申请，重置后会再次弹框；新申请的时间戳不同，不影响后续弹出
      return;
    }
    if (this.isRestartModalOpen) return;
    if (pending.byOpenid === this.data.myOpenid) return;

    // key 用时间戳归一化：watch 推送里 at 是 Date 对象、轮询返回里是 ISO 字符串，
    // 直接拼字符串会导致同一申请生成两个 key，去重失效反复弹框
    const key = `${pending.byOpenid}-${pending.at ? new Date(pending.at).getTime() : ''}`;
    if (this.lastRestartPromptKey === key) return;
    this.lastRestartPromptKey = key;
    this.isRestartModalOpen = true;

    wx.showModal({
      title: '对方申请重新开始',
      content: '对方想在当前房间开始新的一局，是否同意？',
      confirmText: '同意',
      cancelText: '拒绝',
      success: async (res) => {
        try {
          wx.showLoading({ title: '处理中...' });
          const result = await wx.cloud.callFunction({
            name: 'quickstartFunctions',
            data: {
              type: 'respondRestart',
              roomId: this.data.roomId,
              approve: !!res.confirm
            }
          });
          wx.hideLoading();
          const r = result.result || {};
          if (!r.success) {
            wx.showToast({ title: r.errMsg || '处理失败', icon: 'none' });
            return;
          }
          if (r.restarted) {
            this.resetOnlineGameState(r.room);
            wx.showToast({ title: '新一局开始，黑棋先行', icon: 'none' });
          }
        } catch (e) {
          wx.hideLoading();
          wx.showToast({ title: '网络错误', icon: 'none' });
        }
      },
      complete: () => {
        this.isRestartModalOpen = false;
      }
    });
  },

  // 我在等待对方同意重开时，根据房间状态收敛等待中的 loading
  updateRestartLoading(room) {
    if (!this.data.isRestartWaiting) return;
    const pending = room && room.pendingRestart;
    const isMine = pending && pending.byOpenid === this.data.myOpenid;
    if (!isMine) {
      wx.hideLoading();
      this.setData({ isRestartWaiting: false });
      if (room && room.lastActionType === 'restartRejected') {
        wx.showToast({ title: '对方拒绝了重新开始', icon: 'none' });
      }
    }
  },

  resetOnlineGameState(room) {
    this._stopPlayback();
    this._clearSelection();
    clearTimeout(this._flipTimer);
    this.lastWinnerNotice = null;
    this.pendingMove = null;
    this.setData({
      roomInfo: room,
      board: room.board,
      isFlipping: false,
      ghostTip: '',
      currentPlayer: 'black',
      winner: null,
      status: 'playing',
      canPlay: this.data.myColor === 'black',
      showResult: false,
      lastMoveKey: '',
      winCellSet: {},
      canUndo: false,
      myUndoCount: 0,
      undoLeft: this.data.undoLimit,
      isUndoWaiting: false,
      isRestartWaiting: false,
      canReview: false,
      reviewMode: false
    });
    this.startRoomWatch();
    this.startRoomPolling();
  },

  backToHall() {
    if (getCurrentPages().length > 1) wx.navigateBack();
    else wx.redirectTo({ url: '/pages/online/index' });
  },

  onResultLeave() {
    this.setData({ showResult: false });
    if (this.data.mode === 'online') {
      this.closeRoom();
    }
    this.backToHall();
  },

  playPlaceSound() {
    if (!this.data.sound || !this.isPageActive || !this.audioContext) return;
    try {
      this.audioContext.stop();
      this.audioContext.play();
    } catch (e) {
      console.error('音效播放异常', e);
    }
  },

  playOpponentSound() {
    if (!this.data.sound || !this.isPageActive || !this.opponentAudioContext) return;
    try {
      this.opponentAudioContext.stop();
      this.opponentAudioContext.play();
    } catch (e) {
      console.error('对手音效播放异常', e);
    }
  },

  async handlePendingUndo(room) {
    const pending = room && room.pendingUndo;
    if (!pending || !pending.byOpenid || !this.data.myOpenid) {
      this.lastUndoPromptKey = null;
      this.isUndoModalOpen = false;
      return;
    }
    if (this.isUndoModalOpen) return;
    if (pending.byOpenid === this.data.myOpenid) return;

    const key = `${pending.byOpenid}-${pending.move && pending.move.row}-${pending.move && pending.move.col}-${pending.move && pending.move.player}`;
    if (this.lastUndoPromptKey === key) return;
    this.lastUndoPromptKey = key;
    this.isUndoModalOpen = true;

    wx.showModal({
      title: '对方请求悔棋',
      content: '是否同意对方悔棋？',
      confirmText: '同意',
      cancelText: '拒绝',
      success: async (res) => {
        try {
          wx.showLoading({ title: '处理中...' });
          const result = await wx.cloud.callFunction({
            name: 'quickstartFunctions',
            data: {
              type: 'respondUndo',
              roomId: this.data.roomId,
              approve: !!res.confirm
            }
          });
          wx.hideLoading();
          if (!result || !result.result || !result.result.success) {
            wx.showToast({
              title: (result && result.result && result.result.errMsg) || '处理失败',
              icon: 'none'
            });
          }
        } catch (e) {
          wx.hideLoading();
          wx.showToast({ title: '网络错误', icon: 'none' });
        }
      },
      complete: () => {
        this.isUndoModalOpen = false;
      }
    });
  },

  async ensureUserInfo() {
    if (this.data.userInfo) return this.data.userInfo;
    try {
      const userInfo = await wx.getUserProfile({
        desc: '用于游戏昵称和头像显示'
      });
      this.setData({ userInfo: userInfo.userInfo });
      return userInfo.userInfo;
    } catch (e) {
      return null;
    }
  },

  async tryJoinRoomFromInvite(room, myOpenid) {
    this.setData({ inviteJoin: false });
    if (!room || room.blackPlayer === myOpenid) return;
    if (room.status !== 'waiting' || room.whitePlayer) {
      wx.showToast({ title: '房间已开始或已满', icon: 'none' });
      return;
    }

    // wx.getUserProfile 只能在用户点击事件中调用，分享进房是页面加载流程，
    // 这里必然拿不到资料——不能因此放弃加入，改用默认昵称入座（云函数侧兜底'玩家2'）
    const userInfo = await this.ensureUserInfo();

    try {
      wx.showLoading({ title: '加入房间中...' });
      const joinResult = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'joinRoom',
          roomId: this.data.roomId,
          playerInfo: userInfo || {}
        }
      });
      wx.hideLoading();

      if (!joinResult.result || !joinResult.result.success) {
        wx.showToast({
          title: (joinResult.result && joinResult.result.errMsg) || '加入房间失败',
          icon: 'none'
        });
        return;
      }

      this.setData({ myColor: 'white' });
      wx.showToast({ title: '已加入房间，你执白棋', icon: 'none' });

      const refreshResult = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'getRoomInfo',
          roomId: this.data.roomId
        }
      });
      if (refreshResult.result && refreshResult.result.success) {
        this.applyRoomUpdate(refreshResult.result.room);
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '网络错误', icon: 'none' });
    }
  },

  onShareAppMessage() {
    const roomName = this.data.roomName ||
      (this.data.roomInfo && this.data.roomInfo.name) ||
      '联机房间';
    if (this.data.mode !== 'online' || !this.data.roomId) {
      return {
        title: '五子棋对战',
        path: '/pages/online/index'
      };
    }
    return {
      title: `加入房间：${roomName}`,
      path: `/pages/gomoku/index?roomId=${this.data.roomId}&mode=online&invite=1&roomName=${encodeURIComponent(roomName)}`
    };
  },

  startRoomWatch() {
    if (!this.isPageActive || this.roomWatcher || !this.data.roomId) return;
    const db = wx.cloud.database();
    this.clearWatchRetry();
    this.roomWatcher = db.collection('gameRooms')
      .where({ _id: this.data.roomId })
      .watch({
        onChange: (snapshot) => {
          const docs = snapshot.docs || [];
          if (!docs.length) {
            if (snapshot.type === 'init') {
              this.fallbackFetchRoom();
              return;
            }
            this._handleRoomClosed();
            return;
          }
          this.applyRoomUpdate(docs[0]);
        },
        onError: (err) => {
          console.error('房间监听失败', err);
          this.stopRoomWatch();
          if (!this.isPageActive) return;
          if (err && String(err).includes('CLOSED')) return;
          this.watchRetryTimer = setTimeout(() => {
            if (this.data.mode === 'online' && this.data.roomId) {
              this.startRoomWatch();
            }
          }, 2000);
        }
      });
  },

  stopRoomWatch() {
    if (this.roomWatcher) {
      this.roomWatcher.close();
      this.roomWatcher = null;
    }
  },

  startRoomPolling() {
    if (!this.isPageActive || this.roomPollTimer || !this.data.roomId) return;
    this.roomPollTimer = setInterval(() => {
      if (!this.isPageActive) return;
      this.pollRoomInfo();
    }, 2000);
  },

  stopRoomPolling() {
    if (this.roomPollTimer) {
      clearInterval(this.roomPollTimer);
      this.roomPollTimer = null;
    }
  },

  async pollRoomInfo() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'getRoomInfo',
          roomId: this.data.roomId
        }
      });
      if (result.result && result.result.success) {
        this.applyRoomUpdate(result.result.room);
        return;
      }
      const errMsg = result && result.result && result.result.errMsg ? String(result.result.errMsg) : '';
      if (errMsg.includes('Room not found')) {
        this._handleRoomClosed();
      }
    } catch (e) {
      // 轮询失败时不提示，避免频繁 toast
      console.error('轮询房间失败', e);
    }
  },

  clearWatchRetry() {
    if (this.watchRetryTimer) {
      clearTimeout(this.watchRetryTimer);
      this.watchRetryTimer = null;
    }
  },

  async fallbackFetchRoom() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'getRoomInfo',
          roomId: this.data.roomId
        }
      });
      if (result.result && result.result.success) {
        this.applyRoomUpdate(result.result.room);
      } else {
        const errMsg = result && result.result && result.result.errMsg ? String(result.result.errMsg) : '';
        if (errMsg.includes('Room not found')) {
          this._handleRoomClosed();
        }
      }
    } catch (e) {
      console.error('回退拉取房间失败', e);
    }
  },

  applyRoomUpdate(room) {
    if (!room || this._disposed || this.data.hasClosedRoom) return;
    const previous = this.data.roomInfo;
    if (previous && previous.lastActionAt && room.lastActionAt &&
        new Date(room.lastActionAt).getTime() < new Date(previous.lastActionAt).getTime()) return;
    const prevWinner = this.data.winner;
    const undoState = this.getOnlineUndoState(room, this.data.myColor);
    const pendingMove = this.pendingMove;
    const hasPendingMove = !!(pendingMove && typeof pendingMove.row === 'number');
    const serverHasPendingMove =
      hasPendingMove &&
      room &&
      room.board &&
      room.board[pendingMove.row] &&
      room.board[pendingMove.row][pendingMove.col] === pendingMove.player;

    if (hasPendingMove && !serverHasPendingMove && room.status === 'playing' && Date.now() - pendingMove.ts < 6000) {
      const partialUpdates = {
        roomInfo: room,
        roomName: room.name || this.data.roomName,
        canUndo: this.data.canUndo,
        myUndoCount: this.data.myUndoCount,
        undoLeft: this.data.undoLeft,
        blackName: room.creatorInfo && room.creatorInfo.nickName ? room.creatorInfo.nickName : '玩家1',
        whiteName: room.whitePlayerInfo && room.whitePlayerInfo.nickName ? room.whitePlayerInfo.nickName : '等待加入...'
      };
      if (room.name) {
        wx.setNavigationBarTitle({ title: `房间：${room.name}` });
      }
      this.setData(partialUpdates);
      this.handlePendingUndo(room);
      this.updateUndoLoading(room);
      this.handlePendingRestart(room);
      this.updateRestartLoading(room);
      return;
    }

    if (hasPendingMove) this.pendingMove = null;

    const canPlay = !!this.data.myColor && room.currentPlayer === this.data.myColor && room.status === 'playing';
    const updates = {
      roomInfo: room,
      roomName: room.name || this.data.roomName,
      currentPlayer: room.currentPlayer,
      winner: room.winner,
      status: room.status,
      canPlay,
      canUndo: undoState.canUndo,
      myUndoCount: undoState.myUndoCount,
      undoLeft: undoState.undoLeft,
      blackName: room.creatorInfo && room.creatorInfo.nickName ? room.creatorInfo.nickName : '玩家1',
      whiteName: room.whitePlayerInfo && room.whitePlayerInfo.nickName ? room.whitePlayerInfo.nickName : '等待加入...'
    };
    if (room.name) {
      wx.setNavigationBarTitle({ title: `房间：${room.name}` });
    }
    const currentBoard = this.data.board;
    const nextBoard = room.board;
    let hasBoardChange = false;
    if (Array.isArray(currentBoard) &&
        Array.isArray(nextBoard) &&
        currentBoard.length === nextBoard.length) {
      const changes = [];
      for (let r = 0; r < nextBoard.length; r++) {
        const nextRow = nextBoard[r] || [];
        const curRow = currentBoard[r] || [];
        for (let c = 0; c < nextRow.length; c++) {
          if (nextRow[c] !== curRow[c]) {
            changes.push({ r, c });
            if (changes.length > 3) break;
          }
        }
        if (changes.length > 3) break;
      }
      if (changes.length > 0 && changes.length <= 3) {
        hasBoardChange = true;
        changes.forEach(({ r, c }) => {
          updates[`board[${r}][${c}]`] = nextBoard[r][c];
        });
      } else if (changes.length > 3) {
        hasBoardChange = true;
        updates.board = nextBoard;
      }
    } else {
      hasBoardChange = true;
      updates.board = nextBoard;
    }
    // 最后一手标记以服务器 moveHistory 为准（棋盘 diff 无法区分落子/悔棋，
    // 也覆盖不了自己落子已乐观上屏、重进房间整盘替换等场景）
    const history = Array.isArray(room.moveHistory) ? room.moveHistory : [];
    const lastServerMove = history.length ? history[history.length - 1] : null;
    updates.lastMoveKey = lastServerMove ? `${lastServerMove.row}-${lastServerMove.col}` : '';

    // 同房间重开发生（终局后重开 winner 由有变无；对局中双方同意重开则手数清零）
    const prevHistoryLen = this.data.roomInfo && Array.isArray(this.data.roomInfo.moveHistory)
      ? this.data.roomInfo.moveHistory.length : 0;
    const isRematch = room.lastActionType === 'restart' && room.status === 'playing' &&
      ((prevWinner && !room.winner) || (prevHistoryLen > 0 && history.length === 0));
    if (isRematch) {
      this._stopPlayback();
      this._clearSelection();
      clearTimeout(this._flipTimer);
      updates.isFlipping = false;
      updates.ghostTip = '';
      this.lastWinnerNotice = null;
      this.pendingMove = null;
      updates.showResult = false;
      updates.reviewMode = false;
      updates.canReview = false;
      updates.winCellSet = {};
      updates.canUndo = false;
      updates.myUndoCount = 0;
      updates.undoLeft = this.data.undoLimit;
    }
    this.setData(updates);
    if (isRematch && this.hasRoomReady) {
      wx.showToast({ title: '新一局开始，黑棋先行', icon: 'none' });
    }

    // 掀桌同步：对方掀了桌，这边也播动画并展示"本局作废"
    const flipKey = room.lastActionType === 'flip' && room.flippedAt
      ? String(new Date(room.flippedAt).getTime()) : null;
    if (flipKey && this.handledFlipAt !== flipKey && this.hasRoomReady && !this.data.isFlipping) {
      this.handledFlipAt = flipKey;
      const byMe = room.flippedBy === this.data.myOpenid;
      this.playFlipAnimation(() => {
        this.setData({
          canPlay: false,
          showResult: true,
          resultTitle: '本局作废',
          resultSub: byMe ? '你掀翻了棋盘 ┻━┻' : '对方掀翻了棋盘 ┻━┻'
        });
      });
    }

    this.handlePendingUndo(room);
    this.updateUndoLoading(room);
    this.handlePendingRestart(room);
    this.updateRestartLoading(room);

    const shouldPlayRemoteSound =
      this.hasRoomReady &&
      this.data.myColor &&
      hasBoardChange &&
      room.status === 'playing' &&
      room.currentPlayer === this.data.myColor &&
      room.lastActionType !== 'undo' &&
      room.lastActionType !== 'restart';
    if (shouldPlayRemoteSound) {
      this.playOpponentSound();
    }

    // 终局后保持监听/轮询不停，双方任一方点"再来一局"另一方才能实时收到重开
    if (!prevWinner && room.winner) {
      this.notifyWinner(room.winner);
    }
  },

  async onCellTap(row, col) {
    if (!this._canAim()) return;
    const board = this.data.board;

    if (!board[row] || board[row][col] !== '') return;

    // 落子确认:第一下只放虚影,再点同一个点才真正落子(防手滑)
    if (this.data.confirmMode) {
      const g = this._ghost;
      if (!g || g.r !== row || g.c !== col) {
        this._ghost = { r: row, c: col, color: this.data.currentPlayer };
        this._hint = null;
        this.vibrate('light');
        this.setData({ ghostTip: '' });
        return;
      }
    }
    this._ghost = null;
    this._hint = null;
    this.vibrate('light');
    if (this.data.ghostTip) this.setData({ ghostTip: '' });

    if (this.data.mode === 'online') {
      await this.makeOnlineMove(row, col);
    } else {
      this.makeLocalMove(row, col);
    }
  },

  makeLocalMove(row, col) {
    const board = this.data.board.map(rowItem => [...rowItem]);
    const moveHistory = (this.data.moveHistory || []).slice();
    const player = this.data.currentPlayer;
    board[row][col] = player;
    moveHistory.push({ row, col, player });

    const canUndo = moveHistory.length > 0;
    this.setData({
      board,
      currentPlayer: player === 'black' ? 'white' : 'black',
      moveHistory,
      canUndo,
      lastMoveKey: `${row}-${col}`
    });
    if (this.data.isAiMode && player === 'white') this.playOpponentSound();
    else this.playPlaceSound();

    if (this.checkWinner(board, row, col)) {
      this.setData({ winner: board[row][col], canUndo: false });
      this.notifyWinner(board[row][col]);
      return;
    }

    // 平局检测：棋盘落满且无人获胜
    const isFull = board.every(r => r.every(cell => cell !== ''));
    if (isFull) {
      this.setData({ winner: 'draw', canUndo: false });
      this.notifyWinner('draw');
      return;
    }

    if (this.data.isAiMode && player === 'black') this.scheduleAi();
  },

  scheduleAi() {
    clearTimeout(this._aiTimer);
    const [min, max] = THINK_MS[this.data.aiDifficulty] || THINK_MS.medium;
    this._aiTimer = setTimeout(() => this.makeAiMove(), min + Math.random() * (max - min));
  },

  makeAiMove() {
    const { board, aiDifficulty, winner, currentPlayer } = this.data;
    if (!this.isPageActive || winner || currentPlayer !== 'white' || !this.data.isAiMode) return;
    const move = chooseMove(board, 'white', aiDifficulty, { budgetMs: 450 });
    if (move) this.makeLocalMove(move.r, move.c);
  },

  async makeOnlineMove(row, col) {
    const prevBoard = this.data.board.map(rowItem => [...rowItem]);
    const prevCurrentPlayer = this.data.currentPlayer;
    const prevWinner = this.data.winner;
    const prevCanPlay = this.data.canPlay;
    const prevCanUndo = this.data.canUndo;
    const prevLastMoveKey = this.data.lastMoveKey;
    const nextPlayer = prevCurrentPlayer === 'black' ? 'white' : 'black';
    const boardPath = `board[${row}][${col}]`;
    const pending = { row, col, player: prevCurrentPlayer, ts: Date.now() };
    this.pendingMove = pending;

    this.setData({
      [boardPath]: prevCurrentPlayer,
      currentPlayer: nextPlayer,
      canPlay: false,
      canUndo: false,
      lastMoveKey: `${row}-${col}`
    });
    this.playPlaceSound();

    try {
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'makeMove',
          roomId: this.data.roomId,
          row,
          col
        }
      });

      if (this.pendingMove !== pending) return;
      if (result && result.result && result.result.success) {
        this.setData({
          currentPlayer: result.result.currentPlayer,
          winner: result.result.winner,
          status: result.result.status
        });

        if (!prevWinner && result.result.winner) {
          this.notifyWinner(result.result.winner);
        }
      } else {
        this.pendingMove = null;
        this.setData({
          board: prevBoard,
          currentPlayer: prevCurrentPlayer,
          winner: prevWinner,
          canPlay: prevCanPlay,
          canUndo: prevCanUndo,
          lastMoveKey: prevLastMoveKey
        });
        wx.showToast({
          title: (result && result.result && result.result.errMsg) || '落子失败',
          icon: 'none'
        });
      }
    } catch (e) {
      if (this.pendingMove !== pending) return;
      console.error('在线落子失败', e);
      this.pendingMove = null;
      this.setData({
        board: prevBoard,
        currentPlayer: prevCurrentPlayer,
        winner: prevWinner,
        canPlay: prevCanPlay,
        canUndo: prevCanUndo,
        lastMoveKey: prevLastMoveKey
      });
      wx.showToast({
        title: '网络错误',
        icon: 'none'
      });
    }
  },

  checkWinner(board, row, col) {
    const directions = [
      [[0, 1], [0, -1]],   // 水平
      [[1, 0], [-1, 0]],   // 垂直
      [[1, 1], [-1, -1]],  // 对角线
      [[1, -1], [-1, 1]]   // 反对角线
    ];

    const color = board[row][col];

    for (const direction of directions) {
      let count = 1;

      for (const [dx, dy] of direction) {
        let newRow = row + dx;
        let newCol = col + dy;

        while (newRow >= 0 && newRow < this.data.boardSize &&
               newCol >= 0 && newCol < this.data.boardSize &&
               board[newRow][newCol] === color) {
          count++;
          newRow += dx;
          newCol += dy;
        }
      }

      if (count >= 5) return true;
    }

    return false;
  },

  // ── 掀翻棋盘 ──────────────────────────────────────────
  onFlipTable() {
    this.setData({ settingsOpen: false });
    if (this.data.isFlipping) return;
    if (this.data.winner) {
      wx.showToast({ title: '对局已结束', icon: 'none' });
      return;
    }
    if (this.data.mode === 'online') {
      const room = this.data.roomInfo;
      if (!room || room.status !== 'playing') {
        wx.showToast({ title: '对局未开始', icon: 'none' });
        return;
      }
    }
    wx.showModal({
      title: '掀翻棋盘',
      content: '(╯°□°)╯ 确定掀翻棋盘吗？本局作废、不计胜负',
      confirmText: '掀了！',
      cancelText: '冷静一下',
      success: (res) => {
        if (!res.confirm) return;
        if (this.data.mode === 'online') {
          this.flipOnline();
        } else {
          this.flipLocal();
        }
      }
    });
  },

  flipLocal() {
    // 立即锁定对局，防止 AI 在动画期间继续落子
    this.setData({ winner: 'flipped', canPlay: false, canUndo: false });
    this.playFlipAnimation(() => {
      this.setData({
        showResult: true,
        resultTitle: '本局作废',
        resultSub: '你掀翻了棋盘 ┻━┻'
      });
    });
  },

  async flipOnline() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'flipTable',
          roomId: this.data.roomId
        }
      });
      const res = result.result || {};
      if (!res.success) {
        wx.showToast({ title: res.errMsg || '掀桌失败', icon: 'none' });
        return;
      }
      // 先标记已处理，避免轮询/监听回来重复播动画
      if (res.room && res.room.flippedAt) {
        this.handledFlipAt = String(new Date(res.room.flippedAt).getTime());
      }
      if (res.room) {
        this.setData({ roomInfo: res.room, status: 'finished' });
      }
      this.playFlipAnimation(() => {
        this.setData({
          canPlay: false,
          showResult: true,
          resultTitle: '本局作废',
          resultSub: '你掀翻了棋盘 ┻━┻'
        });
      });
    } catch (e) {
      wx.showToast({ title: '网络错误', icon: 'none' });
    }
  },

  playFlipAnimation(done) {
    this.setData({ isFlipping: true });
    this._clearSelection();
    this.vibrate('heavy');
    if (this.data.sound) this.playFlipSound();
    clearTimeout(this._flipTimer);
    this._flipTimer = setTimeout(() => {
      this.setData({ isFlipping: false });
      if (done) done();
    }, 1150);
  },

  // 低频"哐当"两声（Web Audio 合成，不支持时静默降级）
  playFlipSound() {
    try {
      const ac = wx.createWebAudioContext ? wx.createWebAudioContext() : null;
      if (!ac) return;
      const now = ac.currentTime;
      [90, 55].forEach((f, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.connect(g);
        g.connect(ac.destination);
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, now + i * 0.09);
        osc.frequency.exponentialRampToValueAtTime(Math.max(28, f * 0.45), now + i * 0.09 + 0.26);
        g.gain.setValueAtTime(0.5, now + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.3);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.32);
      });
      this._flipAc = ac;
      setTimeout(() => {
        try { ac.close(); } catch (e) {}
        this._flipAc = null;
      }, 1500);
    } catch (e) {}
  },

  onRestart() {
    if (this.data.mode === 'online') {
      const room = this.data.roomInfo;
      if (!room || !room.whitePlayer) {
        wx.showToast({ title: '等待对方加入后才能重新开始', icon: 'none' });
        return;
      }
      // 终局后直接重开；对局进行中需对方同意才会重置
      if (room.status === 'finished' || this.data.winner) {
        this.restartOnlineGame();
        return;
      }
      wx.showModal({
        title: '重新开始',
        content: '对局进行中：将向对方发送重新开始申请，对方同意后开始新的一局',
        success: (res) => {
          if (res.confirm) {
            this.requestRestartOnline();
          }
        }
      });
      return;
    }

    wx.showModal({
      title: '重新开始',
      content: '确定要重新开始游戏吗？',
      success: (res) => {
        if (res.confirm) {
          this.initLocalGame();
        }
      }
    });
  },

  async onUndo() {
    if (this.data.winner || this.data.reviewMode || this.data.isFlipping || this.data.showResult) return;
    if (this.data.mode === 'online') {
      if (!this.data.roomId) return;
      if (this.data.winner) {
        wx.showToast({ title: '对局已结束', icon: 'none' });
        return;
      }
      const room = this.data.roomInfo;
      if (!room || room.status !== 'playing') {
        wx.showToast({ title: '对局未开始', icon: 'none' });
        return;
      }
      const undoCounts = room.undoCounts || {};
      const myUndoCount = this.data.myColor ? (undoCounts[this.data.myColor] || 0) : 0;
      if (myUndoCount >= this.data.undoLimit) {
        wx.showToast({ title: '悔棋次数已用完', icon: 'none' });
        return;
      }
      const moveHistory = Array.isArray(room.moveHistory) ? room.moveHistory : [];
      if (!moveHistory.length) {
        wx.showToast({ title: '暂无可悔棋', icon: 'none' });
        return;
      }
      const lastMove = moveHistory[moveHistory.length - 1];
      if (!lastMove || lastMove.player !== this.data.myColor) {
        wx.showToast({ title: '只能在自己落子后悔棋', icon: 'none' });
        return;
      }
      if (room.currentPlayer === this.data.myColor) {
        wx.showToast({ title: '请等待对方落子前悔棋', icon: 'none' });
        return;
      }
      const hasActivePending = this.hasActivePendingUndo(room);
      if (hasActivePending) {
        await this.refreshRoomForUndo();
        if (this.hasActivePendingUndo(this.data.roomInfo)) {
          wx.showToast({ title: '已有悔棋请求', icon: 'none' });
          return;
        }
      }
      wx.showModal({
        title: '悔棋',
        content: '向对方发起悔棋请求？',
        success: async (res) => {
          if (!res.confirm) return;
          try {
            wx.showLoading({ title: '等待对方确认...' });
            const result = await wx.cloud.callFunction({
              name: 'quickstartFunctions',
              data: {
                type: 'requestUndo',
                roomId: this.data.roomId
              }
            });
            if (result && result.result && result.result.success) {
              this.setData({ isUndoWaiting: true });
              this.startUndoPolling();
            } else {
              wx.hideLoading();
              const errMsg = result && result.result
                ? (result.result.errMsg || '悔棋失败')
                : '服务器响应异常';
              wx.showToast({ title: errMsg, icon: 'none' });
            }
          } catch (e) {
            wx.hideLoading();
            wx.showToast({ title: '网络错误', icon: 'none' });
          }
        }
      });
      return;
    }

    const moveHistory = this.data.moveHistory.slice();
    if (!moveHistory.length) return;
    clearTimeout(this._aiTimer);
    this._clearSelection();
    const board = this.data.board.map(line => line.slice());
    // 人机总是退回到玩家落子前。电脑尚未回应时只需撤回黑子。
    const lastMove = moveHistory.pop();
    board[lastMove.row][lastMove.col] = '';
    if (this.data.isAiMode && lastMove.player === 'white' && moveHistory.length) {
      const mine = moveHistory.pop();
      board[mine.row][mine.col] = '';
    }
    const canUndo = moveHistory.length > 0;
    const prevMove = moveHistory[moveHistory.length - 1];
    this.setData({
      ghostTip: '',
      canReview: false,
      board,
      currentPlayer: this.data.isAiMode ? 'black' : lastMove.player,
      winner: null,
      canPlay: true,
      moveHistory,
      canUndo,
      lastMoveKey: prevMove ? `${prevMove.row}-${prevMove.col}` : ''
    });
    this.lastWinnerNotice = null;
  },

  async refreshRoomForUndo() {
    if (!this.data.roomId) return;
    try {
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'getRoomInfo',
          roomId: this.data.roomId
        }
      });
      if (result && result.result && result.result.success) {
        this.applyRoomUpdate(result.result.room);
      }
    } catch (e) {
      // 兜底刷新失败不提示，避免阻断操作
      console.error('刷新房间信息失败', e);
    }
  },

  onLeaveRoom() {
    if (!this.data.myColor) { this.backToHall(); return; }
    wx.showModal({
      title: '离开房间',
      content: '确定要离开当前房间吗？离开后房间将被关闭。',
      confirmText: '确定离开',
      cancelText: '继续游戏',
      success: (res) => {
        if (res.confirm) {
          this.closeRoom();
          this.backToHall();
        }
      }
    });
  },

  _handleRoomClosed() {
    if (this.data.hasClosedRoom) return;
    this.setData({ hasClosedRoom: true });
    this.stopRoomWatch();
    this.stopRoomPolling();
    wx.showModal({
      title: '房间已关闭',
      content: '对方已离开，房间已关闭',
      showCancel: false,
      success: () => {
        this.backToHall();
      }
    });
  },

  closeRoom() {
    if (this.data.hasClosedRoom) return;
    if (this.data.mode !== 'online' || !this.data.roomId || !this.data.myColor) return;

    this.setData({ hasClosedRoom: true });
    wx.setStorageSync('pendingCloseRoomId', this.data.roomId);

    wx.cloud.callFunction({
      name: 'quickstartFunctions',
      data: {
        type: 'closeRoom',
        roomId: this.data.roomId
      }
    }).then(() => {
      console.log('房间关闭成功');
    }).catch((e) => {
      console.error('关闭房间失败', e);
    });
  },
  getOnlineUndoState(room, myColor) {
    if (!room || !myColor) {
      return { canUndo: false, myUndoCount: 0, undoLeft: 0 };
    }
    const undoCounts = room.undoCounts || {};
    const myUndoCount = undoCounts[myColor] || 0;
    const moveHistory = Array.isArray(room.moveHistory) ? room.moveHistory : [];
    const lastMove = moveHistory.length ? moveHistory[moveHistory.length - 1] : null;
    const isMyLastMove = lastMove && lastMove.player === myColor;
    const undoLeft = Math.max(0, this.data.undoLimit - myUndoCount);
    const hasPendingUndo = this.hasActivePendingUndo(room);
    const canUndo =
      room.status === 'playing' &&
      room.currentPlayer !== myColor &&
      !hasPendingUndo &&
      myUndoCount < this.data.undoLimit &&
      moveHistory.length > 0 &&
      isMyLastMove;
    return { canUndo, myUndoCount, undoLeft };
  },
  hasActivePendingUndo(room) {
    if (!room || !room.pendingUndo || !room.pendingUndo.byOpenid) return false;
    const pendingMove = room.pendingUndo.move;
    const moveHistory = Array.isArray(room.moveHistory) ? room.moveHistory : [];
    const lastMove = moveHistory.length ? moveHistory[moveHistory.length - 1] : null;
    if (!pendingMove || !lastMove) return true;
    return (
      pendingMove.row === lastMove.row &&
      pendingMove.col === lastMove.col &&
      pendingMove.player === lastMove.player
    );
  },
  updateUndoLoading(room) {
    if (!this.data.isUndoWaiting) return;
    const hasActive = room && this.hasActivePendingUndo(room);
    const isMine = room && room.pendingUndo && room.pendingUndo.byOpenid === this.data.myOpenid;
    if (!hasActive || !isMine) {
      wx.hideLoading();
      this.setData({ isUndoWaiting: false });
      this.stopUndoPolling();
    }
  },
  startUndoPolling() {
    if (this.undoPollTimer || !this.data.roomId) return;
    this.undoPollTimer = setInterval(() => {
      if (!this.data.isUndoWaiting || !this.isPageActive) return;
      this.pollRoomInfo();
    }, 2000);
  },
  stopUndoPolling() {
    if (this.undoPollTimer) {
      clearInterval(this.undoPollTimer);
      this.undoPollTimer = null;
    }
  }
});
