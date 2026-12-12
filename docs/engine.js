// A cell index is row * 9 + column. Bits 0..8 stand for candidates 1..9.
const range = n => Array.from({length: n}, (_, i) => i);
const nine = range(9);
const cells = range(81);
const all = 0x1ff;
const digit = bit => 32 - Math.clz32(bit);
const bitCount = range(512).map(mask => mask.toString(2).replaceAll('0', '').length);
export const units = [
  ...nine.map(r => nine.map(c => 9*r + c)),
  ...nine.map(c => nine.map(r => 9*r + c)),
  ...nine.map(b => nine.map(i => 27*Math.floor(b/3) + 3*(b%3) + 9*Math.floor(i/3) + i%3))
];
const groups = cells.map(i => [Math.floor(i/9), 9 + i%9, 18 + Math.floor(i/27)*3 + Math.floor(i%9/3)]);
export const peers = cells.map(i => [...new Set(groups[i].flatMap(u => units[u]))].filter(j => j !== i));
export const numbers = mask => nine.filter(i => mask & (1 << i)).map(i => i + 1);

export function candidates(board, i) {
  let mask = all;
  for (const j of peers[i]) if (board[j]) mask &= ~(1 << (board[j] - 1));
  return mask;
}

// Stop at the requested number of solutions. Random traversal is used only to create new boards.
export function solve(input, limit = 1, random) {
  const board = Array.from(input, Number);
  const used = new Uint16Array(27);
  const todo = [];
  const out = [];
  if (board.length !== 81) return out;
  for (let i = 0; i < 81; ++i) {
    const n = board[i];
    if (n === 0) { todo.push(i); continue; }
    if (!Number.isInteger(n) || n < 1 || n > 9) return out;
    const bit = 1 << (n - 1);
    for (const group of groups[i]) {
      if (used[group] & bit) return out;
      used[group] |= bit;
    }
  }
  function search(k) {
    if (k === todo.length) {
      out.push(board.slice());
      return;
    }
    let best = k, mask = 0, min = 10;
    for (let t = k; t < todo.length; ++t) {
      const [r,c,b] = groups[todo[t]];
      const choices = all & ~(used[r] | used[c] | used[b]);
      if (!choices) return;
      if (bitCount[choices] < min) {
        best = t; min = bitCount[choices]; mask = choices;
        if (min === 1) break;
      }
    }
    const i = todo[best];
    todo[best] = todo[k]; todo[k] = i;
    const [r,c,b] = groups[i];
    while (mask && out.length < limit) {
      let pick = mask;
      if (random) {
        for (let skip = Math.floor(random() * bitCount[mask]); skip > 0; --skip) pick &= pick-1;
      }
      const bit = pick & -pick;
      board[i] = digit(bit);
      used[r] |= bit; used[c] |= bit; used[b] |= bit;
      search(k+1);
      used[r] ^= bit; used[c] ^= bit; used[b] ^= bit;
      mask ^= bit;
    }
    board[i] = 0;
    todo[k] = todo[best]; todo[best] = i;
  }
  search(0);
  return out;
}

function single(masks, order) {
  for (const i of order) {
    if (bitCount[masks[i]] === 1) return {kind:'single', i, n:digit(masks[i])};
  }
  for (let u = 0; u < 27; ++u) {
    let once = 0, repeated = 0;
    for (const i of units[u]) {
      repeated |= once & masks[i];
      once |= masks[i];
    }
    const bits = once & ~repeated;
    if (bits) {
      const bit = bits & -bits;
      return {kind:'hidden', i:units[u].find(i => masks[i] & bit), n:digit(bit), unit:u};
    }
  }
}

// A locked candidate is confined to an intersection of a line and a box.
// A naked pair consumes two digits in its unit. Return only useful eliminations.
function elimination(masks) {
  for (let u = 0; u < 27; ++u) {
    for (let bit = 1; bit <= 256; bit <<= 1) {
      const spots = units[u].filter(i => masks[i] & bit);
      if (spots.length < 2 || spots.length > 3) continue;
      for (const v of groups[spots[0]]) {
        if (v === u || !spots.every(i => groups[i].includes(v))) continue;
        const targets = units[v].filter(i => (masks[i]&bit) && !spots.includes(i));
        if (targets.length) return {kind:'locked', spots, targets, bits:bit, from:u, unit:v};
      }
    }
    for (const i of units[u]) {
      const bits = masks[i];
      if (bitCount[bits] !== 2) continue;
      const spots = units[u].filter(j => masks[j] === bits);
      if (spots.length !== 2) continue;
      const targets = units[u].filter(j => (masks[j] & bits) && !spots.includes(j));
      if (targets.length) return {kind:'pair', spots, targets, bits, unit:u};
    }
  }
}

const masksFor = board => board.map((n, i) => n ? 0 : candidates(board, i));
export function grade(board) {
  const masks = masksFor(board);
  let hidden = 0, advanced = 0, remaining = board.filter(n => !n).length;
  while (remaining > 0) {
    const s = single(masks, cells);
    if (s) {
      if (s.kind === 'hidden') ++hidden;
      masks[s.i] = 0;
      for (const j of peers[s.i]) masks[j] &= ~(1 << (s.n - 1));
      --remaining;
      continue;
    }
    const step = elimination(masks);
    if (!step) break;
    ++advanced;
    for (const i of step.targets) masks[i] &= ~step.bits;
  }
  return {hidden, advanced, remaining};
}

export function hint(board, answer, selected) {
  const order = [selected, ...cells.filter(i => i !== selected)];
  const wrong = order.find(i => board[i] && board[i] !== answer[i]);
  if (wrong !== undefined) return {kind:'wrong', i:wrong, n:answer[wrong]};
  const masks = masksFor(board);
  const direct = single(masks, order);
  if (direct) return direct;
  const step = elimination(masks);
  if (step) {
    const i = step.targets.find(i => bitCount[masks[i] & ~step.bits] === 1) ?? step.targets[0];
    return {...step, i, n:answer[i], left:numbers(masks[i] & ~step.bits)};
  }
  // No simple move remains. In a unique puzzle all alternatives for this cell
  // lead to contradictions, so the player can examine one small branch.
  const i = order.filter(i => !board[i]).sort((a,b) => bitCount[masks[a]] - bitCount[masks[b]])[0];
  if (i === undefined) return null;
  return {kind:'branch', i, n:answer[i], choices:numbers(masks[i])};
}
