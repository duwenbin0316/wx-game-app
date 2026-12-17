const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDays, spots } = require('../miniprogram/pkg-hk-trip/pages/index/plan');
const { photoCredits, coverFor, stageCover, resolveCover, panorama, markersFor } = require('../miniprogram/pkg-hk-trip/pages/index/overview');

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

test('D1 → D2 → D1 复用已挂载的图片，无需再次触发 load', () => {
  const [a, b] = buildDays('peakFirst', 'harbour', {}).map(day => coverFor(day, 'peakFirst'));
  let layers = resolveCover(stageCover([], a, 1), 1, true);
  layers = resolveCover(stageCover(layers, b, 2), 2, true);
  for (const [index, cover] of [a, b, a, b].entries()) {
    layers = stageCover(layers, cover, index + 3);
    assert.equal(layers.length, 2);
    assert.equal(layers[1].photo, cover.photo);
    assert.equal(layers[1].id, cover === a ? 1 : 2);
    assert.ok(layers.every(layer => layer.ready));
  }
});

test('连切取消待加载图，忽略同一照片上次挂载的延迟回调，失败时保留底图', () => {
  const a = coverFor();
  const b = coverFor(buildDays('peakFirst', 'harbour', {})[1], 'peakFirst');
  let layers = resolveCover(stageCover([], a, 1), 1, true);
  layers = stageCover(layers, b, 2);
  layers = stageCover(layers, a, 3);
  assert.equal(layers.length, 1);
  assert.ok(layers[0].ready);
  layers = stageCover(layers, b, 4);
  assert.equal(resolveCover(layers, 2, false), layers);
  assert.equal(resolveCover(layers, 2, true), layers);
  assert.equal(layers[1].ready, false);
  layers = resolveCover(layers, 4, false);
  assert.equal(layers.length, 1);
  assert.equal(layers[0].photo, a.photo);
  layers = resolveCover(stageCover(layers, b, 5), 5, true);
  assert.equal(layers[1].photo, b.photo);
  assert.ok(layers[1].ready);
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
