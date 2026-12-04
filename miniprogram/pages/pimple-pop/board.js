const { rng } = require('../../utils/wood-art');

const FACES = [
  { name: '蜜桃脸蛋', light: '#ffe2c5', skin: '#f4b49b', edge: '#c87e68', wrap: '#6b9b88' },
  { name: '杏仁脸蛋', light: '#ffe3bc', skin: '#eabb91', edge: '#ba8564', wrap: '#8494b5' },
  { name: '可可脸蛋', light: '#e8bb96', skin: '#ce916e', edge: '#a66d54', wrap: '#b78289' },
];
const LOCATIONS = [[-58,-61],[-7,-66],[47,-60],[-92,-12],[92,-14],[-86,34],[82,32],[-44,62],[44,66],[-7,98]];
const HOLD = [410, 560, 710];

function makeBoard(round) {
  const random = rng(3757 + round * 7919);
  const locations = LOCATIONS.slice();
  for (let i = locations.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [locations[i], locations[j]] = [locations[j], locations[i]];
  }
  return locations.slice(0, 7 + (round - 1) % 4).map(([x, y], i) => {
    const kind = (round + i - 1) % HOLD.length;
    return { x: x + (random() - 0.5) * 6, y: y + (random() - 0.5) * 6,
      r: 12 + kind * 1.3, kind, hold: HOLD[kind], side: random() < 0.5 ? -1 : 1 };
  });
}

function layout(width, height) {
  return { x: width / 2, y: height / 2, scale: Math.min(width / 335, height / 361) };
}

function hitSpot(spots, mask, x, y, scale) {
  let nearest = -1, distance = Infinity;
  spots.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.y - y);
    if (!(mask & (1 << i)) && d < Math.max(22 / scale, p.r * 1.65) && d < distance) {
      nearest = i;
      distance = d;
    }
  });
  return nearest;
}

module.exports = { FACES, makeBoard, layout, hitSpot };
