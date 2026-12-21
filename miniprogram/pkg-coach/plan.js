// Local calendar days, encoded at UTC midnight to avoid DST gaps.
const DAY = 86400000;
const MODES = ['忙碌', '常规', '进阶'];
const FEELINGS = ['轻松', '刚好', '吃力'];
const TYPES = ['walk', 'mobility', 'walk', 'mobility', 'walk', 'strength', 'mobility'];
const NAMES = { walk: '散步', mobility: '舒展', strength: '力量', rest: '休息' };

function today(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
}

function label(day) {
  const date = new Date(day * DAY);
  return (date.getUTCMonth() + 1) + '/' + date.getUTCDate();
}

function activity(index) {
  return index >= 14 && index % 7 === 1 ? 'strength' : TYPES[index % 7];
}

function segment(title, hint, seconds = 60) {
  return { title, hint, seconds };
}

function walk(week, mode) {
  const warm = mode === 0 ? 60 : 120;
  const steps = [segment('慢走热身', '选一段平路，肩膀放松，自然摆臂。', warm)];
  if (mode === 2) {
    const count = [4, 4, 5, 6][week];
    for (let i = 1; i <= count; i++) {
      steps.push(segment('快走 · ' + i + ' / ' + count, '稍微加快脚步，保持能说完整句话的速度。'));
      steps.push(segment('慢走恢复', '放慢步伐。呼吸还没恢复就继续慢走。'));
    }
  } else {
    steps.push(segment('自然走', '保持轻松的步速，抬头看路。', mode === 0 ? 120 : [4, 6, 6, 8][week] * 60));
  }
  return steps.concat(segment('放慢脚步', '逐渐减速，在安全的地方停下再记录。', warm));
}

function mobility(mode) {
  const seconds = [40, 60, 80][mode];
  return [
    segment('原地踏步', '在桌旁留出空间，小步走动，放松双肩。', seconds),
    segment('肩部绕环', '双臂自然下垂，肩膀缓慢向后绕小圈，累了就停。', seconds / 2),
    segment('肩胛后收', '双肘自然弯曲，轻轻向后收肩胛再放松，不耸肩。', seconds / 2),
    segment('左右点步', '左右脚轮流向侧面轻点，步幅舒适即可。', seconds),
    segment('脚踝活动', '坐稳，双脚轮流勾脚尖、放平，不用力绷脚。', seconds),
    segment('坐姿转身', '坐直，双手搭肩，左右交替小幅转动上身，保持自然呼吸。', seconds),
    segment('轻松走动', '缓慢起身，走一小圈，让肩膀和手臂自然放松。', seconds)
  ];
}

function strength(mode) {
  const sec = mode === 0 ? 30 : 60;
  const reps = [3, 5, 8][mode];
  const steps = [
    segment('原地慢走', '椅子靠墙放稳，铺好瑜伽垫。小步踏地，自然呼吸。', sec * 2),
    segment('椅子坐站 × ' + reps, '脚踩稳，身体微前倾，缓慢站起再坐下。', sec),
    segment('休息', '放松双腿，站到墙前。', sec),
    segment('靠墙俯卧撑 × ' + reps, '手撑墙与肩同高，身体保持一条直线。屈肘靠近，再推回。', sec)
  ];
  if (mode === 2) {
    steps.push(segment('休息', '放松肩膀，走到椅背旁。'));
    steps.push(segment('扶椅提踵 × 10', '扶稳椅背，脚跟慢慢抬起，停一下再落地。'));
  }
  return steps.concat([
    segment('休息', '慢慢躺到瑜伽垫上。时间不够可以暂停。', sec),
    segment('臀桥 × ' + [3, 6, 10][mode], '仰卧屈膝，脚掌踩稳，呼气时轻抬臀部，不要顶腰。', sec),
    segment('放松', '先侧身坐起，再慢慢站起来走动。', sec)
  ]);
}

function course(index, mode) {
  const type = activity(index);
  const week = Math.floor(index / 7);
  const steps = type === 'walk' ? walk(week, mode) : type === 'mobility' ? mobility(mode) : strength(mode);
  const details = {
    walk: {
      title: mode === 2 ? '午间快慢走' : '午间轻松走', when: '午饭后', equipment: '平地步行',
      hint: '平路走，保持能说完整句话的速度。过街注意安全。'
    },
    mobility: {
      title: '久坐舒展', when: '工作间隙', equipment: '稳固座椅',
      hint: '动作放慢，不追求幅度。进阶只延长时间，始终保持轻松。'
    },
    strength: {
      title: '居家力量', when: '居家', equipment: '椅子和瑜伽垫',
      hint: '只做一轮。按次数完成，剩余时间休息，不赶速度。'
    }
  };
  const minutes = steps.reduce((sum, s) => sum + s.seconds, 0) / 60;
  return { type, ...details[type], steps, minutes };
}

// Only compare previous sessions of the same kind. Never auto-select advanced.
function advice(state, index) {
  const type = activity(index);
  if (state.recovery === state.start + index) {
    return { mode: 0, tip: '恢复训练的第一天，先轻松活动 4 分钟。' };
  }
  const history = [];
  for (let i = index - 1; i >= 0; i--) {
    const item = state.log[state.start + i];
    if (item && item.type === type) history.push(item);
  }
  if (history.length && history[0].feel === '吃力') {
    return { mode: 0, tip: '上次有些吃力。这次先练 4 分钟，累了就休息。' };
  }
  if (history.length >= 2 && history.slice(0, 2).every(x =>
    x.mode === 1 && x.feel === '轻松' && x.minutes >= x.goal)) {
    return { mode: 1, tip: '两次常规训练都很轻松。恢复良好时，可以试试进阶。' };
  }
  if (type === 'mobility') {
    return { mode: 1, tip: '在工位旁就能练，活动肩背和脚踝。舒展也算当天打卡。' };
  }
  return { mode: 1, tip: type === 'walk' ? '午饭后走过的时间也算。晚归不用补练。' : '动作慢一点，每组留两三次余力。做完就休息。' };
}

function summary(state, week) {
  const days = [];
  let count = 0;
  let walks = 0;
  let sets = 0;
  for (let i = week * 7; i < week * 7 + 7; i++) {
    const date = state.start + i;
    const item = state.log[date];
    const type = item ? item.type : activity(i);
    if (item) count++;
    if (item && item.type === 'walk') walks++;
    if (item && item.type === 'strength') sets++;
    days.push({ index: i, date: label(date), done: !!item, type, name: NAMES[type] });
  }
  const rings = [
    { title: '打卡', value: count, goal: 7 },
    { title: '散步', value: walks, goal: 3 },
    { title: '力量', value: sets, goal: week < 2 ? 1 : 2 }
  ];
  return { days, rings };
}

function atTime(steps, elapsed) {
  let seconds = Math.floor(elapsed / 1000);
  for (let i = 0; i < steps.length; i++) {
    if (seconds < steps[i].seconds) {
      const left = steps[i].seconds - seconds;
      const clock = ('0' + Math.floor(left / 60)).slice(-2) + ':' + ('0' + left % 60).slice(-2);
      return { pos: i, clock, step: steps[i], next: steps[i + 1] ? steps[i + 1].title : '完成训练' };
    }
    seconds -= steps[i].seconds;
  }
  return null;
}

module.exports = { MODES, FEELINGS, today, label, activity, course, advice, summary, atTime };
