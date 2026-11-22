// 毫秒时间轴驱动动画和接触声；掉帧时直接取当前位置。
const STAGGER = 80;
const SETTLE = 76;
const PICKUP = 130;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;

function liftAt(lift, now) {
  if (!lift) return 0;
  const t = clamp((now - lift.start) / PICKUP);
  return mix(lift.from, lift.to, 1 - (1 - t) ** 3);
}

function transferFrame(board, metrics, move, now) {
  const from = metrics.positions[move.from], to = metrics.positions[move.to];
  const r = metrics.radius;
  const elapsed = Math.max(0, now - move.start);
  const liftMs = 105;
  const travelMs = 90 + Math.min(125, Math.hypot(to.x - from.x, to.top - from.top) * 0.32);
  const insertAt = liftMs + travelMs;
  const hitAt = insertAt + 110;
  const contacts = Math.min(move.count, Math.max(0, 1 + Math.floor((elapsed - hitAt) / STAGGER)));
  const lastHit = hitAt + (move.count - 1) * STAGGER;
  const nuts = [];
  for (let i = 0; i < move.count; i++) {
    const time = Math.max(0, elapsed - i * STAGGER);
    const src = board[move.from].length - 1 - i, dst = board[move.to].length + i;
    const start = from.y - r * (0.6 + 0.72 * move.lift) - src * from.step;
    const end = to.y - r * 0.6 - dst * to.step;
    const lift = smooth(clamp(time / liftMs));
    const travel = smooth(clamp((time - liftMs) / travelMs));
    const insert = clamp((time - insertAt) / (hitAt - insertAt));
    const settle = clamp((time - hitAt) / SETTLE);
    const arc = Math.sin(Math.PI * travel);
    const clearance = r * 1.02;
    const departure = mix(start, from.top - clearance, lift);
    const approach = mix(departure, to.top - clearance, travel) - arc * r * 0.48;
    const y = mix(approach, end, insert * insert) - r * 0.13 * Math.sin(Math.PI * settle) * (1 - settle);
    const variant = move.from + src;
    const endPhase = ((move.to + dst) % 3 - variant % 3) * Math.PI / 18;
    nuts.push({
      x: mix(from.x, to.x, travel), y, variant,
      angle: Math.PI / 3 * lift + (Math.PI / 3 + endPhase) * insert,
      tilt: Math.sign(to.x - from.x) * 0.075 * Math.sin(2 * Math.PI * travel) * arc,
      floating: y < mix(from.top, to.top, travel),
    });
  }
  return {
    nuts: nuts.sort((a, b) => b.y - a.y), contacts, inserting: elapsed >= insertAt,
    sealing: elapsed >= lastHit, settle: clamp((elapsed - lastHit) / SETTLE),
    done: elapsed >= lastHit + SETTLE,
  };
}

module.exports = { liftAt, transferFrame, PICKUP };
