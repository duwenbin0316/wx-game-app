const { DEFAULT_CHECKLIST } = require('../../data/trip-data');
const { coverFor } = require('./overview');
const KEY = 'hk_trip_journey_v2';
const BOARDING_RETRY_MS = 60000;

function read(key) {
  try { return wx.getStorageSync(key) || {}; } catch (error) { return {}; }
}

function initial() {
  const prefs = read('hk_trip_prefs_v1');
  const checks = read('hk_trip_checklist_v1');
  const steps = read('hk_trip_steps_v1');
  const state = {
    day4Mode: prefs.day4Mode === 'busFirst' ? 'busFirst' : 'peakFirst',
    nyeId: ['harbour', 'avenue', 'westk'].includes(prefs.nyeId) ? prefs.nyeId : 'harbour',
    parkingNote: typeof prefs.parkingNote === 'string' ? prefs.parkingNote.slice(0, 64) : ''
  };
  DEFAULT_CHECKLIST.forEach(item => { state[item.id] = !!checks[item.id]; });
  Object.keys(steps).filter(k => /^d[1-5]-[1-6]b?$/.test(k)).forEach(k => { state[k] = !!steps[k]; });
  return { state, pending: {}, room: '' };
}

function warn(content) {
  wx.showModal({ title: '双人同行', content, showCancel: false });
}

// 只有行程服务返回的业务提示能直接展示。微信调用异常可能包含调用 ID 和完整堆栈。
function failureReason(error) {
  if (!wx.cloud) return '请在支持云开发的微信版本中使用';
  if (error.cloudResponse) return error.message;
  const detail = [error.errCode, error.errMsg, error.message].join(' ');
  if (/-504002|145 code exit unexpected|FUNCTIONS_EXECUTE_FAIL/i.test(detail)) {
    return '双人同行服务暂时不可用';
  }
  return '暂时无法连接云端';
}

async function call(action, room, extra) {
  if (!wx.cloud) throw new Error('请在支持云开发的微信版本中使用');
  const response = await wx.cloud.callFunction({
    name: 'quickstartFunctions', data: { type: 'hkJourney', action, room, ...extra }
  });
  const result = response && response.result;
  if (result && result.ended) return { ended: true };
  if (!result || !result.success || !result.data) {
    const error = new Error((result && result.errMsg) || '云端未返回行程');
    error.cloudResponse = true;
    throw error;
  }
  return result.data;
}

// 旧版云函数会整批拒收新增字段。只有明确被拒时才能重发，避免超时后重复创建房间。
async function sendPatch(action, room, patch, deferBoarding = false) {
  if (!deferBoarding || !('petBoarding' in patch)) {
    try {
      return { remote: await call(action, room, { patch }), sent: patch };
    } catch (error) {
      if (!error.cloudResponse || error.message !== '行程数据无效' || !('petBoarding' in patch)) throw error;
    }
  }
  const { petBoarding, ...sent } = patch;
  const fallback = action === 'edit' && !Object.keys(sent).length ? 'read' : action;
  const remote = await call(fallback, room, { patch: sent });
  return { remote, sent, deferred: { petBoarding } };
}

