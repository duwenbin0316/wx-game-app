const { rng } = require('../../utils/wood-art');
const { tip } = require('./board');
const TAU = 2 * Math.PI;
const LENS = 141;

function oval(g, x, y, rx, ry, fill) {
  g.save(); g.translate(x, y); g.scale(rx, ry);
  g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.restore();
  g.fillStyle = fill; g.fill();
}
function line(g, x, y, cx, cy, ex, ey, color, width) {
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, ex, ey);
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.stroke();
}
function shade(g, x, y, r, inner, outer) {
  const fill = g.createRadialGradient(x, y, 0, x, y, r);
  fill.addColorStop(0, inner); fill.addColorStop(1, outer);
  return fill;
}

// 检视镜的图像与局部形变共用这组纹理坐标。
function photoBox(round) {
  const zone = (round - 1) % 3;
  return { x: -LENS - [5, 22, 12][zone], y: -LENS - [5, 10, 29][zone], side: 2 * LENS + [10, 34, 40][zone] };
}

function drawBase(g, photo, round) {
  oval(g, 0, 3, 158, 158, '#162b25');
  const edge = g.createLinearGradient(-114, -116, 125, 124);
  edge.addColorStop(0, '#ead0aa'); edge.addColorStop(0.45, '#b5875e'); edge.addColorStop(1, '#78563d');
  oval(g, 0, 0, 156, 156, edge);
  g.save(); g.clip();
  const random = rng(103);
  for (let i = -158; i < 160; i += 2.3) {
    line(g, -160, i + 14, -22, i - 11 + 5 * Math.sin(i / 19), 160, i - 9, 'rgba(82,51,36,.18)', random() * 0.7 + 0.35);
  }
  g.restore();
  oval(g, 0, 0, 149, 149, '#263b33');
  for (let i = 0; i < 96; i++) {
    const a = i * TAU / 96, r = i % 8 ? 145.8 : 143.7;
    g.beginPath(); g.moveTo(r * Math.cos(a), r * Math.sin(a)); g.lineTo(147.4 * Math.cos(a), 147.4 * Math.sin(a));
    g.lineWidth = i % 8 ? 0.65 : 1.2; g.strokeStyle = '#c1b89a'; g.stroke();
  }
  oval(g, 0, 0, LENS, LENS, '#d49c7c');
  g.save(); g.clip();
  const b = photoBox(round);
  if (photo) g.drawImage(photo, b.x, b.y, b.side, b.side);
  else {
    oval(g, -28, 2, 150, 142, shade(g, -35, -22, 145, '#f2c3a1', '#c48f70'));
    oval(g, -66, 84, 28, 12, '#905f47');
    for (let i = 0; i < 550; i++) oval(g, random() * 282 - 141, random() * 282 - 141, 0.5, 0.4, '#c58f70');
  }
  g.restore();
}

// 只重采样孔周的纹理。边界位移为零，向内推时皮纹随两侧指腹收拢。
function deform(g, photo, round, p, force, angle) {
  if (!photo || force < 0.015) return;
  const b = photoBox(round), radius = 32, step = 8;
  const vertical = Math.abs(Math.sin(angle)) > 0.71;
  const k = photo.width / b.side;
  const bend = (x, y) => x * (1 - force * 0.43 * (1 - (x / radius) ** 2) ** 2 * (1 - (y / radius) ** 2) ** 2);
  for (let y = -radius; y < radius; y += step) {
    for (let x = -radius; x < radius; x += step) {
      const u = bend(x, y + step / 2), v = bend(x + step, y + step / 2);
      const sx = p.x + (vertical ? y : x), sy = p.y + (vertical ? x : y);
      g.drawImage(photo, (sx - b.x) * k, (sy - b.y) * k, step * k, step * k,
        p.x + (vertical ? y : u), p.y + (vertical ? u : y), (vertical ? step : v - u) + 0.12, (vertical ? v - u : step) + 0.12);
    }
  }
}

