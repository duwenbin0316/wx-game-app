const { athlete, offset, along, joint } = require('./athlete');
const TAU = Math.PI * 2;
const PERIOD = {
  slow: 1.75, stroll: 1.5, walk: 1.24, brisk: 1.05, march: 1.6, swing: 1.35,
  knee: 2.15, 'tap-back': 2.4, 'tap-side': 2.8, 'side-step': 2.3,
  twist: 6, ankle: 4, circle: 3, squeeze: 4, rest: 5
};

function stride(rig, move, phase) {
  const { arm, leg, body, line } = rig;
  const length = { slow: 18, stroll: 23, walk: 29, brisk: 34 }[move];
  const amplitude = { march: 0.54, swing: 0.78, knee: 1.4 }[move];
  const swing = Math.sin(phase);
  const hip = [0, 100 + (length ? length * length / 175 * swing * swing : 2 * Math.cos(phase) ** 2)];
  const shoulder = offset(hip, move === 'brisk' ? 6 : 2, -54);

  function step(sign) {
    const far = sign < 0;
    const drive = sign * swing;
    const lift = Math.max(0, drive);
    const h = offset(hip, far ? 4 : 0, 0);
    let foot, knee, angle;
    if (length) {
      const pass = Math.max(0, sign * Math.cos(phase));
      foot = [h[0] + length * drive, 190 - pass * 14];
      angle = pass * 0.46;
      knee = joint(h, foot, 45);
    } else if (move === 'tap-back') {
      foot = [h[0] - 46 * lift, 190 - 11 * lift - 4 * Math.sin(lift * Math.PI)];
      angle = lift;
      knee = joint(h, foot, 45);
    } else {
      const theta = amplitude * lift * lift;
      knee = offset(h, 45 * Math.sin(theta), 45 * Math.cos(theta));
      foot = offset(knee, -10 * lift, 45 - 2 * lift);
      angle = lift * 0.28;
    }
    leg(h, knee, foot, angle, far);
  }

  function pump(sign) {
    const drive = sign * swing * (length ? -1 : move === 'tap-back' ? 1 : -1);
    const arc = drive * (length ? length / 48 : move === 'march' ? 0.38 : 0.75);
    const bend = arc + (length && move !== 'brisk' ? 0.45 : 1.15);
    const elbow = offset(shoulder, 30 * Math.sin(arc), 30 * Math.cos(arc));
    arm(shoulder, elbow, offset(elbow, 27 * Math.sin(bend), 27 * Math.cos(bend)), sign < 0);
  }

  if (length) {
    const shift = (phase / TAU * 4 * length) % 40;
    for (let i = -3; i <= 4; i++) line([40 * i - shift, 205], [40 * i + 15 - shift, 205], 2, '#46505e');
  }
  pump(-1);
  step(-1);
  step(1);
  body(hip, shoulder);
  pump(1);
}

function profile(rig, move, t, phase) {
  const { arm, leg, body, line, chair } = rig;
  let hip = [0, 100];
  let shoulder = [0, 46];
  let foot = [0, 190];
  let angle = 0;
  let elbow, wrist, palm;
  if (move === 'sit-stand') {
    chair(-26, 154);
    hip = [-26 + 44 * t, 137 - 37 * t];
    foot = [18, 190];
    const lean = 0.12 * (1 - t) + Math.sin(t * Math.PI) * 0.46;
    shoulder = offset(hip, 54 * Math.sin(lean), -54 * Math.cos(lean));
    elbow = offset(shoulder, 30, 2);
    wrist = offset(elbow, 27, 0);
  } else if (move === 'wall-push') {
    line([65, 16], [65, 199], 6, '#8496b2');
    foot = [-35, 190];
    const lean = 0.26 + t * 0.21;
    hip = offset(foot, 90 * Math.sin(lean), -90 * Math.cos(lean));
    shoulder = offset(foot, 144 * Math.sin(lean), -144 * Math.cos(lean));
    wrist = [58, 57];
    elbow = joint(shoulder, wrist, 29, -1);
    palm = [58, 42];
  } else if (move === 'hinge') {
    hip = [-27 * t, 100 + 10 * t];
    shoulder = offset(hip, 54 * Math.sin(t * 0.92), -54 * Math.cos(t * 0.92));
    wrist = offset(hip, 3, -6);
    elbow = joint(shoulder, wrist, 30, -1);
  } else if (move === 'calf') {
    chair(62, 133);
    angle = t * 0.9;
    foot = [17 - 17 * Math.cos(angle) + 10 * Math.sin(angle), 200 - 17 * Math.sin(angle) - 10 * Math.cos(angle)];
    hip = offset(foot, 0, -90);
    shoulder = offset(hip, 0, -54);
    wrist = [37, 81];
    elbow = joint(shoulder, wrist, 29, -1);
  } else {
    const roll = [6 * Math.sin(phase), 5 * Math.cos(phase)];
    elbow = offset(shoulder, roll[0] - 2, 30 + roll[1]);
    wrist = offset(elbow, 5, 27);
    leg(hip, joint(hip, foot, 45), foot);
    body(hip, shoulder);
    arm(offset(shoulder, ...roll), elbow, wrist);
    return;
  }
  const knee = joint(hip, foot, 45);
  leg(offset(hip, 5, 0), offset(knee, 5, 0), offset(foot, 5, 0), angle, true);
  leg(hip, knee, foot, angle);
  body(hip, shoulder);
  arm(shoulder, elbow, wrist, false, palm);
}

