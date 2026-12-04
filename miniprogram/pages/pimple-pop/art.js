const { rng } = require('../../utils/wood-art');
const TAU = Math.PI * 2;

function oval(g, x, y, rx, ry, fill) {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.restore();
  g.fillStyle = fill;
  g.fill();
}

function radial(g, x, y, radius, stops, dx = 0, dy = 0) {
  const fill = g.createRadialGradient(x + dx, y + dy, 0, x, y, radius);
  stops.forEach(([offset, color]) => fill.addColorStop(offset, color));
  return fill;
}

function line(g, x, y, cx, cy, ex, ey, color, width) {
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(cx, cy, ex, ey);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.stroke();
}

// 松木盒与织物发带只在换盘、调整画布时绘制。
function drawBase(g, face) {
  oval(g, 6, 17, 154, 160, radial(g, 4, 16, 163, [[0.78,'rgba(88,57,35,.24)'],[1,'rgba(88,57,35,0)']]));
  oval(g, 0, 5, 151, 160, '#b38668');
  const wood = g.createLinearGradient(-140, -120, 125, 110);
  wood.addColorStop(0, '#f0d7ae');
  wood.addColorStop(0.45, '#daba8f');
  wood.addColorStop(1, '#c8a076');
  oval(g, 0, 0, 151, 159, wood);
  g.save();
  g.clip();
  const random = rng(817);
  for (let i = 0; i < 96; i++) {
    const y = -165 + i * 3.5;
    line(g, -160, y, -20 + 70 * Math.sin(i * 0.12), y - 15, 160, y + 8, 'rgba(121,83,52,.12)', 0.55 + random() * 0.5);
  }
  g.restore();
  oval(g, 0, -1, 140, 148, '#a87e5f');
  oval(g, 0, -2, 136.5, 144, radial(g, 0, -2, 146, [[0,face.light],[0.59,face.skin],[0.95,face.edge],[1,'#ae765d']], -47, -55));
  g.save();
  g.clip();
  for (let i = 0; i < 750; i++) {
    const x = random() * 274 - 137, y = random() * 290 - 146;
    oval(g, x, y, 0.32 + random() * 0.48, 0.42, i % 3 ? 'rgba(137,73,61,.11)' : 'rgba(255,245,219,.24)');
  }
  for (const x of [-71, 71]) {
    oval(g, x, 24, 38, 30, radial(g, x, 24, 38, [[0,'rgba(222,110,99,.31)'],[1,'rgba(222,110,99,0)']]));
    for (let i = 0; i < 9; i++) {
      oval(g, x + random() * 27 - 13, 12 + random() * 21, 0.9, 0.72, 'rgba(159,91,64,.35)');
    }
  }

  g.beginPath();
  g.moveTo(-145, -105);
  g.quadraticCurveTo(-12, -69, 143, -101);
  g.lineTo(145, -155);
  g.lineTo(-145, -155);
  g.closePath();
  g.fillStyle = face.wrap;
  g.fill();
  g.clip();
  for (let y = -150; y < -72; y += 3) {
    line(g, -142, y - 20, -9, y + 15, 142, y - 17, 'rgba(236,240,217,.36)', 1);
  }
  g.restore();

  // 发带偏侧的布结，留出额头的操作区域。
  g.save();
  g.translate(60, -114);
  g.rotate(0.26);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.beginPath();
    g.moveTo(0, 1);
    g.bezierCurveTo(8, -10, 22, -14, 23, -9);
    g.bezierCurveTo(27, 4, 22, 10, 17, 8);
    g.quadraticCurveTo(7, 5, 0, 1);
    g.fillStyle = face.wrap;
    g.fill();
    g.strokeStyle = 'rgba(62,87,70,.48)';
    g.lineWidth = 1.3;
    g.stroke();
    line(g, 2, 1, 12, -2, 17, -5, 'rgba(255,248,222,.45)', 1.4);
    g.restore();
  }
  oval(g, 0, 0, 5.3, 7.2, face.wrap);
  line(g, -2, -4, -3, 1, -1, 4, 'rgba(255,248,222,.55)', 1.3);
  g.restore();

  const nose = radial(g, 0, 17, 18, [[0,face.light],[0.54,face.skin],[0.85,face.edge],[1,'rgba(165,93,73,0)']], -5, -5);
  oval(g, 0, 17, 15, 12, nose);
  for (const x of [-7,7]) oval(g, x, 21, 1.6, 0.9, 'rgba(140,80,60,.41)');
}

