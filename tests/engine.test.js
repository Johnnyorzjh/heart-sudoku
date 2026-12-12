import test from 'node:test';
import assert from 'node:assert/strict';
import {grade, hint, solve, units, candidates, peers} from '../docs/engine.js';
import {puzzles} from '../docs/puzzles.js';

// Independent exact-cover check. Each possible placement covers four
// requirements: cell, row/digit, column/digit and box/digit.
function countSolutions(key) {
  const rows = [], active = Array.from({length:324}, () => new Set());
  for (let i=0; i<81; ++i) {
    const r = Math.floor(i/9), c = i%9;
    const b = 3*Math.floor(r/3) + Math.floor(c/3);
    for (let d=0; d<9; ++d) {
      if (key[i] !== '0' && Number(key[i]) !== d+1) continue;
      const cols = [i, 81+r*9+d, 162+c*9+d, 243+b*9+d];
      for (const col of cols) active[col].add(rows.length);
      rows.push(cols);
    }
  }
  function search() {
    let fewest;
    for (const col of active) {
      if (col && (!fewest || col.size < fewest.size)) fewest = col;
      if (fewest?.size === 0) return 0;
    }
    if (!fewest) return 1;
    let count = 0;
    for (const id of [...fewest]) {
      const saved = [];
      for (const j of rows[id]) {
        const col = active[j];
        active[j] = null;
        saved.push([j,col]);
        for (const conflict of col) {
          for (const k of rows[conflict]) active[k]?.delete(conflict);
        }
      }
      count += search();
      if (count > 1) return count;
      for (const [j,col] of saved.reverse()) {
        active[j] = col;
        for (const conflict of col) for (const k of rows[conflict]) active[k]?.add(conflict);
      }
    }
    return count;
  }
  return search();
}

test('uniqueness checker rejects ambiguous and impossible inputs', () => {
  for (const [s,n] of [['0'.repeat(81),2], ['11'+'0'.repeat(79),0]]) {
    assert.equal(Math.min(2,countSolutions(s)),n);
    assert.equal(solve(s,2).length,n);
  }
});

test('5 × 500 distinct puzzles, exactly one solution and expected difficulty', () => {
  assert.equal(puzzles.length, 5);
  assert.equal(new Set(puzzles.flat()).size, 2500);
  for (const [level, bank] of puzzles.entries()) {
    assert.equal(bank.length,500);
    for (const key of bank) {
      assert.match(key,/^[0-9]{81}$/);
      assert.equal(countSolutions(key),1,key);
      const [answer] = solve(key);
      assert.ok(answer.every((n,i) => key[i] === '0' || +key[i] === n));
      for (const group of units) assert.equal(new Set(group.map(i=>answer[i])).size,9);
      const board = Array.from(key, Number);
      const {hidden,advanced,remaining} = grade(board);
      const count = board.filter(Boolean).length;
      assert.ok(count >= [39,35,30,27,23][level] && count <= [42,38,34,29,26][level]);
      assert.ok([
        !remaining && !advanced && !hidden,
        !remaining && !advanced && hidden <= 4,
        !remaining && !advanced && hidden >= 5,
        !remaining && advanced > 0,
        remaining >= 12
      ][level], key);
    }
  }
});

test('hints resolve every puzzle, including elimination and branching cases', () => {
  const kinds = new Set();
  for (const key of puzzles.flat()) {
    const board = Array.from(key, Number);
    const [answer] = solve(board);
    while (board.includes(0)) {
      const h = hint(board, answer, 40);
      assert.equal(board[h.i],0);
      assert.equal(h.n,answer[h.i]);
      if (h.kind === 'single') assert.equal(candidates(board,h.i),1 << (h.n-1));
      if (h.kind === 'hidden') {
        assert.ok(units[h.unit].includes(h.i));
        assert.equal(units[h.unit].filter(i=>!board[i] && (candidates(board,i)&(1 << (h.n-1)))).length,1);
      }
      if (h.targets) {
        for (const i of h.targets) assert.equal(h.bits & (1 << (answer[i]-1)),0);
        assert.ok(h.left.includes(h.n));
      }
      if (h.kind === 'branch') assert.ok(h.choices.includes(h.n));
      board[h.i] = h.n;
      kinds.add(h.kind);
    }
    assert.equal(hint(board, answer, 40),null);
  }
  assert.deepEqual([...kinds].sort(),['branch','hidden','locked','pair','single']);
});

test('errors take priority over new clues', () => {
  const board = Array.from(puzzles[0][0], Number);
  const [answer] = solve(board);
  const i = board.indexOf(0);
  board[i] = answer[i]%9 + 1;
  assert.equal(peers[i].length,20);
  assert.deepEqual(hint(board,answer,40), {kind:'wrong',i,n:answer[i]});
});
