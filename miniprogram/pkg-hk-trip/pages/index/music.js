const score = require('./night-score');
const KEY = 'hk_trip_local_music';
const DEFAULT = 'hk-night-1.wav';
const LOCAL = /^hk-music-\d+\.(mp3|m4a|wav)$/;
let rendering;

function builtIn(fs, path) {
  try {
    if (fs.statSync(path).size === score.SIZE) return Promise.resolve(path);
  } catch (error) { /* 第一次点播 */ }
  if (!rendering) {
    rendering = score.render().then(data => {
      fs.writeFileSync(path, data);
      return path;
    }).finally(() => { rendering = null; });
  }
  return rendering;
}

function createMusic(api, update) {
  const dir = api.env.USER_DATA_PATH + '/';
  const fs = api.getFileSystemManager();
  let file = DEFAULT;
  let audio;
  let state = 'off';
  let request = 0;
  let visible = true;
  let disposed = false;
  let hint = true;
  const toast = title => api.showToast({ title, icon: 'none' });
  const set = value => {
    state = value;
    if (!disposed) update(value);
  };
  const remove = name => {
    if (!LOCAL.test(name)) return;
    try { fs.unlinkSync(dir + name); } catch (error) { /* 已被清理 */ }
  };
  try {
    const saved = api.getStorageSync(KEY);
    if (typeof saved === 'string' && LOCAL.test(saved)) {
      fs.accessSync(dir + saved);
      file = saved;
    }
  } catch (error) { /* 丢失的本机文件回退到内置曲目 */ }

  function release() {
    const old = audio;
    audio = null;
    if (old) old.destroy();
  }

  function pause() {
    if (state === 'off') return;
    request++;
    set('off');
    if (audio) audio.pause();
  }

  function fail() {
    release();
    set('off');
    toast(file === DEFAULT ? '音乐暂时无法播放' : '无法播放，长按音符换歌');
  }

  async function play() {
    if (disposed || !visible) return;
    const id = ++request;
    set('loading');
    try {
      if (!audio) {
        const src = file === DEFAULT ? await builtIn(fs, dir + file) : dir + file;
        if (id !== request || disposed || !visible) return;
        const player = api.createInnerAudioContext();
        audio = player;
        player.loop = true;
        player.volume = .58;
        player.onPlay(() => {
          if (audio !== player) return;
          if (!visible || state === 'off') {
            player.pause();
            return;
          }
          set('playing');
          if (hint && file === DEFAULT) {
            hint = false;
            toast('维港夜航 · 长按音符换歌');
          }
        });
        player.onPause(() => {
          if (audio === player && state === 'playing') set('off');
        });
        player.onError(() => { if (audio === player) fail(); });
        player.src = src;
      }
      if (audio) audio.play();
    } catch (error) {
      if (!disposed && id === request) fail();
    }
  }

  function select(next) {
    const previous = file;
    try {
      if (next === DEFAULT) api.removeStorageSync(KEY);
      else api.setStorageSync(KEY, next);
    } catch (error) {
      remove(next);
      toast('无法保存，请检查本机空间');
      return;
    }
    pause();
    release();
    file = next;
    if (previous !== next) remove(previous);
    if (visible) play();
  }

  function pick() {
    api.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['mp3', 'm4a', 'wav'],
      success: result => {
        if (disposed) return;
        const item = result.tempFiles[0];
        const match = item && /\.(mp3|m4a|wav)$/i.exec(item.name);
        if (!match || !item.size) return toast('请选择 MP3、M4A 或 WAV');
        const next = 'hk-music-' + Date.now() + '.' + match[1].toLowerCase();
        fs.copyFile({
          srcPath: item.path,
          destPath: dir + next,
          success: () => {
            if (disposed) remove(next);
            else select(next);
          },
          fail: () => {
            remove(next);
            if (!disposed) toast('保存失败，请检查本机空间');
          }
        });
      },
      fail: e => {
        if (!disposed && !/cancel/i.test(e.errMsg || '')) toast('未能选择音乐文件');
      }
    });
  }

  return {
    toggle() {
      if (state === 'off') play();
      else pause();
    },
    menu() {
      const itemList = ['从微信聊天选音乐（仅本机）'];
      if (file !== DEFAULT) itemList.push('移除本机副本，恢复《维港夜航》');
      api.showActionSheet({
        itemList,
        success: ({ tapIndex }) => {
          if (disposed) return;
          if (tapIndex === 0) pick();
          else if (tapIndex === 1) select(DEFAULT);
        }
      });
    },
    pause,
    show() { visible = true; },
    hide() {
      visible = false;
      pause();
    },
    destroy() {
      disposed = true;
      request++;
      release();
    }
  };
}

module.exports = { createMusic };
