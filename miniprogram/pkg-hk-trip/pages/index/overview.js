const harbour = {
  photo: '/pkg-hk-trip/images/skyline.jpg',
  caption: '维多利亚港 · 港岛暮色',
  title: '香港跨年',
  subtitle: '5 天 4 晚'
};

const photoCredits = {
  [harbour.photo]: {
    author: 'lumoplank',
    license: 'CC0 1.0',
    source: 'Hong Kong, Part 3 - HongKong8643.jpg\nhttps://commons.wikimedia.org/wiki/File:Hong_Kong,_Part_3_-_HongKong8643.jpg\nhttps://creativecommons.org/publicdomain/zero/1.0/'
  },
  '/pkg-hk-trip/images/fireworks.jpg': {
    author: 'Michael Elleray',
    license: 'CC BY 2.0',
    source: 'Victoria Harbour Fireworks Display\nhttps://commons.wikimedia.org/wiki/File:Victoria_Harbour_Fireworks_Display_(6834868007).jpg\nhttps://creativecommons.org/licenses/by/2.0/'
  }
};

const themes = {
  d1: '初见九龙夜色',
  d2: '维港跨年',
  d3: '迪士尼一日',
  d4: '山顶日落',
  d5: '启程回家'
};

function coverFor(day, mode) {
  if (!day) return harbour;
  const title = day.id === 'd4' && mode === 'busFirst' ? '落日巴士与山顶夜景' : themes[day.id];
  return {
    photo: day.photo || harbour.photo,
    caption: day.photoCaption || day.title,
    title: title || day.title,
    subtitle: day.dayLabel + '　/　' + day.date
  };
}

// 最后一层是目标图。切回已经挂载的底图时保留它的加载状态，不能等待第二次 load。
function stageCover(layers, cover, id) {
  const base = layers.slice().reverse().find(layer => layer.ready);
  if (base && base.photo === cover.photo) return [base];
  const cached = layers.find(layer => layer.ready && layer.photo === cover.photo);
  const next = cached || { id, photo: cover.photo, caption: cover.caption, ready: false };
  return base ? [base, next] : [next];
}

// 同一张图片也可能在快速切换中被移除后重新挂载，只接收本次挂载的结果。
function resolveCover(layers, id, success) {
  const target = layers[layers.length - 1];
  if (!target || target.id !== id || target.ready) return layers;
  const updated = layers.slice(0, -1);
  if (success) updated.push({ ...target, ready: true });
  return updated;
}

// 选用每日行程中已有的坐标。标签向不同方向错开，以便在全港视野中区分相邻的九龙站点。
function keyStops(days, spot) {
  const countdown = { harbour: '海港城', westk: '西九', avenue: '星光大道' };
  const labels = {
    'd1-3': ['佐敦', 9, -35],
    'd2-2': ['坚尼地城', -69, 2],
    'd2-4': ['铜锣湾', 3, 12],
    'd2-6': [countdown[spot.id] || '跨年', spot.id === 'westk' ? -42 : 10, -10],
    'd3-3': ['迪士尼', -19, -35],
    'd4-5': ['山顶', -23, 13],
    'd4-6b': ['山顶', -23, 13],
    'd5-1': ['九龙站', -50, -33]
  };
  const stops = [];
  days.forEach(day => {
    day.items.forEach(item => {
      const label = labels[item.id];
      if (!label || !item.loc) return;
      stops.push({
        key: item.id, dayId: day.id, dayLabel: day.dayLabel, date: day.date,
        time: item.time, photo: day.photo, loc: item.loc, name: label[0],
        title: item.id === 'd2-6' ? spot.name : item.loc.name,
        dx: label[1], dy: label[2]
      });
    });
  });
  return stops;
}

function markersFor(stops, selected) {
  return stops.map((stop, index) => {
    const active = index === selected;
    return {
      id: index + 1,
      latitude: stop.loc.latitude,
      longitude: stop.loc.longitude,
      iconPath: '/pkg-hk-trip/images/stop.png',
      width: active ? 16 : 11, height: active ? 16 : 11,
      anchor: { x: 0.5, y: 0.5 }, zIndex: active ? 3 : 1,
      label: {
        content: stop.name, anchorX: stop.dx, anchorY: stop.dy,
        fontSize: 11, padding: 4, borderRadius: 6, borderWidth: 1,
        borderColor: active ? '#A7491B' : '#D6DDD9',
        bgColor: active ? '#B34C1D' : '#FFFFFF',
        color: active ? '#FFFFFF' : '#173C4A'
      }
    };
  });
}

function panorama(days, spot, preferredDay, previousStop) {
  const stops = keyStops(days, spot);
  if (!stops.length) return null;
  const oldIndex = previousStop ? stops.findIndex(stop => stop.key === previousStop.key) : -1;
  const fallbackDay = previousStop ? previousStop.dayId : preferredDay;
  const selected = oldIndex >= 0 ? oldIndex : Math.max(0, stops.findIndex(stop => stop.dayId === fallbackDay));
  const points = stops.map(({ loc }) => ({ latitude: loc.latitude, longitude: loc.longitude }));
  const lats = points.map(p => p.latitude);
  const lngs = points.map(p => p.longitude);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  const pad = (east - west) * 0.16;
  return {
    stops, selected, markers: markersFor(stops, selected),
    center: { latitude: (south + north) / 2, longitude: (west + east) / 2 },
    bounds: [
      { latitude: south - pad, longitude: west - pad },
      { latitude: north + pad, longitude: east + pad }
    ]
  };
}

module.exports = { photoCredits, coverFor, stageCover, resolveCover, panorama, markersFor };
