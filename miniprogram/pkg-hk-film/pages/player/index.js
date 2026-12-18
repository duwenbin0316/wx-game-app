const { chapters, chapterAt } = require('../../chapters');
const { prepareHD } = require('../../hd');
const manifest = require('../../manifest');
const MOVIE = '/pkg-hk-film/guide.mp4';

Page({
  data: {
    chapters,
    active: -1,
    src: '',
    quality: '',
    progress: 0,
    visible: true,
    error: false,
    ready: false
  },

  onLoad() {
    this.prepareFilm();
  },

  prepareFilm() {
    const attempt = this._attempt = (this._attempt || 0) + 1;
    clearTimeout(this._timer);
    this.setData({ src: '', quality: '', progress: 0, error: false, ready: false, active: -1 });
    const current = () => !this._disposed && this._attempt === attempt;
    const fallback = () => {
      if (current()) this.useCompact();
    };
    this._timer = setTimeout(fallback, 30000);
    prepareHD(progress => {
      if (current()) this.setData({ progress });
    }).then(src => {
      if (!current()) return;
      clearTimeout(this._timer);
      this.setData({ src, quality: '720P' });
    }, fallback);
  },

  useCompact() {
    clearTimeout(this._timer);
    const attempt = ++this._attempt;
    const done = src => {
      if (!this._disposed && this._attempt === attempt) {
        this.setData({ src, quality: '流畅', ready: false });
      }
    };
    try {
      const fs = wx.getFileSystemManager();
      const destPath = wx.env.USER_DATA_PATH + '/hk-trip-guide-' + manifest.id + '.mp4';
      fs.copyFile({
        srcPath: MOVIE,
        destPath,
        success: () => done(destPath),
        fail: () => done(MOVIE)
      });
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
    if (this.data.quality === '720P') {
      const path = wx.env.USER_DATA_PATH + '/hk-trip-hd-' + manifest.id + '.mp4';
      if (this.data.src === path) {
        try { wx.getFileSystemManager().unlinkSync(path); } catch (error) { /* 已清理 */ }
      }
      this.useCompact();
      return;
    }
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

  onShow() {
    if (!this.data.visible) this.setData({ visible: true });
  },

  onHide() {
    this.setData({ visible: false });
    this._pendingChapter = undefined;
    if (this.data.src) wx.createVideoContext('guide', this).pause();
  },

  onUnload() {
    clearTimeout(this._timer);
    this._disposed = true;
  }
});
