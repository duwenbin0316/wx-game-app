// 星夜木作台。景色只在进入菜单或尺寸变化时绘制，游戏中不占用动画帧。
const { rng, poly, drawCube, drawCastShadow } = require('../../utils/wood-art.js');

const COLORS = {
  I: '#41C9D2', O: '#F6C048', T: '#AE80E8', S: '#78C679',
  Z: '#EA6057', J: '#538BEB', L: '#F58B42', X: '#88969A',
};

function glow(g, x, y, r, rgb, opacity) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `rgba(${rgb},${opacity})`);
  light.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = light;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function star(g, x, y, r) {
  g.fillStyle = '#FFF1BF';
  poly(g, [x, y - r, x + r * 0.22, y - r * 0.2, x + r * 0.8, y,
    x + r * 0.22, y + r * 0.2, x, y + r, x - r * 0.22, y + r * 0.2,
    x - r * 0.8, y, x - r * 0.22, y - r * 0.2]);
  g.fill();
}

function pine(g, x, y, h, color, random) {
  g.fillStyle = color;
  g.fillRect(x - h * 0.018, y - h * 0.5, h * 0.036, h * 0.51);
  for (let i = 0; i < 6; i++) {
    const w = h * (0.058 + i * 0.022);
    const top = y - h + i * h * 0.12;
    const base = top + h * 0.29;
    poly(g, [x, top, x - w, base, x - w * 0.42, base - h * 0.035,
      x - w * 0.52, base + random() * 2, x, base - h * 0.018,
      x + w * 0.65, base + random() * 2, x + w * 0.45, base - h * 0.038,
      x + w, base - 1]);
    g.fill();
  }
}

function cabin(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#301E21';
  g.fillRect(13, -30, 5, 13);
  g.fillRect(-15, -15, 38, 15);
  g.fillStyle = '#743C25';
  poly(g, [-15, 0, -15, -16, -4, -29, 7, -16, 7, 0]);
  g.fill();
  g.fillStyle = '#112432';
  poly(g, [-4, -30, 15, -30, 28, -14, 8, -14]);
  g.fill();
  g.lineWidth = 2.6;
  g.strokeStyle = '#94C7C6';
  g.beginPath();
  g.moveTo(-19, -14);
  g.lineTo(-4, -31);
  g.lineTo(15, -31);
  g.lineTo(28, -15);
  g.stroke();
  g.lineTo(9, -15);
  g.lineTo(-4, -31);
  g.stroke();
  [-8, -3, 11, 16].forEach(left => {
    g.fillStyle = '#FFDB82';
    g.fillRect(left, -12, 3.6, 7);
    glow(g, left + 2, -9, 10, '255,145,36', 0.36);
  });
  g.restore();
}

