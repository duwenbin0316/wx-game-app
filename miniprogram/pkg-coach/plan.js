// Local calendar days, encoded at UTC midnight to avoid DST gaps.
const DAY = 86400000;
const MODES = ['忙碌', '常规', '进阶'];
const FEELINGS = ['轻松', '刚好', '吃力'];
const SLOT_NAMES = { lunch: '午间', evening: '晚上', indoor: '周末室内' };
const NAMES = { walk: '散步', mobility: '舒展', strength: '力量', cardio: '有氧', rest: '休息' };
const DAILY = ['cardio', 'strength', 'cardio', 'mobility', 'strength', 'mobility', 'strength'];

function today(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
}

function label(day) {
  const date = new Date(day * DAY);
  return (date.getUTCMonth() + 1) + '/' + date.getUTCDate();
}

function weekday(date) {
  return new Date(date * DAY).getUTCDay();
}

// Resolve real weekdays independently of the first day of the 28-day cycle.
function slots(date) {
  const day = weekday(date);
  if (day === 0 || day === 6) return [{ key: 'indoor', type: DAILY[day] }];
  return [{ key: 'lunch', type: 'walk' }, { key: 'evening', type: DAILY[day] }];
}

function pickSlot(date, log, hour) {
  const list = slots(date);
  if (list.length === 1) return list[0].key;
  if (log.lunch && !log.evening) return 'evening';
  if (log.evening && !log.lunch) return 'lunch';
  return hour >= 17 ? 'evening' : 'lunch';
}

function segment(move, title, hint, seconds = 60, reps = 0) {
  return { move, title, hint, seconds, reps, image: '../../moves/' + move + '.png' };
}

function walk(week, mode) {
  if (!mode) return [
    segment('stroll', '慢走热身', '双肩放松，步子小一点。'),
    segment('walk', '自然走', '保持呼吸轻松。', 120),
    segment('slow', '放慢脚步', '停稳后再看手机。')
  ];
  const steps = [segment('stroll', '慢走热身', '先走平路，肩膀放松，逐渐加快脚步。', 120)];
  if (mode === 2) {
    for (let i = 0; i < 4 + week; i++) {
      steps.push(segment('brisk', '快走 · 第 ' + (i + 1) + ' 轮', '加快步频，不跑不冲刺，仍能说完整句话。', 120));
      steps.push(segment('slow', '缓走恢复', '恢复呼吸，感觉累就继续慢走。'));
    }
  } else {
    steps.push(segment('walk', '稳步走', '比平时散步稍快，能说话、唱歌有点费力。', [8, 11, 14, 16][week] * 60));
  }
  return steps.concat(segment('slow', '放慢脚步', '逐渐减速，停稳再操作手机。', 120));
}

function mobility(mode) {
  const seconds = [40, 60, 80][mode];
  return [
    segment('march', '原地踏步', '在桌旁留出空间，小步走动，放松双肩。', seconds),
    segment('circle', '肩部绕环', '双臂自然下垂，肩膀缓慢向后绕小圈，累了就停。', seconds / 2),
    segment('squeeze', '肩胛后收', '双肘自然弯曲，轻轻向后收肩胛再放松，不耸肩。', seconds / 2),
    segment('tap-side', '左右点步', '左右脚轮流向侧面轻点，步幅舒适即可。', seconds),
    segment('ankle', '脚踝活动', '坐稳，双脚轮流勾脚尖、放平，不用力绷脚。', seconds),
    segment('twist', '坐姿转身', '坐直，双手搭肩，左右交替小幅转动上身，保持自然呼吸。', seconds),
    segment('stroll', '轻松走动', '缓慢起身，走一小圈，让肩膀和手臂自然放松。', seconds)
  ];
}