function mat(rig, move, t, odd) {
  const { arm, leg, body, line } = rig;
  line([-101, 162], [101, 162], 5, '#788ba6');
  if (move === 'bridge') {
    const shoulder = [-44, 145];
    const hip = offset(shoulder, 54 * Math.cos(t * 0.55), -54 * Math.sin(t * 0.55));
    const foot = [52, 149];
    const knee = joint(hip, foot, 45);
    leg(offset(hip, 5, 0), offset(knee, 6, 0), offset(foot, 6, 0), 0, true);
    leg(hip, knee, foot);
    body(hip, shoulder, 'side', t * 0.55);
    arm(shoulder, [-16, 154], [11, 154]);
  } else {
    const hip = [4, 103];
    for (const far of [true, false]) {
      const a = far === odd ? Math.PI * t / 2 : 0;
      const knee = offset(hip, -45 * Math.sin(a), 45 * Math.cos(a));
      const foot = offset(knee, -45, 4 * Math.cos(a));
      leg(hip, knee, foot, 3.1 - a, far);
    }
    body(hip, [57, 103]);
    arm([57, 103], [56, 130], [56, 156], false, [70, 156]);
  }
}

function seated(rig, move, phase) {
  const { arm, leg, body, chair } = rig;
  const swing = Math.sin(phase);
  if (move === 'ankle') {
    chair(-20, 154);
    for (const sign of [-1, 1]) {
      const amount = Math.max(0, sign * swing);
      const knee = [sign < 0 ? 30 : 23, 145];
      leg([-20, 137], knee, offset(knee, 18 * amount, 45 - 6 * amount), -0.62 * amount, sign < 0);
    }
    body([-20, 137], [-20, 83]);
    arm([-20, 83], [-14, 112], [6, 130]);
    return;
  }
  for (const sign of [-1, 1]) {
    const x = sign * 20;
    rig.line([x, 149], [x, 198], 5, '#8394ae');
    rig.line([-29, 148], [29, 148], 7, '#a9bad0');
    leg([sign * 10, 131], [x, 145], [x, 190], 0, false, sign < 0);
  }
  const center = 9 * swing;
  body([0, 131], [center, 77], 'front', swing * 0.08, swing);
  for (const sign of [-1, 1]) {
    const half = sign * (18 - 6 * Math.abs(swing));
    arm([center + half, 77], [center + half * 0.52 + swing * 12, 101], [center - half, 80]);
  }
}

function frontal(rig, move, t, phase) {
  const { arm, body, leg, line } = rig;
  const step = move === 'side-step';
  const tap = move === 'tap-side';
  const back = move === 'w-raise' || move === 'squeeze';
  const breathing = move === 'rest';
  const wave = Math.sin(phase);
  const x = step ? -30 * Math.cos(phase) : tap ? -10 * wave : 0;
  const hip = [x, 101 + (step || tap ? 6 * wave * wave : 0)];
  const shoulder = offset(hip, 0, -54 - (breathing ? t * 3 : 0));
  for (const sign of [-1, 1]) {
    const reach = Math.max(0, sign * wave);
    const shift = step ? Math.max(-1, Math.min(1, -Math.cos(phase) + sign * Math.abs(wave))) : 0;
    const foot = [sign * 14 + 30 * shift + (tap ? 39 * reach : 0),
      190 - (step ? 6 * (1 - Math.abs(shift)) : tap ? 5 * reach : 0)];
    const h = offset(hip, 10 * sign, 0);
    const knee = offset(along(h, foot, 0.5), 2 * sign, 0);
    leg(h, knee, foot, tap ? sign * reach * 0.35 : 0, false, sign < 0);
  }
  body(hip, shoulder, back ? 'back' : 'front');
  for (const sign of [-1, 1]) {
    const s = offset(shoulder, sign * 18, 0);
    if (back) {
      const raise = move === 'w-raise';
      const a = 0.24 + t * (raise ? 0.62 : 0.23);
      const b = 0.27 + t * (raise ? 2.25 : -0.58);
      const elbow = offset(s, sign * 30 * Math.sin(a), 30 * Math.cos(a));
      arm(s, elbow, offset(elbow, sign * 27 * Math.sin(b), 27 * Math.cos(b)));
      line(offset(shoulder, sign * (13 - 7 * t), 2), offset(shoulder, sign * (11 - 7 * t), 14), 2.3, '#669234');
    } else {
      arm(s, offset(s, sign * (22 + (breathing ? 3 * t : 0)), 23), offset(hip, sign * 18, -6));
    }
  }
}

// A strength set completes exactly the prescribed number of repetitions.
// Alternate the active leg on successive quadruped extensions.
function paint(ctx, move, seconds, reps, duration) {
  const turns = reps ? seconds * reps / duration : seconds / PERIOD[move];
  const phase = turns * TAU;
  const t = (1 - Math.cos(phase)) / 2;
  const rig = athlete(ctx);
  ctx.fillStyle = '#1a1a1d';
  ctx.fillRect(-200, 0, 400, 220);
  ctx.save();
  if (move === 'bridge' || move === 'extend') {
    ctx.translate(0, -78);
    ctx.scale(1.55, 1.55);
    mat(rig, move, t, Math.floor(turns) % 2 === 1);
  } else {
    rig.line([-83, 203], [83, 203], 4, '#111216');
    switch (move) {
      case 'walk': case 'slow': case 'stroll': case 'brisk':
      case 'march': case 'swing': case 'knee': case 'tap-back':
        stride(rig, move, phase);
        break;
      case 'calf': case 'sit-stand': case 'wall-push': case 'hinge': case 'circle':
        profile(rig, move, t, phase);
        break;
      case 'ankle': case 'twist':
        seated(rig, move, phase);
        break;
      case 'side-step': case 'tap-side': case 'w-raise': case 'rest': case 'squeeze':
        frontal(rig, move, t, phase);
        break;
      default: throw new Error('Unknown exercise: ' + move);
    }
  }
  ctx.restore();
}

module.exports = { paint };
