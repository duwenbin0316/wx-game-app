const manifest = require('./manifest');

function valid(fs, path, bytes) {
  try {
    return fs.statSync(path).size === bytes;
  } catch (error) {
    return false;
  }
}

function clearOldFilms(fs, dir, keep) {
  try {
    fs.readdirSync(dir).forEach(name => {
      if (!/^hk-trip-(hd|guide)-(v1|[0-9a-f]{16})\.mp4$/.test(name)) return;
      const file = dir + '/' + name;
      if (file !== keep) fs.unlinkSync(file);
    });
  } catch (error) { /* 清理旧缓存失败不影响播放 */ }
}

function download(cloud, fileID, progress) {
  return new Promise((resolve, reject) => {
    const task = cloud.downloadFile({
      fileID,
      success: result => resolve(result.tempFilePath),
      fail: reject
    });
    if (task && typeof task.onProgressUpdate === 'function') {
      let last = 0;
      task.onProgressUpdate(event => {
        if (event.progress <= last) return;
        last = event.progress;
        progress(last);
      });
    }
  });
}

async function loadFilm(api, info, progress = () => {}) {
  if (!info.fileID || !info.bytes) throw new Error('HD unavailable');
  const fs = api.getFileSystemManager();
  const dir = api.env.USER_DATA_PATH;
  const path = dir + '/hk-trip-hd-' + info.id + '.mp4';
  if (valid(fs, path, info.bytes)) return path;
  const temp = await download(api.cloud, info.fileID, progress);
  if (!valid(fs, temp, info.bytes)) throw new Error('Incomplete HD file');
  clearOldFilms(fs, dir, path);
  try {
    fs.copyFileSync(temp, path);
    if (valid(fs, path, info.bytes)) return path;
  } catch (error) { /* 空间不足时直接播放临时文件 */ }
  return temp;
}

let pending;
function prepareHD(progress) {
  if (!pending) {
    pending = loadFilm(wx, manifest, progress).then(path => {
      pending = null;
      return path;
    }, error => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

module.exports = { prepareHD, loadFilm };
