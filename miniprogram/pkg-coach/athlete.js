// The rig uses the same palette and proportions as the paired exercise stills.
// Coordinates are in a 400 x 220 view, with standing ankles at y = 190.
const LIME = '#bcf943';
const SKIN = '#f2b184';
const TAN = '#c77b5b';
const HAIR = '#363e51';
const WHITE = '#f3f6ff';
const SLATE = '#7686a3';

function offset([x, y], dx, dy) {
  return [x + dx, y + dy];
}

function along([x, y], [u, v], t) {
  return [x + (u - x) * t, y + (v - y) * t];
}

// Solve a two-link chain between planted hands/feet and a moving shoulder/hip.
function joint(a, b, length, bend = 1) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  const k = bend * Math.sqrt(Math.max(0, length * length - d * d / 4)) / (d || 1);
  return offset(along(a, b, 0.5), dy * k, -dx * k);
}

function athlete(ctx) {
  function line(a, b, width, color) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function local(point, angle, draw) {
    ctx.save();
    ctx.translate(...point);
    ctx.rotate(angle);
    draw();
    ctx.restore();
  }

  // Rounded tapered limbs, with the widest part just below the joint.
  function limb(a, b, r, end, color, bulge = 0) {
    const x = b[0] - a[0];
    const y = b[1] - a[1];
    const len = Math.hypot(x, y);
    local(a, Math.atan2(y, x), () => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5);
      ctx.quadraticCurveTo(len * 0.38, -r - bulge, len, -end);
      ctx.arc(len, 0, end, -Math.PI / 2, Math.PI / 2);
      ctx.quadraticCurveTo(len * 0.38, r + bulge, 0, r);
      ctx.fill();
    });
  }

  function leg(hip, knee, foot, angle = 0, far = false, flip = false) {
    const skin = far ? TAN : SKIN;
    const sock = far ? '#a9bad0' : WHITE;
    limb(hip, knee, 10, 6.5, skin, 2);
    limb(knee, foot, 6.3, 4, skin, 3.5);
    limb(foot, along(foot, knee, 0.3), 4.7, 5.7, sock);
    local(foot, angle, () => {
      if (flip) ctx.scale(-1, 1);
      limb([-1, 3], [14, 6], 6, 4, sock);
      line([-6, 9], [17, 9], 3, far ? '#85bb38' : LIME);
      line([4, 0], [2, 3], 1.5, SLATE);
      line([8, 1], [6, 4], 1.5, SLATE);
    });
    limb(hip, along(hip, knee, 0.58), 13.5, 11, far ? '#34415b' : '#526281');
  }

  function arm(shoulder, elbow, wrist, far = false, palm) {
    const skin = far ? TAN : SKIN;
    limb(shoulder, elbow, 6.6, 4.8, skin, 1);
    limb(elbow, wrist, 5, 3.5, skin, 1.6);
    line(wrist, palm || along(elbow, wrist, 1.23), 7, skin);
    limb(shoulder, along(shoulder, elbow, 0.42), 8.5, 8, far ? '#91c83c' : LIME);
  }

  function body(hip, shoulder, view = 'side', tilt = 0, turn = 0) {
    const front = view !== 'side';
    const width = front ? 21 - 3 * Math.abs(turn) : 15;
    const angle = Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]);
    const height = Math.hypot(shoulder[0] - hip[0], shoulder[1] - hip[1]);
    local(shoulder, angle, () => {
      ctx.fillStyle = LIME;
      ctx.beginPath();
      ctx.moveTo(-width, 4);
      ctx.quadraticCurveTo(-width, -9, 0, -8);
      ctx.quadraticCurveTo(width, -9, width, 4);
      ctx.quadraticCurveTo(width - 4, height * 0.7, width - 1, height);
      ctx.quadraticCurveTo(0, height + 4, 1 - width, height);
      ctx.quadraticCurveTo(4 - width, height * 0.65, -width, 4);
      ctx.fill();
      ctx.fillStyle = '#93cc37';
      ctx.beginPath();
      ctx.moveTo(-width, 4);
      ctx.quadraticCurveTo(9 - width, height * 0.6, 9 - width, height + 1);
      ctx.lineTo(1 - width, height);
      ctx.quadraticCurveTo(4 - width, height * 0.65, -width, 4);
      ctx.fill();
      line([0, -5], [0, -17], 10, TAN);
      const headX = front ? 3 * turn : 2 + 20 * Math.sin(tilt);
      local([headX, -20 * Math.cos(tilt)], tilt, () => {
        if (view === 'back') {
          line([0, -5], [0, 0], 23, HAIR);
          return;
        }
        line([0, -4], [1, 1], 21, SKIN);
        line([-6, -10], [7, -11], 10, HAIR);
        if (front) {
          for (const x of [-4, 4]) line([x + turn * 5, -1], [x + turn * 5, 0], 2, HAIR);
          line([-2 + turn * 5, 5], [2 + turn * 5, 5], 1.5, TAN);
        } else {
          line([-7, -8], [-7, 2], 10, HAIR);
          line([-4, 0], [-4, 1], 5, SKIN);
          line([10, 0], [12, 3], 3, SKIN);
          line([7, -1], [7, 0], 2, HAIR);
        }
      });
    });
  }

  function chair(x, y) {
    line([x - 24, y - 50], [x - 20, y], 5, SLATE);
    line([x - 20, y], [x - 24, 198], 5, SLATE);
    line([x + 18, y], [x + 22, 198], 5, SLATE);
    line([x - 24, y - 48], [x - 22, y - 28], 8, '#b6c2d8');
    line([x - 21, y], [x + 22, y], 8, '#b6c2d8');
  }

  return { arm, leg, line, body, chair };
}

module.exports = { athlete, offset, along, joint };
