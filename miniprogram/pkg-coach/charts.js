function draw(page, id, paint) {
  wx.createSelectorQuery().in(page).select('#' + id).fields({ node: true, size: true }).exec(res => {
    if (!res || !res[0] || !res[0].node) return;
    const { node, width, height } = res[0];
    const ratio = wx.getSystemInfoSync().pixelRatio || 1;
    node.width = width * ratio;
    node.height = height * ratio;
    const ctx = node.getContext('2d');
    ctx.scale(ratio, ratio);
    paint(ctx, width, height);
  });
}

function rings(page) {
  draw(page, 'rings', (ctx, w) => {
    ctx.lineWidth = w * 0.103;
    ctx.lineCap = 'round';
    page.data.rings.forEach(({ value, goal }, i) => {
      const r = w * (0.44 - i * 0.126);
      const color = ['#ff3979', '#bbf938', '#49dcff'][i];
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, r, 0, 2 * Math.PI);
      ctx.globalAlpha = 0.22;
      ctx.stroke();
      ctx.globalAlpha = 1;
      const start = -Math.PI / 2;
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, r, start, start + Math.PI * 2 * Math.min(1, value / goal));
      ctx.stroke();
    });
  });
}

function trend(page) {
  draw(page, 'trend', (ctx, w, h) => {
    const points = page.data.points;
    if (!points.length) return;
    const values = points.map(p => p.kg);
    const low = Math.min(...values) - 0.2;
    const high = Math.max(...values) + 0.2;
    const start = points[0].day;
    const span = points[points.length - 1].day - start;
    ctx.font = '12px sans-serif';
    for (let i = 0; i <= 2; i++) {
      const y = 12 + (h - 24) * i / 2;
      ctx.fillStyle = '#aaaab4';
      ctx.fillText((high - (high - low) * i / 2).toFixed(1), 0, y + 4);
      ctx.fillStyle = '#343438';
      ctx.fillRect(43, y, w - 43, 1);
    }
    ctx.strokeStyle = '#bbf938';
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach(({ day, kg }, i) => {
      const x = 50 + (w - 58) * (span ? (day - start) / span : 0.5);
      const y = 12 + (h - 24) * (high - kg) / (high - low);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      ctx.fillStyle = '#bbf938';
      ctx.fillRect(x - 3, y - 3, 6, 6);
    });
    ctx.stroke();
  });
}

module.exports = { rings, trend };
