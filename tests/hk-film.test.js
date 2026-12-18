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