function drawCore(g, p, x, y, endX, endY) {
  const bend = (p.kind - 0.65) * (4 + 0.095 * Math.hypot(endX - x, endY - y));
  const cx = (x + endX) / 2 + bend, cy = (y + endY) / 2 + 1;
  const w = p.radius * 0.89;
  line(g, x + 1, y + 1, cx + 2, cy + 2, endX + 1, endY + 2, 'rgba(77,46,30,.26)', w + 1.7);
  line(g, x, y, cx, cy, endX, endY, '#cda875', w + 0.8);
  line(g, x - 0.45, y, cx - 0.5, cy, endX, endY, '#f6deb1', w - 0.8);
  line(g, x - w * 0.22, y, cx - w * 0.24, cy, endX - 0.65, endY, 'rgba(255,250,218,.76)', w * 0.18);
  const cap = g.createRadialGradient(endX - 0.65, endY - 0.7, 0, endX, endY, w * 0.64);
  cap.addColorStop(0, '#ab8666');
  cap.addColorStop(0.62, '#654736');
  cap.addColorStop(1, '#402f24');
  oval(g, endX, endY, w * 0.62, w * 0.49, cap);
  oval(g, endX - 0.5, endY - 0.6, w * 0.19, w * 0.10, '#e4c59d');
}

function drawPore(g, p) {
  const r = p.radius;
  if (p.done) {
    oval(g, p.x, p.y, r * 0.7, r * 0.43, '#b78167');
    line(g, p.x - r * 0.52, p.y + 0.8, p.x, p.y + r * 0.64, p.x + r * 0.60, p.y, '#e7b99a', 1.1);
    return;
  }
  oval(g, p.x, p.y, r * 3.3, r * 3, shade(g, p.x, p.y, r * 3.2, 'rgba(163,83,62,.48)', 'rgba(180,106,84,0)'));
  const mouth = g.createRadialGradient(p.x - 1, p.y - 1, 0, p.x, p.y, r * 1.32);
  mouth.addColorStop(0,'#514239'); mouth.addColorStop(0.48,'#694d3b'); mouth.addColorStop(0.65,'#b78361');
  mouth.addColorStop(0.87,'rgba(218,159,122,.64)'); mouth.addColorStop(1,'rgba(235,177,144,0)');
  oval(g, p.x, p.y, r * 1.35, r * 1.12, mouth);
  if (p.exposed > 0) {
    const end = tip(p);
    drawCore(g, p, p.x, p.y, end.x, end.y);
  }
}

function guide(g, p, force, angle) {
  g.save(); g.translate(p.x, p.y); g.rotate(angle);
  for (const side of [-1, 1]) {
    const x = side * (29 - force * 12);
    line(g, x, -7, x - side * 5, 0, x, 7, 'rgba(106,64,42,.57)', 2.6);
    line(g, x - side, -7, x - side * 6, 0, x - side, 6, '#fff2cc', 1.5);
    if (force > 0) oval(g, x + side * 5, 1, 8, 9, shade(g, x + side * 5, 1, 9, 'rgba(145,77,60,.28)', 'rgba(188,115,94,0)'));
  }
  g.restore();
}

function tweezers(g, end, gripping) {
  g.save(); g.translate(end.x, end.y); g.rotate(-0.87);
  const gap = gripping ? 1.4 : 4.8;
  for (const side of [-1,1]) {
    g.save(); g.scale(1, side);
    const steel = g.createLinearGradient(0, -2, 18, 9);
    steel.addColorStop(0, '#59615c'); steel.addColorStop(0.32, '#e5e9dc');
    steel.addColorStop(0.47, '#95a7a0'); steel.addColorStop(0.72, '#e2e5d6'); steel.addColorStop(1, '#68756f');
    g.beginPath();
    g.moveTo(0, gap);
    g.quadraticCurveTo(10, gap + 0.5, 20, 5.3);
    g.quadraticCurveTo(40, 7.6, 62, 0.8);
    g.lineTo(62, 3.6);
    g.quadraticCurveTo(41, 11.3, 20, 8.3);
    g.quadraticCurveTo(11, 5.8, 0, gap + 1.1);
    g.closePath(); g.fillStyle = steel; g.fill();
    g.lineWidth = 0.55; g.strokeStyle = '#5f6458'; g.stroke();
    g.restore();
  }
  line(g, 48, 0, 62, 0, 76, 0, '#7e593c', 7);
  line(g, 49, -0.6, 62, -0.9, 75, -0.6, '#c6986a', 5.8);
  line(g, 50, -1.4, 63, -2.1, 74, -1.2, '#e5bf8e', 0.8);
  oval(g, 53, 0, 1.1, 1.1, '#856640');
  g.restore();
}