function expression(g, squeeze, smile) {
  for (const side of [-1, 1]) {
    const x = side * 43;
    line(g, x - 11, -21, x, -14 - 10 * squeeze, x + 11, -22, '#65483d', 2.8);
    line(g, x - 8, -35, x + 1, -38 - 2 * squeeze, x + 8, -36, 'rgba(116,76,57,.58)', 1.8);
  }
  line(g, -10, 48, 0, 57 + smile * 8 - squeeze * 4, 10, 48, '#845449', 2.3);
}

function drawSpot(g, p, pressure, flat, angle) {
  const { x, y, kind } = p;
  if (flat >= 1) {
    oval(g, x, y, 3.8, 2.6, 'rgba(175,100,78,.17)');
    line(g, x - 2.3, y + 1.4, x, y + 2.4, x + 2.3, y + 1.2, 'rgba(255,224,193,.62)', 0.9);
    return;
  }
  const r = p.r * (1 - flat * 0.75);
  const raised = pressure * r * 0.27;
  g.save();
  g.globalAlpha = 1 - flat * 0.76;
  const rim = radial(g, x, y, r * 1.42, [[0,'rgba(177,82,68,.49)'],[0.62,'rgba(206,98,85,.35)'],[1,'rgba(205,100,82,0)']]);
  oval(g, x, y, r * 1.42, r * 1.32, rim);
  const top = radial(g, x, y - raised, r, [[0,'#ffe0c1'],[0.38,'#f9baa3'],[0.7,'#eaa18e'],[0.94,'#ca8777'],[1,'rgba(206,134,117,0)']], -r * 0.32, -r * 0.37);
  oval(g, x, y - raised, r * (1 - pressure * 0.17), r * (0.89 + pressure * 0.09), top);
  const tipY = y - r * 0.24 - raised;
  oval(g, x, tipY, kind === 1 ? 3 : 4.3, 2.9, kind === 1 ? '#8d6250' : '#f7dbaa');
  oval(g, x - 0.8, tipY - 0.6, kind === 1 ? 1.2 : 3, 1.6, kind === 1 ? '#ad8468' : '#fff4d9');
  if (pressure > 0) {
    g.save();
    g.translate(x, y);
    g.rotate(angle || 0);
    for (const sign of [-1,1]) {
      const offset = (1.52 - pressure * 0.45) * r * sign;
      line(g, offset, -6, offset - sign * 5, 0, offset, 7, 'rgba(150,79,64,' + (pressure * 0.55) + ')', 1.5);
    }
    g.beginPath();
    g.arc(0, 0, r * 1.68, -Math.PI / 2, -Math.PI / 2 + pressure * TAU);
    g.strokeStyle = '#fff1cb';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }
  g.restore();
}

// 芯先从孔口挤出，再脱离表面，最后随柔光消散。
function discharge(g, p, t) {
  const release = Math.min(1, t / 0.28);
  const flight = Math.max(0, (t - 0.28) / 0.72);
  const x = p.x + p.side * flight * 18;
  const y = p.y - 4 - release * 7 - Math.sin(Math.PI * flight * 0.85) * 24;
  g.save();
  g.globalAlpha = 1 - flight * flight;
  g.translate(x, y);
  g.rotate(flight * p.side * 0.9);
  const length = (p.kind === 2 ? 19 : 10) * release;
  const width = p.kind === 1 ? 4.5 : 6;
  const tip = p.kind === 1 ? '#ba916a' : '#fff1c7';
  line(g, 0, 0, p.side * 9 * release, -length * 0.5, p.side * 2, -length, '#d3aa82', width + 1.5);
  line(g, -0.5, -0.5, p.side * 9 * release - 1, -length * 0.5 - 1, p.side * 2 - 1, -length - 1, tip, width);
  oval(g, p.side * 2 - 1, -length - 1, width * 0.51, width * 0.48, tip);
  g.restore();
}

module.exports = { drawBase, expression, drawSpot, discharge };