module.exports = {
  _restoreJourney(options) {
    const stored = read(KEY);
    this._session = stored.state && stored.pending ? stored : initial();
    if (!stored.state) this._persistJourney();
    this._updatePairStatus();
    if (!options.invite || !options.room || this._session.room === options.room) return;
    if (this._session.room) return warn('你已经开启同行。如需加入其他行程，请先结束当前同行。');
    wx.showModal({
      title: '加入这次香港旅行？',
      content: '加入后以邀请人的行程为准，替换本机路线、行前清单、打卡和车位备注。以后双方都可以修改。票据图片仅存本机。',
      confirmText: '加入同行',
      success: res => {
        if (res.confirm) this._pairAction('join', options.room, { token: options.invite });
      }
    });
  },

  _persistJourney() {
    try {
      wx.setStorageSync(KEY, this._session);
    } catch (error) {
      wx.showToast({ title: '本机保存失败，请检查空间', icon: 'none' });
    }
  },

  _updatePairStatus(issue = this._syncIssue) {
    const { room, paired, token, expires, pending } = this._session;
    this._syncIssue = room ? issue : '';
    const canInvite = !!(room && !paired && token && expires > Date.now());
    const syncStatus = !room ? '开启双人同行' : issue ? issue + ' · 点此重试'
      : Object.keys(pending).length ? '正在同步' : paired ? '双人同行 · 已连接'
        : canInvite ? '等待旅伴加入' : '邀请已过期';
    if (syncStatus !== this.data.syncStatus || canInvite !== this.data.canInvite || !!room !== this.data.hasRoom) {
      this.setData({ syncStatus, canInvite, hasRoom: !!room, syncIssue: !!this._syncIssue });
    }
  },

  onPairStatus() {
    if (!this._syncIssue) return this.onManagePair();
    return this._syncJourney(true);
  },

  onManagePair() {
    const paired = !!this._session.room;
    wx.showModal({
      title: paired ? '结束双人同行？' : '创建双人行程？',
      content: paired ? '删除本次云端共享数据并使邀请失效。两人的本地记录保留。'
        : '将路线、打卡、行前清单和车位备注保存到云端。请只将邀请发给旅伴，首位接受邀请的人可加入。邀请 30 分钟内有效。',
      confirmText: paired ? '结束同行' : '创建',
      success: res => {
        if (!res.confirm) return;
        if (paired) this._pairAction('leave', this._session.room, {});
        else this._pairAction('create', '', { patch: this._session.state });
      }
    });
  },

  async _pairAction(action, room, extra) {
    if (this._pairBusy) return;
    this._pairBusy = true;
    wx.showLoading({ title: '连接中', mask: true });
    try {
      const { remote: result, deferred } = action === 'create'
        ? await sendPatch(action, room, extra.patch)
        : { remote: await call(action, room, extra) };
      if (result.ended) this._disconnect();
      else {
        const pending = deferred && deferred.petBoarding ? deferred : {};
        this._session = { ...result, state: { ...result.state, ...pending }, pending };
        this._retryBoardingAt = deferred ? Date.now() + BOARDING_RETRY_MS : 0;
        this._persistJourney();
        this._updatePairStatus(pending.petBoarding ? '寄养待同步' : '');
        this._renderPlan();
      }
      wx.hideLoading();
      if (action === 'create') warn('点击「邀请旅伴」发送一次性邀请。普通分享不会授予同行权限。');
    } catch (error) {
      wx.hideLoading();
      const reason = failureReason(error);
      if (error.cloudResponse || !wx.cloud) warn(reason);
      else if (action === 'leave') warn(reason + '，暂时无法确认是否已结束同行。本机行程已保留。');
      else warn(reason + '，请稍后重试。本机行程已保留。');
    } finally {
      this._pairBusy = false;
    }
  },

  _disconnect() {
    this._session = { state: this._session.state, pending: {}, room: '' };
    this._persistJourney();
    this._updatePairStatus();
  },

  _editJourney(key, value) {
    const session = this._session;
    session.state[key] = value;
    if (session.room) session.pending[key] = value;
    this._persistJourney();
    if (key === 'parkingNote') this.setData({ parkingNote: value });
    else this._renderPlan();
    if (session.room) {
      this._updatePairStatus();
      clearTimeout(this._editTimer);
      this._editTimer = setTimeout(() => this._syncJourney(), key === 'parkingNote' ? 650 : 100);
    }
  },

  async _syncJourney(manual = false) {
    const session = this._session;
    if (!session.room || this._syncBusy || this._pairBusy || this._disposed) return;
    this._syncBusy = true;
    const patch = { ...session.pending };
    const defer = !manual && Date.now() < this._retryBoardingAt;
    let response;
    try {
      response = Object.keys(patch).length
        ? await sendPatch('edit', session.room, patch, defer)
        : { remote: await call('read', session.room), sent: {} };
    } catch (error) {
      if (session !== this._session || this._disposed) return;
      const invalid = error.message === '行程数据无效';
      this._updatePairStatus(invalid ? '修改未同步' : error.cloudResponse ? '云端异常' : '连接中断');
      if (manual) {
        warn(failureReason(error) + '。已保留本机修改，将自动重试，无需结束同行。');
      }
      return;
    } finally {
      this._syncBusy = false;
    }
    if (session !== this._session || this._disposed) return;
    const { remote, sent, deferred } = response;
    if (remote.ended) return this._disconnect();
    if (!defer) this._retryBoardingAt = deferred ? Date.now() + BOARDING_RETRY_MS : 0;
    const keys = Object.keys(sent);
    const changed = remote.rev !== session.rev || keys.length > 0;
    if (changed) {
      // 只确认本次实际写入且未再次编辑的字段，保留 false 和空字符串。
      keys.forEach(k => { if (session.pending[k] === sent[k]) delete session.pending[k]; });
      session.state = { ...remote.state, ...session.pending };
      session.rev = remote.rev;
      session.paired = remote.paired;
      if (session.paired) delete session.token;
      this._persistJourney();
    }
    this._updatePairStatus(deferred ? '寄养待同步' : '');
    if (changed) this._renderPlan();
    if (manual && deferred) warn('云端暂不支持寄养项，已保留在本机并会自动补传。其他行程可正常同步。');
  },

  onShareAppMessage(event) {
    const session = this._session;
    const invite = event && event.target && event.target.dataset && event.target.dataset.invite
      && session.token && !session.paired && session.expires > Date.now();
    const path = '/pkg-hk-trip/pages/index/index?tab=' + this.data.activeTab;
    return {
      title: invite ? '一起去香港跨年 · 加入双人行程' : '香港跨年 · 五天四晚旅行攻略',
      path: invite ? path + '&room=' + session.room + '&invite=' + session.token : path,
      imageUrl: coverFor().photo
    };
  }
};
