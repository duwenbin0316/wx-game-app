const { rng } = require('../../utils/wood-art');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ZONES = ['鼻翼侧缘', '鼻尖外侧', '鼻翼上缘'];
const SITES = [[-42, 14], [12, -40], [51, 5], [-62, -45], [-11, 63], [59, -45], [-6, 7], [-83, 3]];

function makeBoard(round, saved) {
  const random = rng(round * 7919 + 43);
  const sites = SITES.slice();
  for (let i = sites.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [sites[i], sites[j]] = [sites[j], sites[i]];
  }
  return sites.slice(0, 4 + (round - 1) % 3).map(([x, y], i) => {
    const kind = (i + round - 1) % 3;
    const limit = [36, 50, 63][kind];
    const s = Array.isArray(saved) && saved[i] || {};
    const exposed = Number.isFinite(s.exposed) ? clamp(s.exposed, 0, 1) : 0;
    const validPull = exposed === 1 && Number.isFinite(s.dx) && Number.isFinite(s.dy) && Math.hypot(s.dx, s.dy) < limit;
    return {
      x: x + random() * 8 - 4, y: y + random() * 8 - 4, kind, limit,
      resistance: [23, 31, 39][kind], radius: 4 + kind * 0.65,
      exposed, done: s.done === true, dx: validPull ? s.dx : 0, dy: validPull ? s.dy : 0,
    };
  });
}

function layout(width, height) {
  return { x: width / 2, y: height / 2, scale: Math.min((width - 12) / 320, (height - 12) / 320) };
}

// 按下时选定离两根手指和毛孔都远的角落，拖动途中固定镜框。
function placeLoupe(width, height, spot, a, b, start) {
  const radius = Math.min(80, Math.min(width, height) * 0.19);
  const inset = radius + 9;
  const m = layout(width, height);
  let best, clearance = -Infinity;
  for (const x of [inset, width - inset]) {
    for (const y of [inset, height - inset]) {
      const distance = p => Math.hypot(x - m.x - p.x * m.scale, y - m.y - p.y * m.scale);
      const space = Math.min(distance(a), distance(b), distance(spot));
      if (space > clearance) {
        best = { x, y, radius, spot, start, close: Infinity };
        clearance = space;
      }
    }
  }
  return best;
}

function tip(p) {
  return { x: p.x + p.exposed * 2 + p.dx, y: p.y - p.exposed * 12 + p.dy };
}

function hit(spots, point, scale, selected) {
  let best = -1, score = Infinity;
  spots.forEach((p, i) => {
    if (p.done) return;
    const anchor = p.exposed === 1 ? tip(p) : p;
    const d = Math.hypot(point.x - anchor.x, point.y - anchor.y);
    const radius = Math.max(19 / scale, p.exposed === 1 ? 18 : 35);
    if (d <= radius && d - (i === selected ? 5 : 0) < score) {
      score = d - (i === selected ? 5 : 0);
      best = i;
    }
  });
  return best;
}

// 所需行程随露出量递增。从已有进度换算回行程，分几次推也接得上。
function pushExposure(p, start, distance) {
  if (distance <= 0) return start;
  const stiffness = 0.19 + 0.07 * p.kind;
  const travel = start * (1 + stiffness * start) + distance / p.resistance;
  if (travel >= 1 + stiffness) return 1;
  return 2 * travel / (1 + Math.sqrt(1 + 4 * stiffness * travel));
}

// 自由端总是跟随手指；越接近脱离，单位拖动能带出的长度越短。
function pull(p, start, point) {
  const vx = point.x - start.x, vy = point.y - start.y;
  const ax = start.dx + 2, ay = start.dy - 12;
  const along = (vx * ax + vy * ay) / Math.hypot(ax, ay);
  if (along < -2) return false;
  // 用同一个弹性曲线正反换算，分几次拖也能接上原来的阻力。
  const stretch = 1 + 0.26 * Math.hypot(start.dx, start.dy) / p.limit;
  const dx = start.dx * stretch + vx * 0.94, dy = start.dy * stretch + vy * 0.94;
  // 快速划动可能一帧越过脱离点，回弹从实际脱离长度开始。
  const length = Math.hypot(dx, dy);
  const detached = length >= 1.26 * p.limit;
  const ratio = detached ? p.limit / length : 2 / (1 + Math.sqrt(1 + 1.04 * length / p.limit));
  p.dx = dx * ratio;
  p.dy = dy * ratio;
  return detached;
}

module.exports = { ZONES, clamp, layout, placeLoupe, makeBoard, tip, hit, pushExposure, pull };