function paintNight(g, width, height) {
  if (!width || !height) return;
  const rand = rng(925);
  const w = 390;
  const h = height * w / width;
  g.save();
  g.scale(width / w, width / w);
  const sky = g.createLinearGradient(0, 0, 0, h);
  ['#0E222C', '#14354D', '#23627B', '#65ADA9', '#F7B570'].forEach((color, i) => sky.addColorStop(i / 4, color));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const mx = 342, my = h * 0.27, mr = Math.min(20, h * 0.075);
  glow(g, mx, my, mr * 4, '255,228,161', 0.24);
  glow(g, mx, my, mr * 1.8, '255,214,119', 0.35);
  g.fillStyle = '#FFF1BE';
  g.beginPath();
  g.arc(mx, my, mr, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(246,186,100,0.19)';
  [[-0.45, 0.1, 0.23], [-0.2, 0.42, 0.12], [0.42, -0.5, 0.18]].forEach(([x, y, size]) => {
    g.beginPath();
    g.arc(mx + x * mr, my + y * mr, mr * size, 0, Math.PI * 2);
    g.fill();
  });
  for (let i = 0; i < 142; i++) {
    const x = rand() * w, y = rand() * h * 0.7;
    if (Math.hypot(x - mx, y - my) < mr * 1.2) continue;
    const r = rand() + 0.4;
    g.globalAlpha = 0.32 + 0.65 * rand();
    g.fillStyle = '#FFF3CE';
    g.fillRect(x, y, r, r);
  }
  g.globalAlpha = 1;
  [[40, 0.26, 5], [94, 0.44, 3], [149, 0.08, 3], [283, 0.36, 4], [369, 0.09, 2.5]].forEach(([x, y, r]) => {
    glow(g, x, y * h, 3 * r, '255,231,155', 0.25);
    star(g, x, y * h, r);
  });

  // 山脊背光面、积雪和向湖心收束的三层杉林。
  const horizon = h * 0.755;
  const mountain = (x, y, radius, color, shade) => {
    g.fillStyle = color;
    poly(g, [x - radius, horizon, x - radius * 0.28, y + (horizon - y) * 0.18, x, y, x + radius, horizon]);
    g.fill();
    g.fillStyle = shade;
    poly(g, [x, y, x + radius * 0.18, y + (horizon - y) * 0.32, x + radius * 0.09, y + (horizon - y) * 0.31,
      x + radius * 0.42, horizon, x + radius, horizon]);
    g.fill();
    g.fillStyle = '#92C8C5';
    poly(g, [x - radius * 0.28, y + (horizon - y) * 0.18, x, y, x + radius * 0.25, y + (horizon - y) * 0.25,
      x + radius * 0.07, y + (horizon - y) * 0.13, x - 2, y + (horizon - y) * 0.18, x - 6, y + (horizon - y) * 0.1]);
    g.fill();
  };
  mountain(143, h * 0.59, 84, '#498992', '#356C7B');
  mountain(282, h * 0.45, 106, '#4B8993', '#2E6076');
  mountain(66, h * 0.41, 120, '#346A7E', '#478490');
  mountain(365, h * 0.49, 90, '#285469', '#3B7987');
  g.fillStyle = '#286073';
  g.fillRect(0, horizon - 1, w, h - horizon + 1);
  for (let i = 0; i < 110; i++) {
    g.fillStyle = i % 4 ? 'rgba(147,220,206,.28)' : 'rgba(255,222,139,.66)';
    g.fillRect(105 + rand() * 160, horizon + rand() * h * 0.22, 2 + 18 * rand(), 0.85);
  }
  ['#244E60', '#153946', '#0C2934'].forEach((color, layer) => {
    for (let x = 0; x <= w + 5; x += 2 + layer * 2) {
      const edge = Math.abs(x / w - 0.5) * 2;
      if (edge < layer * 0.16) continue;
      const y = horizon + layer * h * 0.058 - edge * h * 0.09 + Math.sin(x * 0.05) * 3;
      const size = (0.02 + edge * edge * 0.24) * h * (rand() + 0.3) * (0.52 + layer * 0.35);
      pine(g, x, y, size, color, rand);
      g.fillRect(x - 1, y - 2, 8, h - y + 2);
    }
  });
  cabin(g, 109, horizon + 1, Math.min(1.1, h / 260));
  const c = Math.min(26, h / 11);
  const depth = c * 0.22;
  const cube = (x, y, key) => drawCube(g, x, y, c, depth, COLORS[key], rand, { fine: true });
  // 逐行拼出凹槽，正好容纳悬在上方的 T 形木块。
  const stack = ['JJ...........OO', 'JSS.........LOO', 'JZSSII...LLLLZZ', 'ZZIIISS.SJJJZZT'];
  const left = (w - c * 15) / 2 - depth / 2;
  const bottom = h - c * 0.46;
  stack.forEach((row, index) => {
    const y = bottom + c * (index - 3);
    for (let i = -5; i < 20; i++) {
      const key = row[Math.max(0, Math.min(14, i))];
      if (key !== '.') cube(left + i * c, y, key);
    }
  });
  const cx = left + 7 * c;
  const cy = bottom - c * 4.15;
  glow(g, w / 2, cy + c, c * 2.8, '255,210,117', 0.32);
  const tee = [[-1, 0], [0, 0], [1, 0], [0, 1]];
  tee.forEach(([x, y]) => drawCastShadow(g, cx + x * c, cy + y * c, c, depth, 2));
  tee.forEach(([x, y]) => cube(cx + x * c, cy + y * c, 'T'));
  star(g, cx - c, cy + 2, 6);
  star(g, cx + 2.4 * c, cy + 1.45 * c, 4);
  g.restore();
}

module.exports = { COLORS, paintNight, star, glow };
