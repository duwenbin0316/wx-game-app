// 地形不随移动改变。坐标用格子编号，箱子按编号排序，同一局面只搜索一次。
const DIRECTIONS = 'udlr';
const ARROWS = '↑↓←→';

function parse(rows) {
  const width = Math.max(...rows.map(row => row.length));
  const floor = [];
  const goals = [];
  const boxes = [];
  let player;
  for (const row of rows) {
    for (const ch of row.padEnd(width, ' ')) {
      const cell = floor.length;
      if ('@+'.includes(ch)) player = cell;
      if ('$*'.includes(ch)) boxes.push(cell);
      const goal = '.*+'.includes(ch);
      if (goal) goals.push(cell);
      floor.push(ch === '#' ? '#' : goal ? '.' : ' ');
    }
  }
  const offsets = [-width, width, -1, 1];
  // 从目标倒推。即使搬走其他箱子也推不到任一目标的格子是死格。
  const safe = new Set(goals);
  const distances = goals.map(goal => {
    const dist = Array(floor.length).fill(Infinity);
    dist[goal] = 0;
    const queue = [goal];
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      for (const d of offsets) {
        const from = cell + d;
        const stand = from + d;
        if (floor[from] && floor[from] !== '#' && floor[stand] && floor[stand] !== '#' && dist[from] === Infinity) {
          dist[from] = dist[cell] + 1;
          safe.add(from);
          queue.push(from);
        }
      }
    }
    return dist;
  });
  return { width, floor, offsets, safe, distances, start: { player, boxes } };
}

function toMap(board, state) {
  const { width, floor } = board;
  const map = [];
  for (let i = 0; i < floor.length; i += width) map.push(floor.slice(i, i + width));
  const set = (i, char) => { map[Math.floor(i / width)][i % width] = char; };
  for (const i of state.boxes) set(i, floor[i] === '.' ? '*' : '$');
  set(state.player, floor[state.player] === '.' ? '+' : '@');
  return map;
}

function solved(board, state) {
  return state.boxes.every(i => board.floor[i] === '.');
}

function move(board, state, dir) {
  const d = board.offsets[dir];
  const player = state.player + d;
  if (!board.floor[player] || board.floor[player] === '#') return null;
  const idx = state.boxes.indexOf(player);
  if (idx < 0) return { player, boxes: state.boxes };
  const push = player + d;
  if (!board.floor[push] || board.floor[push] === '#' || state.boxes.includes(push)) return null;
  const boxes = state.boxes.slice();
  boxes[idx] = push;
  boxes.sort((a, b) => a - b);
  return { player, boxes, push };
}

// 无目标的死格，或包含未归位箱子的实心 2×2。正常贴墙、临时相邻不报警。
function stuck(board, state) {
  const { floor, safe, width } = board;
  return state.boxes.some(i => {
    if (floor[i] === '.') return false;
    if (!safe.has(i)) return true;
    const blocked = j => floor[j] === '#' || state.boxes.includes(j);
    return [-1, 1].some(dx => [-width, width].some(dy =>
      blocked(i + dx) && blocked(i + dy) && blocked(i + dx + dy)));
  });
}

function walk(board, state, dest) {
  const queue = [{ player: state.player, path: '' }];
  const seen = new Set([state.player]);
  for (let i = 0; i < queue.length; i++) {
    const { player, path } = queue[i];
    if (player === dest) return path;
    board.offsets.forEach((d, dir) => {
      const next = player + d;
      if (!seen.has(next) && board.floor[next] && board.floor[next] !== '#' && !state.boxes.includes(next)) {
        seen.add(next);
        queue.push({ player: next, path: path + DIRECTIONS[dir] });
      }
    });
  }
  return null;
}

// 忽略走位和其他箱子的阻挡，求所有箱子分别到达不同目标的最少推动次数。
// 这个下界不会高估剩余步数，可用于 A* 搜索，也能识别多个箱子只能去同一个目标的死局。
function estimate(board, boxes, index = 0, used = 0) {
  if (index === boxes.length) return 0;
  let best = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const distance = board.distances[i][boxes[index]];
    if ((used & (1 << i)) || distance >= best) continue;
    best = Math.min(best, distance + estimate(board, boxes, index + 1, used | (1 << i)));
  }
  return best;
}

// 每次走或推的代价均为 1，按预计总步数分桶。页面分批调用，随时可取消。
function search(board, start) {
  const key = state => state.boxes.reduce((id, box) => id * board.floor.length + box, state.player);
  const costs = new Map();
  const buckets = [];
  let score = 0;

  function enqueue(state, path, remaining) {
    if (!Number.isFinite(remaining)) return;
    const id = key(state);
    if (costs.get(id) <= path.length) return;
    costs.set(id, path.length);
    const priority = path.length + remaining;
    if (!buckets[priority]) buckets[priority] = [];
    buckets[priority].push({ state, id, path, remaining });
  }

  enqueue(start, '', estimate(board, start.boxes));
  return function advance(budget = 600) {
    while (score < buckets.length) {
      const bucket = buckets[score];
      if (!bucket || !bucket.length) { score++; continue; }
      if (budget-- <= 0) return null;
      if (costs.size > 80000) return { limited: true };
      const { state, id, path, remaining } = bucket.pop();
      if (costs.get(id) < path.length) continue;
      if (remaining === 0) return { path, visited: costs.size };
      for (let dir = 0; dir < 4; dir++) {
        const next = move(board, state, dir);
        if (!next) continue;
        const pushed = next.push !== undefined;
        if (pushed && stuck(board, next)) continue;
        enqueue(next, path + DIRECTIONS[dir], pushed ? estimate(board, next.boxes) : remaining);
      }
    }
    return { path: null, visited: costs.size };
  };
}

module.exports = { DIRECTIONS, ARROWS, parse, toMap, solved, move, stuck, walk, search };