function cardio(week, mode, weekend) {
  const moves = [
    ['swing', '踏步摆臂', '躯干直立，放松肩膀，双脚交替轻落地。'],
    ['side-step', '左右并步', '双膝微屈，向侧面迈步，再并脚。不跳跃。'],
    ['knee', '交替提膝', '膝盖抬到舒服高度，另一侧手自然向前。'],
    ['tap-back', '后撤点地', '双脚交替向后点地，保持重心平稳。']
  ];
  const blocks = mode === 0 ? 2 : (weekend ? 12 : 6) + week * 2 + (mode === 2 ? 2 : 0);
  const work = [30, 40, 45][mode];
  const warm = mode === 0 ? 60 : 120;
  const steps = [segment('march', '慢速踏步', '清空脚下空间，先轻松走动。', warm)];
  for (let i = 0; i < blocks; i++) {
    const [move, title, hint] = moves[i % moves.length];
    steps.push(segment(move, title, hint, work), segment('slow', '慢步恢复', '慢下来，不憋气。', 60 - work));
  }
  return steps.concat(segment('slow', '放松慢走', '慢慢减速，让呼吸恢复平稳。', warm));
}

function strength(week, mode, day) {
  const reps = mode === 0 ? 4 : 6 + week + (mode === 2 ? 2 : 0);
  const squat = ['sit-stand', '椅子坐站', '椅子靠墙，臀部向后，缓慢坐下再站起。'];
  const push = ['wall-push', '斜板俯卧撑', '双手撑墙，身体保持直线。轻松时可改扶稳固的高台，缓慢屈肘再推回。'];
  const hinge = ['hinge', '站姿髋折叠', '膝微屈，背部平直，臀部向后推，再收臀站直。'];
  const upper = ['w-raise', '站姿 W 夹背', '屈肘呈 W 形，肩胛向后下方收紧两秒，再慢慢松开。'];
  const bridge = ['bridge', '臀桥', '仰卧屈膝，脚掌踩实，缓慢抬臀，不顶腰。'];
  const core = ['extend', '四点跪姿伸腿', '手膝撑垫，交替向后伸直一腿，收紧腹部，骨盆保持水平。左右合计。'];
  const calf = ['calf', '扶椅提踵', '轻扶稳固椅背，慢慢抬起脚跟，再落地。'];
  const moves = day === 6 ? [squat, push, hinge, upper, bridge] :
    day === 4 ? [hinge, push, upper, core] : [squat, push, upper, bridge];
  if (week >= 2) moves.splice(2, 0, calf);
  if (!mode) moves.splice(2);
  const rounds = [1, 2, 3][mode];
  const warm = mode === 0 ? 60 : 120;
  const steps = [segment('march', '原地慢走', '收好杂物，铺稳瑜伽垫，先活动肩膀和髋部。', warm)];
  for (let i = 1; i <= rounds; i++) {
    for (const [move, name, hint] of moves) {
      steps.push(segment(move, name + ' × ' + reps, '第 ' + i + ' 轮 · ' + hint, 40, reps));
      steps.push(segment('rest', '恢复与换动作', '起身或换位要慢，休息不够请手动暂停。', 20));
    }
    if (i < rounds) steps.push(segment('rest', '轮间休息', '恢复呼吸，下一轮保持动作质量。'));
  }
  return steps.concat(segment('slow', '放松慢走', '慢慢起身，轻松走动，放松肩背和双腿。', warm));
}

