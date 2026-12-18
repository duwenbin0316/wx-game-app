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

const { assemble } = require('../miniprogram/pkg-hk-film/hd');

test('高清分段按源顺序合并，重复播放走缓存，截断时不覆盖成片', async () => {
  const files = new Map();
  const fs = {
    statSync: path => ({ size: files.get(path).length }),
    writeFileSync: (path, data) => files.set(path, data),
    appendFileSync: (path, data) => files.set(path, files.get(path) + data),
    unlinkSync: path => files.delete(path),
    renameSync: (from, to) => {
      files.set(to, files.get(from));
      files.delete(from);
    }
  };
  const info = { id: 'new', bytes: 5 };
  const loaders = ['a','b','c','d','e'].map(s => async () => () => s);
  const path = await assemble(fs, '/tmp', info, loaders, () => {});
  assert.equal(files.get(path), 'abcde');
  assert.equal(await assemble(fs, '/tmp', info, [], () => {}), path);
  await assert.rejects(assemble(fs, '/tmp', { ...info, id: 'next' }, loaders.slice(1), () => {}));
  assert.deepEqual([...files.keys()], [path]);
});

test('构建后用小程序实际读取函数重组高清分包并验证摘要', {
  skip: !require('../miniprogram/pkg-hk-film/manifest').bytes
}, async () => {
  const { createHash } = require('node:crypto');
  const { readFileSync } = require('node:fs');
  const manifest = require('../miniprogram/pkg-hk-film/manifest');
  const fs = { readFileSync: name => readFileSync(__dirname + '/../miniprogram' + name) };
  global.wx = { getFileSystemManager: () => fs };
  try {
    const bytes = Buffer.concat([1,2,3,4,5].map(i => require('../miniprogram/pkg-hk-hd' + i + '/part')()));
    assert.equal(bytes.length, manifest.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 16), manifest.id);
  } finally {
    delete global.wx;
  }
});
