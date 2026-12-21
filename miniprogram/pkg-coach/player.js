const { paint } = require('./motion');

// Keep the still underneath the canvas. If the device cannot draw, the paired
// poses remain available. Cancelling also invalidates any pending node query.
function createPlayer(page) {
  let generation = 0;
  let node;
  let request;

  function stop() {
    generation++;
    if (node && node.cancelAnimationFrame && request !== undefined) node.cancelAnimationFrame(request);
    node = null;
    request = undefined;
  }

  function show(step, start, frozen, preview) {
    stop();
    const token = generation;
    wx.createSelectorQuery().in(page).select('#coach-motion').fields({ node: true, size: true }).exec(result => {
      if (generation !== token || !result || !result[0]) return;
      const { width, height } = result[0];
      node = result[0].node;
      if (!node || !width || !height || !node.requestAnimationFrame) return;
      const ratio = Math.min(3, wx.getSystemInfoSync().pixelRatio || 1);
      node.width = Math.round(width * ratio);
      node.height = Math.round(height * ratio);
      const ctx = node.getContext('2d');
      if (!ctx) return;
      const scale = Math.min(node.width / 400, node.height / 220);
      ctx.translate(node.width / 2, (node.height - 220 * scale) / 2);
      ctx.scale(scale, scale);
      let last = 0;
      function frame() {
        if (generation !== token) return;
        const now = Date.now();
        if (!last || now - last >= 32) {
          const ms = frozen === undefined ? Math.max(0, now - start) : frozen;
          ctx.fillStyle = '#1a1a1d';
          ctx.fillRect(-node.width / scale, -node.height / scale, 2 * node.width / scale, 2 * node.height / scale);
          paint(ctx, step.move, preview ? ms / 1000 : Math.min(ms / 1000, step.seconds), step.reps, step.seconds);
          last = now;
        }
        if (frozen === undefined) request = node.requestAnimationFrame(frame);
      }
      frame();
    });
  }
  return { show, stop };
}

module.exports = { createPlayer };
