const test = require('node:test');
const assert = require('node:assert/strict');
const { chapters, chapterAt } = require('../miniprogram/pkg-hk-film/chapters');

test('五个日期从对应镜头开始，片头片尾不选中任何一天', () => {
  const times = [2.4, 7.2, 14.4, 21.6, 28.8];
  assert.equal(chapters.length, times.length);
  assert.equal(chapterAt(0), -1);
  times.forEach((start, i) => {
    assert.equal(chapters[i].start, start);
    assert.equal(chapterAt(start - 0.01), i - 1);
    assert.equal(chapterAt(start), i);
  });
  assert.equal(chapterAt(33.59), 4);
  assert.equal(chapterAt(33.6), -1);
  assert.equal(chapterAt(36), -1);
});

const { loadFilm } = require('../miniprogram/pkg-hk-film/hd');
const info = { id: '1234567890abcdef', bytes: 123, fileID: 'cloud://test/guide.mp4' };

function mockDevice() {
  const files = new Map();
  const fs = {
    statSync: path => ({ size: files.get(path) }),
    copyFileSync: (from, to) => files.set(to, files.get(from)),
    readdirSync: () => [...files.keys()].filter(p => p.startsWith('/user/')).map(p => p.slice(6)),
    unlinkSync: path => files.delete(path)
  };
  const api = {
    env: { USER_DATA_PATH: '/user' },
    getFileSystemManager: () => fs,
    cloud: {
      downloadFile: ({ fileID, success }) => {
        assert.equal(fileID, info.fileID);
        success({ tempFilePath: '/temp' });
      }
    }
  };
  return { api, fs, files };
}

test('首次下载后离线复用，旧版清理不影响其他文件', async () => {
  const { api, files } = mockDevice();
  files.set('/temp', 123);
  files.set('/user/hk-trip-guide-v1.mp4', 10);
  files.set('/user/other.mp4', 12);
  const path = await loadFilm(api, info);
  assert.equal(path, '/user/hk-trip-hd-1234567890abcdef.mp4');
  assert.ok(!files.has('/user/hk-trip-guide-v1.mp4'));
  assert.ok(files.has('/user/other.mp4'));
  api.cloud = null;
  assert.equal(await loadFilm(api, info), path);
});

test('拒绝不完整下载，缓存写入失败仍能播放临时文件', async () => {
  const { api, files, fs } = mockDevice();
  files.set('/temp', 55);
  await assert.rejects(loadFilm(api, info), /Incomplete/);
  files.set('/temp', 123);
  fs.copyFileSync = () => { throw new Error('no space'); };
  assert.equal(await loadFilm(api, info), '/temp');
  api.cloud.downloadFile = ({ fail }) => fail(new Error('offline'));
  await assert.rejects(loadFilm(api, info), /offline/);
});
