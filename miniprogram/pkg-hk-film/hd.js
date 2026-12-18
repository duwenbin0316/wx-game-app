const manifest = require('./manifest');

const loaders = [
  () => require.async('../pkg-hk-hd1/part.js'),
  () => require.async('../pkg-hk-hd2/part.js'),
  () => require.async('../pkg-hk-hd3/part.js'),
  () => require.async('../pkg-hk-hd4/part.js'),
  () => require.async('../pkg-hk-hd5/part.js')
];

function cached(fs, path, bytes) {
  try {
    return fs.statSync(path).size === bytes;
  } catch (error) {
    return false;
  }
}

function remove(fs, path) {
  try { fs.unlinkSync(path); } catch (error) { /* 缓存可能不存在 */ }
}

async function assemble(fs, dir, info, loadParts, progress) {
  if (!info.bytes) throw new Error('HD unavailable');
  const path = dir + '/hk-trip-hd-' + info.id + '.mp4';
  if (cached(fs, path, info.bytes)) return path;

  let count = 0;
  const readers = await Promise.all(loadParts.map(async load => {
    const reader = await load();
    progress(++count, loadParts.length);
    return reader;
  }));
  const temp = path + '.tmp';
  try {
    // 分次落盘，避免在内存里同时持有所有分段和完整影片。
    readers.forEach((read, i) => {
      const data = read();
      if (i === 0) fs.writeFileSync(temp, data);
      else fs.appendFileSync(temp, data);
    });
    if (!cached(fs, temp, info.bytes)) throw new Error('Incomplete HD file');
    remove(fs, path);
    fs.renameSync(temp, path);
  } catch (error) {
    remove(fs, temp);
    throw error;
  }
  return path;
}

let pending;
async function prepareHD(progress) {
  if (pending) return pending;
  const fs = wx.getFileSystemManager();
  const dir = wx.env.USER_DATA_PATH;
  pending = assemble(fs, dir, manifest, loaders, progress);
  try {
    const path = await pending;
    try {
      fs.readdirSync(dir).forEach(name => {
        const file = dir + '/' + name;
        if (file !== path && (/^hk-trip-hd-[0-9a-f]{16}\.mp4(\.tmp)?$/.test(name) ||
          /^hk-trip-guide-(v1|[0-9a-f]{16})\.mp4$/.test(name))) remove(fs, file);
      });
    } catch (error) { /* 清理旧版失败不影响本次播放 */ }
    return path;
  } finally {
    pending = null;
  }
}

module.exports = { prepareHD, assemble };
