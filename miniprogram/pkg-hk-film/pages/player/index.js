const { chapters, chapterAt } = require('../../chapters');
const MOVIE = '/pkg-hk-film/guide.mp4';

Page({
  data: {
    chapters,
    active: -1,
    src: '',
    error: false,
    ready: false
  },

  onLoad() {
    this.prepareFilm();
  },

  prepareFilm() {
    this.setData({ src: '', error: false, ready: false, active: -1 });
    // 原生播放器优先使用本地文件路径。只在打开影片时复制，失败时尝试代码包路径。
    const done = src => {
      if (!this._disposed) this.setData({ src });
    };
    try {
      const fs = wx.getFileSystemManager();
      const destPath = wx.env.USER_DATA_PATH + '/hk-trip-guide-v1.mp4';
      const copy = () => fs.copyFile({
        srcPath: MOVIE,
        destPath,
        success: () => done(destPath),
        fail: () => done(MOVIE)
      });
      fs.access({ path: destPath, success: () => done(destPath), fail: copy });
    } catch (error) {
      done(MOVIE);
    }
  },

  onReadyToPlay() {
    if (this._disposed) return;
    this.setData({ ready: true });
    if (this._pendingChapter !== undefined) this._seek(this._pendingChapter);
  },

  onPlaybackError() {
    if (this._disposed) return;
    if (this.data.src && this.data.src !== MOVIE) {
      this.setData({ src: MOVIE, ready: false });
      return;
    }
    this._pendingChapter = undefined;
    this.setData({ src: '', error: true, ready: false, active: -1 });
  },

  onTimeUpdate(event) {
    const active = chapterAt(event.detail.currentTime);
    if (active !== this.data.active) this.setData({ active });
  },

  onChapter(event) {
    const index = Number(event.currentTarget.dataset.index);
    if (!chapters[index] || this.data.error) return;
    if (!this.data.ready) {
      this._pendingChapter = index;
      return;
    }
    this._seek(index);
  },

  _seek(index) {
    this._pendingChapter = undefined;
    const player = wx.createVideoContext('guide', this);
    player.seek(chapters[index].start);
    player.play();
  },

  onCredits() {
    wx.navigateTo({ url: '/pkg-hk-film/pages/credits/index' });
  },

  onHide() {
    this._pendingChapter = undefined;
    if (this.data.src) wx.createVideoContext('guide', this).pause();
  },

  onUnload() {
    this._disposed = true;
  }
});