function course(start, date, key, mode) {
  const slot = slots(date).find(x => x.key === key);
  const week = Math.floor((date - start) / 7);
  if (!slot || !Number.isInteger(date) || week < 0 || week > 3 || !MODES[mode]) return null;
  const type = slot.type;
  const details = {
    walk: {
      title: mode === 2 ? '午间快慢走' : mode ? '午间稳步走' : '午间轻松走',
      equipment: '平地步行', build: () => walk(week, mode),
      hint: '先走平路。保持可以说完整句话的强度，过街时留意路况。'
    },
    mobility: {
      title: '肩背舒展', equipment: '稳固座椅', build: () => mobility(mode),
      hint: '今天放松肩背和髋部。幅度以舒适为准，不追求强度。'
    },
    strength: {
      title: key === 'indoor' ? '全身力量' : weekday(date) === 1 ? '下肢与推撑' : '髋部与核心',
      equipment: [1, 2, 3][mode] + ' 轮 · 椅子和垫子',
      build: () => strength(week, mode, weekday(date)),
      hint: '每组留两三次余力。完成次数就休息，不赶速度。时间不够可以手动暂停。'
    },
    cardio: {
      title: '室内无跳有氧', equipment: '无需器材',
      build: () => cardio(week, mode, key === 'indoor'),
      hint: '用摆臂和步频提高强度，始终有一只脚着地。呼吸加快但还能完整说话。'
    }
  };
  const { title, equipment, hint, build } = details[type];
  const steps = build();
  steps.forEach((step, id) => { step.id = id; });
  const minutes = steps.reduce((sum, s) => sum + s.seconds, 0) / 60;
  return { type, title, equipment, hint, when: SLOT_NAMES[key], steps, minutes };
}

function advice(state, date, type) {
  if (state.recovery === date) return { mode: 0, tip: '恢复训练当天，先轻松活动 4 分钟。' };
  const history = [];
  for (let day = date - 1; day >= state.start && history.length < 2; day--) {
    const item = Object.values(state.log[day] || {}).find(x => x.type === type);
    if (item) history.push(item);
  }
  if (history.length && history[0].feel === '吃力') {
    return { mode: 0, tip: '上次同类训练有些吃力。今天先做 4 分钟，累了就休息。' };
  }
  if (history.length === 2 && history.every(x =>
    x.mode === 1 && x.feel === '轻松' && x.minutes >= x.goal)) {
    return { mode: 1, tip: '连续两次常规训练都很轻松。若次日恢复良好，可试进阶。' };
  }
  const tips = {
    walk: '比平常稍快，能说完整句子。午饭后走过的时间也算。',
    cardio: '体感约 4～5 分（满分 10 分）。如果说话断断续续就减速。',
    strength: '最后两次稍有挑战，动作依然稳定。晚归或睡前可选忙碌版。',
    mobility: '今天以恢复为主，轻松舒展，为下一次力量训练留足体力。'
  };
  return { mode: 1, tip: tips[type] };
}

function summary(state, week) {
  const days = [];
  let count = 0;
  let walks = 0;
  let sets = 0;
  let minutes = 0;
  for (let i = week * 7; i < week * 7 + 7; i++) {
    const date = state.start + i;
    const list = slots(date);
    const log = state.log[date] || {};
    const items = Object.values(log);
    const total = items.filter(x => x.type !== 'rest');
    if (total.length) count++;
    walks += total.filter(x => x.type === 'walk').length;
    sets += total.filter(x => x.type === 'strength').length;
    minutes += total.reduce((sum, x) => sum + x.minutes, 0);
    const done = list.every(x => log[x.key]);
    days.push({ index: i, date: label(date), done, partial: !done && items.length > 0,
      type: list[list.length - 1].type, name: '周' + '日一二三四五六'[weekday(date)] });
  }
  const rings = [
    { title: '活动天数', value: count, goal: 7 },
    { title: '午间走路', value: walks, goal: 5 },
    { title: '力量训练', value: sets, goal: 3 }
  ];
  return { days, rings, minutes };
}

function atTime(steps, elapsed) {
  let seconds = Math.floor(elapsed / 1000);
  let offsetMs = 0;
  for (let i = 0; i < steps.length; i++) {
    if (seconds < steps[i].seconds) {
      const left = steps[i].seconds - seconds;
      const clock = ('0' + Math.floor(left / 60)).slice(-2) + ':' + ('0' + left % 60).slice(-2);
      return { pos: i, clock, left, offsetMs, step: steps[i], next: steps[i + 1] ? steps[i + 1].title : '完成训练' };
    }
    seconds -= steps[i].seconds;
    offsetMs += steps[i].seconds * 1000;
  }
  return null;
}

module.exports = { MODES, FEELINGS, NAMES, SLOT_NAMES, today, label, weekday, slots, pickSlot, course, advice, summary, atTime };
