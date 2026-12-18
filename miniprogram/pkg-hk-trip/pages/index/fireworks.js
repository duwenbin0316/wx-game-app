// 2027 维多利亚港跨年烟花 Canvas 2D 互动彩蛋（轻点夜空可随时补发礼花）
const PALETTES = [
  ['#FDE68A', '#F59E0B', '#FFFBEB'],
  ['#FDA4AF', '#F43F5E', '#FFE4E6'],
  ['#6EE7B7', '#10B981', '#ECFDF5'],
  ['#C4B5FD', '#8B5CF6', '#F5F3FF'],
  ['#FDBA74', '#EA580C', '#FFF7ED']
];

const SKYLINE = [
  [0.02, 0.10, 0.06], [0.09, 0.16, 0.05], [0.15, 0.12, 0.06],
  [0.22, 0.24, 0.055], [0.29, 0.15, 0.06], [0.36, 0.19, 0.05],
  [0.43, 0.27, 0.05], [0.50, 0.14, 0.07], [0.58, 0.21, 0.055],
  [0.65, 0.13, 0.06], [0.73, 0.23, 0.05], [0.80, 0.16, 0.06],
  [0.88, 0.12, 0.055], [0.94, 0.09, 0.05]
];

function createShow(canvas, width, height, dpr) {
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const horizon = height * 0.72;
  const stars = Array.from({ length: 42 }, () => ({
    x: Math.random() * width,
    y: Math.random() * horizon * 0.85,
    r: 0.7 + Math.random() * 1.3,
    phase: Math.random() * Math.PI * 2
  }));

  const rockets = [];
  const sparks = [];
  let rafId = 0;
  let running = true;
  let tick = 0;

  function burst(x, y) {
    const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const count = 44 + Math.floor(Math.random() * 24);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const speed = 1.6 + Math.random() * 4.2;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: 0.013 + Math.random() * 0.011,
        size: 1.4 + Math.random() * 2.1,
        color: palette[i % palette.length]
      });
    }
  }

  function launch(tx, ty) {
    const sx = width * (0.2 + Math.random() * 0.6);
    const x = typeof tx === 'number' ? tx : width * (0.16 + Math.random() * 0.68);
    const y = typeof ty === 'number' ? ty : height * (0.16 + Math.random() * 0.34);
    const frames = 22 + Math.floor(Math.random() * 12);
    rockets.push({
      x: sx,
      y: horizon - 4,
      vx: (x - sx) / frames,
      vy: (y - (horizon - 4)) / frames,
      left: frames,
      color: '#FDE68A'
    });
  }

  function drawSkyline() {
    ctx.fillStyle = '#07141C';
    ctx.fillRect(0, horizon, width, height - horizon);

    // 港岛摩天楼剪影
    ctx.fillStyle = '#0B1D26';
    SKYLINE.forEach(([rx, rh, rw]) => {
      const bx = rx * width;
      const bw = rw * width;
      const bh = rh * height;
      ctx.fillRect(bx, horizon - bh, bw, bh);
      // 建筑顶微光
      ctx.fillStyle = 'rgba(250, 226, 186, 0.22)';
      ctx.fillRect(bx + 2, horizon - bh + 4, Math.max(2, bw - 4), 2);
      ctx.fillStyle = '#0B1D26';
    });

    // 海面反光横纹
    const waterGrad = ctx.createLinearGradient(0, horizon, 0, height);
    waterGrad.addColorStop(0, 'rgba(250, 210, 140, 0.12)');
    waterGrad.addColorStop(1, 'rgba(7, 16, 26, 0.92)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, horizon, width, height - horizon);
  }

  function frame() {
    if (!running) return;
    tick++;

    // 半透明夜空覆盖形成拖尾光迹
    ctx.fillStyle = 'rgba(8, 22, 30, 0.24)';
    ctx.fillRect(0, 0, width, horizon);

    // 闪烁星光
    stars.forEach(s => {
      const a = 0.25 + 0.45 * Math.sin(tick * 0.04 + s.phase);
      ctx.fillStyle = `rgba(255, 248, 225, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 自动节奏发射
    if (tick === 1 || tick === 14 || tick % 34 === 0) {
      launch();
    }

    // 更新礼花弹
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.x += r.vx;
      r.y += r.vy;
      r.left -= 1;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (r.left <= 0) {
        burst(r.x, r.y);
        rockets.splice(i, 1);
      }
    }

    // 更新烟花粒子
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.045;
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawSkyline();

    // 水面烟花倒影微光
    if (sparks.length) {
      ctx.globalAlpha = 0.24;
      for (let i = 0; i < sparks.length; i += 3) {
        const p = sparks[i];
        if (p.y < horizon) {
          const ry = horizon + (horizon - p.y) * 0.36;
          if (ry < height) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 4, ry, 8, 1.8);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    rafId = canvas.requestAnimationFrame(frame);
  }

  // 开场先放一朵大礼花营造仪式感
  burst(width * 0.5, height * 0.28);
  rafId = canvas.requestAnimationFrame(frame);

  return {
    launchAt(x, y) {
      burst(x, Math.min(y, horizon - 24));
    },
    stop() {
      running = false;
      if (rafId && canvas.cancelAnimationFrame) {
        canvas.cancelAnimationFrame(rafId);
      }
      rafId = 0;
    }
  };
}

module.exports = { createShow };
