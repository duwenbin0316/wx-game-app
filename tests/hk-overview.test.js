const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDays, spots } = require('../miniprogram/pkg-hk-trip/pages/index/plan');
const { photoCredits, coverFor, panorama, markersFor } = require('../miniprogram/pkg-hk-trip/pages/index/overview');

test('总览和每日封面来自对应的本地照片', () => {
  const days = buildDays('peakFirst', 'harbour', {});
  const photos = days.map(day => {
    const cover = coverFor(day, 'peakFirst');
    assert.equal(cover.photo, day.photo);
    assert.equal(cover.caption, day.photoCaption);
    assert.ok(cover.subtitle.includes(day.date));
    return cover.photo;
  });
  assert.equal(new Set([coverFor().photo, ...photos]).size, 6);
});

test('新封面提供摄影署名，烟花图标注实际拍摄场合，乘船节点仍用天星小轮', () => {
  const days = buildDays('peakFirst', 'harbour', {});
  const skyline = coverFor();
  const fireworks = coverFor(days[1], 'peakFirst');
  assert.equal(photoCredits[skyline.photo].author, 'lumoplank');
  assert.equal(photoCredits[fireworks.photo].author, 'Michael Elleray');
  assert.ok(photoCredits[fireworks.photo].source.includes('creativecommons.org/licenses/by/2.0/'));
  assert.ok(fireworks.caption.includes('2012 年春节'));
  assert.ok(days.some(day => day.items.some(item => item.inlinePhoto === '/pkg-hk-trip/images/harbour.jpg')));
});

test('全景标记覆盖五天，选择机位和行程顺序后仍对应实际节点', () => {
  let selected = null;
  for (const mode of ['peakFirst', 'busFirst']) {
    for (const spot of spots) {
      const days = buildDays(mode, spot.id, {});
      const atlas = panorama(days, spot, 'd4', selected);
      assert.equal(atlas.stops.length, 7);
      assert.equal(new Set(atlas.stops.map(it => it.dayId)).size, 5);
      selected = atlas.stops[atlas.selected];
      assert.equal(selected.key, mode === 'peakFirst' ? 'd4-5' : 'd4-6b');
      const nye = atlas.stops.find(it => it.key === 'd2-6');
      assert.equal(nye.time, spot.planTime);
      assert.equal(nye.loc.latitude, spot.loc.latitude);
      assert.equal(nye.loc.longitude, spot.loc.longitude);
      const [sw, ne] = atlas.bounds;
      atlas.stops.forEach((stop, i) => {
        const marker = markersFor(atlas.stops, i)[i];
        assert.equal(marker.id, i + 1);
        assert.equal(marker.label.content, stop.name);
        assert.ok(marker.latitude > sw.latitude && marker.latitude < ne.latitude);
        assert.ok(marker.longitude > sw.longitude && marker.longitude < ne.longitude);
        assert.ok(marker.latitude < 30);
      });
    }
  }
});