function drawSnap(g, effect, t) {
  const { spot, end } = effect;
  const arc = Math.sin(t * Math.PI);
  const free = { x: end.x + arc * 4, y: end.y - arc * 7 };
  const recoil = (1 - (1 - t) ** 4) * 0.78;
  g.save();
  g.globalAlpha *= 1 - t * t;
  drawCore(g, spot, spot.x + (end.x - spot.x) * recoil,
    spot.y + (end.y - spot.y) * recoil, free.x, free.y);
  tweezers(g, free, true);
  g.restore();
}

function drawLoupe(g, lens, visibility, photo, round, drawScene) {
  const p = lens.spot, end = tip(p);
  const scale = lens.radius / 70 * (0.78 + visibility * 0.22);
  g.save();
  g.translate(lens.x, lens.y);
  g.scale(scale, scale);
  g.globalAlpha *= visibility;
  oval(g, 0, 5, 77, 77, shade(g, 0, 5, 77, 'rgba(19,25,18,.65)', 'rgba(19,25,18,0)'));
  oval(g, 0, 2, 70, 70, '#152f29');
  const brass = g.createLinearGradient(-42, -59, 36, 60);
  brass.addColorStop(0, '#fff3c8');
  brass.addColorStop(0.4, '#b58c59');
  brass.addColorStop(0.72, '#805839');
  brass.addColorStop(1, '#e7c28a');
  oval(g, 0, 0, 70, 70, brass);
  oval(g, 0, 0, 67.5, 67.5, '#183e35');
  oval(g, 0, 0, 60, 60, brass);
  g.save();
  oval(g, 0, 0, 59, 59, '#d59d7b');
  g.clip();
  // 镜头对准孔口与镊尖的中点。长芯拉伸时逐渐拉远，让两端始终在镜内。
  const length = Math.hypot(end.x - p.x, end.y - p.y);
  const zoom = Math.min(4.2, 100 / (length + 10));
  g.scale(zoom, zoom);
  g.translate(-(p.x + end.x) / 2, -(p.y + end.y) / 2);
  if (photo) {
    const b = photoBox(round);
    g.drawImage(photo, b.x, b.y, b.side, b.side);
  }
  drawScene();
  g.restore();

  const glass = g.createRadialGradient(0, 0, 42, 0, 0, 59);
  glass.addColorStop(0, 'rgba(69,42,19,0)');
  glass.addColorStop(1, 'rgba(69,42,19,.3)');
  oval(g, 0, 0, 59, 59, glass);
  g.beginPath();
  g.arc(0, 0, 54, 3.75, 4.38);
  g.lineWidth = 2.5;
  g.strokeStyle = 'rgba(255,252,221,.55)';
  g.lineCap = 'round';
  g.stroke();

  // 上半程显示露头进度，下半程显示实际拔出长度。
  const progress = p.done ? 1 : (p.exposed + Math.hypot(p.dx, p.dy) / p.limit) / 2;
  const angle = TAU * (progress - 0.25);
  g.beginPath();
  for (let i = 0; i < 40; i++) {
    const a = i * TAU / 40;
    const radius = i % 5 ? 0.65 : 1.3;
    const x = 64 * Math.cos(a), y = 64 * Math.sin(a);
    g.moveTo(x + radius, y);
    g.arc(x, y, radius, 0, TAU);
  }
  g.fillStyle = '#b5b59a';
  g.fill();
  g.beginPath();
  g.arc(0, 0, 64, -TAU / 4, angle);
  g.lineWidth = 3;
  g.strokeStyle = '#99edd1';
  g.stroke();
  oval(g, 64 * Math.cos(angle), 64 * Math.sin(angle), 2.8, 2.8, '#fff3bd');
  g.restore();
}

module.exports = { drawBase, deform, drawPore, drawSnap, drawLoupe, guide, tweezers };
