// 大厅和棋桌共用的水墨山景，只在布局变化时绘制。
const { rng, poly, woodFill } = require('./wood-art');

function landscape(g, rand, hero) {
  const disk = g.createLinearGradient(0, 44, 0, 190);
  disk.addColorStop(0, '#D75536');
  disk.addColorStop(1, '#EFA366');
  g.fillStyle = disk;
  g.beginPath();
  g.arc(536, 108, 67, 0, Math.PI * 2);
  g.fill();

  // 不同尺度的起伏叠成山脊，山脚没入雾中。
  function ridge(points, color, base) {
    const ink = g.createLinearGradient(0, Math.min(...points.map(p => p[1])), 0, base);
    ink.addColorStop(0, color);
    ink.addColorStop(1, '#F6F0DF');
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(0, base);
    let rough = 0;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1];
      const [end, top] = points[i];
      for (let t = x; t < end; t += 2) {
        rough = rough * 0.84 + (rand() - 0.5) * 9;
        g.lineTo(t, y + (top - y) * (t - x) / (end - x) + rough);
      }
    }
    g.lineTo(750, base);
    g.fill();
  }
  ridge([[0, 160], [160, 226], [300, 171], [336, 182], [425, 110], [497, 163],
    [544, 135], [605, 165], [704, 66], [750, 108]], '#98AFA1', 250);
  ridge([[0, 172], [120, 215], [216, 180], [307, 233], [440, 188], [494, 204],
    [618, 128], [666, 150], [750, 85]], '#548579', 304);
  ridge([[0, 165], [65, 198], [110, 190], [212, 242], [357, 274], [530, 228],
    [680, 157], [750, 170]], '#2E6058', 344);

  // 飞鸟和石青色松枝。
  g.strokeStyle = '#253F39';
  g.lineCap = 'round';
  [[407, 69, 1], [442, 47, 0.7], [467, 62, 0.52]].forEach(([x, y, k]) => {
    g.beginPath();
    g.moveTo(x - 14 * k, y - 7 * k);
    g.quadraticCurveTo(x - 3 * k, y - 5 * k, x, y + 2 * k);
    g.quadraticCurveTo(x + 4 * k, y - 9 * k, x + 16 * k, y - 10 * k);
    g.lineWidth = 2.7 * k;
    g.stroke();
  });
  for (let i = 0; i < 53; i++) {
    const x = rand() < 0.5 ? rand() * 135 : 750 - rand() * 158;
    const y = 257 - Math.abs(x - 375) * 0.158 + rand() * 40;
    const h = 10 + 90 * rand() * Math.pow(Math.abs(x - 375) / 375, 4);
    g.fillStyle = 'rgba(24,69,60,0.58)';
    for (let j = 0; j < 6; j++) {
      const w = h * (0.04 + 0.02 * j);
      const ty = y - h + j * h * 0.135;
      poly(g, [x, ty, x - w, ty + h * 0.32, x, ty + h * 0.27, x + w, ty + h * 0.32]);
      g.fill();
    }
  }
  if (!hero) return;
  // 俯视一角，棋子压扁的比例小于棋盘，保留厚度。
  g.save();
  g.translate(473, 299);
  g.transform(1, -0.14, 0.58, 0.62, 0, 0);
  g.fillStyle = '#865431';
  g.fillRect(-330, -130, 780, 460);
  woodFill(g, -315, -135, 780, 430, '#E7BA79', rand, { lines: 33, contrast: 0.45, knot: 0 });
  g.strokeStyle = '#795537';
  g.lineWidth = 2;
  for (let i = -4; i <= 6; i++) {
    g.beginPath();
    g.moveTo(i * 68, -112);
    g.lineTo(i * 68, 245);
    g.stroke();
    if (i < -1 || i > 3) continue;
    g.beginPath();
    g.moveTo(-293, i * 68);
    g.lineTo(450, i * 68);
    g.stroke();
  }
  g.restore();
  [[1, -1, 0], [2, -1, 1], [-2, -1, 1], [-1, 0, 0], [0, 0, 1], [1, 0, 1],
    [2, 0, 0], [-2, 0, 0], [0, 1, 0], [-1, 1, 1], [2, 1, 1], [1, 2, 0]]
    .sort((a, b) => a[1] - b[1]).forEach(([c, r, light]) => {
      g.save();
      g.translate(473 + c * 68 + r * 39.44, 299 - c * 9.52 + r * 42.16);
      g.scale(1, 0.79);
      const shadow = g.createRadialGradient(9, 11, 14, 9, 11, 39);
      shadow.addColorStop(0, 'rgba(44,22,6,.75)');
      shadow.addColorStop(1, 'rgba(44,22,6,0)');
      g.fillStyle = shadow;
      g.fillRect(-32, -30, 82, 82);
      const stone = g.createRadialGradient(-10, -16, 1, 0, -7, 32);
      const tones = light ? ['#FFFFFF', '#FFFEF5', '#E5E2D4', '#B2A895'] : ['#9AABA8', '#384849', '#101E22', '#050E11'];
      tones.forEach((tone, i) => stone.addColorStop([0, 0.28, 0.8, 1][i], tone));
      g.fillStyle = stone;
      g.beginPath();
      g.arc(0, -7, 32, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
}

function paintScene(page, hero) {
  wx.createSelectorQuery().in(page).select('#landscape').fields({ node: true, size: true }).exec(res => {
    if (!res || !res[0] || !res[0].node || page._disposed) return;
    const { node, width, height } = res[0];
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const dpr = Math.min(3, info.pixelRatio || 2);
    node.width = Math.round(width * dpr);
    node.height = Math.round(height * dpr);
    const g = node.getContext('2d');
    g.scale(node.width / 750, node.height / 408);
    landscape(g, rng(4321), hero);
  });
}

module.exports = { paintScene };
