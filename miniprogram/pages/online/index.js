const { paintScene } = require('../../utils/gomoku-scene');

const LEVELS = [
  { id: 'easy', name: '简单', detail: '轻松练手', stones: ['black'] },
  { id: 'medium', name: '普通', detail: '攻守兼备', stones: ['black', 'white'] },
  { id: 'hard', name: '困难', detail: '深度计算', stones: ['black', 'white', 'slate'] }
];

Page({
  data: {
    rooms: [],
    loading: false,
    userInfo: null,
    showRoomNameModal: false,
    roomNameInput: '',
    levels: LEVELS,
    roomError: false
  },

  onReady() {
    paintScene(this, true);
  },

  onResize() {
    wx.nextTick(() => paintScene(this, true));
  },

  onStartDual() {
    wx.navigateTo({ url: '/pages/gomoku/index' });
  },

  onStartAi(e) {
    const difficulty = e.currentTarget.dataset.difficulty;
    wx.navigateTo({ url: `/pages/gomoku/index?ai=1&difficulty=${difficulty}` });
  },

  onShow() {
    let record = {};
    try { record = wx.getStorageSync('gomoku_ai_record') || {}; } catch (e) {}
    this.setData({
      levels: LEVELS.map(level => {
        const stats = record[level.id];
        return stats ? { ...level, detail: stats.w + ' 胜 ' + stats.l + ' 负' } : level;
      })
    });
    this.isPageActive = true;
    this.loadRoomList();
    this.startRoomWatch();
  },

  onHide() {
    this.isPageActive = false;
    this.clearWatchRetry();
    this.stopRoomWatch();
  },

  onUnload() {
    this._disposed = true;
    this.isPageActive = false;
    this.clearWatchRetry();
    this.stopRoomWatch();
  },

  onShareAppMessage() {
    return {
      title: '联机对战',
      path: '/pages/online/index'
    };
  },

  async ensureUserInfo() {
    if (this.data.userInfo) return true;
    try {
      const res = await wx.getUserProfile({ desc: '用于游戏昵称和头像显示' });
      this.setData({ userInfo: res.userInfo });
      return true;
    } catch (e) {
      return false;
    }
  },

  async loadRoomList() {
    if (this.data.loading) return;
    const version = this._roomVersion;
    this.setData({ loading: true, roomError: false });

    try {
      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'getRoomList'
        }
      });

      if (this._disposed || version !== this._roomVersion) return;
      if (!result || !result.result || !result.result.success) throw new Error('获取房间列表失败');
      this.showRooms(result.result.rooms || []);
    } catch (e) {
      if (!this._disposed && version === this._roomVersion) this.setData({ roomError: true });
    } finally {
      if (!this._disposed) this.setData({ loading: false });
    }
  },

  showRooms(list) {
    const rooms = list.map(room => ({
      ...room, createdAt: this.formatTime(room.createdAt)
    }));
    this.setData({ rooms, roomError: false });
  },

  startRoomWatch() {
    if (this.roomWatcher || !wx.cloud || !wx.cloud.database) return;
    let db;
    try { db = wx.cloud.database(); } catch (e) { return; }
    this.clearWatchRetry();
    this.roomWatcher = db.collection('gameRooms')
      .where({ status: 'waiting' })
      .orderBy('createdAt', 'desc')
      .watch({
        onChange: (snapshot) => {
          if (!this.isPageActive) return;
          this._roomVersion = (this._roomVersion || 0) + 1;
          this.showRooms(snapshot.docs || []);
        },
        onError: (err) => {
          console.error('房间列表监听失败', err);
          this.stopRoomWatch();
          if (!this.isPageActive) return;
          if (err && String(err).includes('CLOSED')) return;
          this.watchRetryTimer = setTimeout(() => {
            if (this.isPageActive) {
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

  clearWatchRetry() {
    if (this.watchRetryTimer) {
      clearTimeout(this.watchRetryTimer);
      this.watchRetryTimer = null;
    }
  },

  onCreateRoom() {
    this.setData({ showRoomNameModal: true });
  },

  async createRoom(roomName) {
    if (!await this.ensureUserInfo()) return;

    try {
      wx.showLoading({ title: '创建房间中...' });

      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'createRoom',
          roomName,
          creatorInfo: this.data.userInfo
        }
      });

      wx.hideLoading();

      if (result && result.result && result.result.success) {
        wx.showToast({
          title: '房间创建成功',
          icon: 'success'
        });
        this.setData({ roomNameInput: '' });

        const createdRoomName = result.result.name || roomName;
        const encodedRoomName = encodeURIComponent(createdRoomName || '');
        wx.navigateTo({
          url: `/pages/gomoku/index?roomId=${result.result.roomId}&mode=online&roomName=${encodedRoomName}`
        });
      } else {
        wx.showToast({
          title: (result && result.result && result.result.errMsg) || '创建房间失败',
          icon: 'none'
        });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('创建房间失败', e);
      wx.showToast({
        title: '网络错误',
        icon: 'none'
      });
    }
  },

  onRoomNameInput(e) {
    this.setData({ roomNameInput: e.detail.value });
  },

  onCancelRoomName() {
    this.setData({ showRoomNameModal: false, roomNameInput: '' });
  },

  async onConfirmRoomName() {
    const roomName = (this.data.roomNameInput || '').trim();
    if (!roomName) {
      wx.showToast({ title: '请输入房间名', icon: 'none' });
      return;
    }
    this.setData({ showRoomNameModal: false });
    await this.createRoom(roomName);
  },

  onModalTap() {
    // 阻止冒泡
  },

  async onJoinRoom(e) {
    if (!await this.ensureUserInfo()) return;

    const roomId = e.currentTarget.dataset.roomId;
    const roomName = e.currentTarget.dataset.roomName || '';
    const encodedRoomName = encodeURIComponent(roomName);

    try {
      wx.showLoading({ title: '加入房间中...' });

      const result = await wx.cloud.callFunction({
        name: 'quickstartFunctions',
        data: {
          type: 'joinRoom',
          roomId: roomId,
          playerInfo: this.data.userInfo
        }
      });

      wx.hideLoading();

      if (result && result.result && result.result.success) {
        wx.showToast({
          title: '加入房间成功',
          icon: 'success'
        });

        wx.navigateTo({
          url: `/pages/gomoku/index?roomId=${roomId}&mode=online&roomName=${encodedRoomName}`
        });
      } else {
        wx.showToast({
          title: (result && result.result && result.result.errMsg) || '加入房间失败',
          icon: 'none'
        });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('加入房间失败', e);
      wx.showToast({
        title: '网络错误',
        icon: 'none'
      });
    }
  },

  async onClearAllRooms() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有房间吗？此操作不可恢复！',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '处理中...' });

            let repairedCount = 0;
            try {
              const repairResult = await wx.cloud.callFunction({
                name: 'quickstartFunctions',
                data: {
                  type: 'repairRooms'
                }
              });
              if (repairResult && repairResult.result && repairResult.result.success) {
                repairedCount = repairResult.result.repairedCount || 0;
              }
            } catch (repairError) {
              console.error('修复房间失败', repairError);
            }

            const result = await wx.cloud.callFunction({
              name: 'quickstartFunctions',
              data: {
                type: 'clearAllRooms'
              }
            });

            wx.hideLoading();

            console.log('清空房间结果:', result);

            if (result && result.result && result.result.success) {
              const tip = '清理成功';
              wx.showToast({
                title: tip,
                icon: 'success'
              });

              // 延迟500ms后重新加载房间列表，确保数据库同步完成
              setTimeout(() => {
                this.loadRoomList();
              }, 500);
            } else {
              const errorMsg = result && result.result ?
                (result.result.errMsg || '清空失败') :
                '服务器响应异常';
              wx.showToast({
                title: errorMsg,
                icon: 'none'
              });
            }
          } catch (e) {
            wx.hideLoading();
            console.error('清空房间失败', e);
            wx.showToast({
              title: '网络错误',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  formatTime(date) {
    const now = new Date();
    const target = new Date(date);
    const diff = now - target;

    if (diff < 60000) {
      return '刚刚';
    } else if (diff < 3600000) {
      return `${Math.floor(diff / 60000)}分钟前`;
    } else if (diff < 86400000) {
      return `${Math.floor(diff / 3600000)}小时前`;
    } else {
      return target.toLocaleDateString();
    }
  }
});
