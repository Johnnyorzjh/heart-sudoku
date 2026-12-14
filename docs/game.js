import {candidates, numbers, peers, solve, units} from './engine.js';
import {puzzles} from './puzzles.js';

export const difficulties = ['入门','简单','中等','困难','大师'];
export const perTier = puzzles[0].length;
export const total = puzzles.length * perTier;
export const tierOf = id => Math.floor(id / perTier);
export const labelOf = id => difficulties[tierOf(id)] + ' · 第 ' + (id % perTier + 1) + ' 关';
export const defaults = {check:true, highlight:true, lastCell:false, clean:true, clock:true};

const runOf = ({millis, errors, hints}) => ({millis, errors, hints});

export function recordWin(previous, game) {
  return {
    best: Math.min(previous?.best ?? Infinity, game.millis),
    solo: !!previous?.solo || game.hints === 0,
    clean: !!previous?.clean || game.errors === 0,
    runs: [...(previous?.runs ?? []), runOf(game)]
  };
}

// The original summary's clean and solo flags can describe different attempts.
// Recover exact counts only from a finished board, before a replay replaces it.
export function restoreRuns(results, getSave) {
  let changed = false;
  for (const [id, result] of Object.entries(results)) {
    if (Array.isArray(result.runs)) continue;
    const saved = getSave(+id);
    const runs = [];
    if (Number.isFinite(saved?.millis) && saved.board === new Game(+id).answer.join('')) {
      runs.push(runOf(saved));
    }
    if (result.best !== runs[0]?.millis) {
      runs.push({millis:result.best, errors:null, hints:null});
    }
    result.runs = runs;
    changed = true;
  }
  return changed;
}

export function sortedRuns(runs, descending = true) {
  return [...runs].sort((a,b) =>
    (descending ? b.millis - a.millis : a.millis - b.millis) ||
    (a.errors ?? Infinity) - (b.errors ?? Infinity) ||
    (a.hints ?? Infinity) - (b.hints ?? Infinity));
}

export class Game {
  constructor(id, saved = null) {
    this.id = id;
    this.givens = Array.from(puzzles[tierOf(id)][id % perTier], Number);
    this.answer = solve(this.givens)[0];
    this.board = this.givens.slice();
    this.notes = Array(81).fill(0);
    this.selected = this.givens[40] === 0 ? 40 : this.givens.indexOf(0);
    this.history = [];
    this.millis = this.hints = this.errors = 0;
    this.started = this.finished = false;
    if (saved && /^[0-9]{81}$/.test(saved.board) &&
        this.givens.every((n,i) => !n || n === +saved.board[i])) {
      this.board = Array.from(saved.board, Number);
      if (saved.notes?.length === 81) this.notes = saved.notes;
      if (saved.selected >= 0 && saved.selected < 81) this.selected = saved.selected;
      this.history = saved.history || [];
      this.millis = saved.millis || 0;
      this.errors = saved.errors || 0;
      this.hints = saved.hints || 0;
      this.started = true;
      this.finished = this.board.every((n,i) => n === this.answer[i]);
    }
  }
  save() {
    const {notes, selected, millis, hints, errors} = this;
    const state = {board:this.board.join(''),selected,millis,hints,errors};
    // A completed game never needs undo history. Keep all 2,500 wins inexpensive.
    return this.finished ? state : {...state, notes, history:this.history.slice(-40)};
  }
  editable(i) {
    return !this.finished && !this.givens[i];
  }
  wrong(i) {
    return !!this.board[i] && this.board[i] !== this.answer[i];
  }
  get lastCellDigit() {
    const {board, selected} = this;
    if (!this.started || this.finished || board[selected]) return 0;
    // Limit the shortcut to counting the missing digit in a nearly full unit.
    const last = units.some(unit =>
      unit.includes(selected) && unit.every(i => i === selected || board[i]));
    if (!last || board.some((_,i) => this.wrong(i))) return 0;
    return numbers(candidates(board,selected))[0];
  }
  enter(n, {pencil = false, clean = true, assist = false} = {}) {
    const i = this.selected;
    if (!this.editable(i) || n < 0 || n > 9) return false;
    const value = this.board[i];
    const note = pencil && n !== 0;
    if (note ? value : n === value && !this.notes[i]) return false;
    const step = {i, value, notes:[[i, this.notes[i]]]};
    if (note) {
      this.notes[i] ^= 1 << (n-1);
    } else {
      this.board[i] = n;
      this.notes[i] = 0;
      if (assist) ++this.hints;
      if (this.wrong(i)) ++this.errors;
      if (n && clean && !this.wrong(i)) {
        const bit = 1 << (n-1);
        for (const j of peers[i]) {
          if (this.notes[j] & bit) {
            step.notes.push([j,this.notes[j]]);
            this.notes[j] &= ~bit;
          }
        }
      }
    }
    this.started = true;
    this.history.push(step);
    if (this.history.length > 100) this.history.shift();
    this.finished = this.board.every((v,k) => v === this.answer[k]);
    return true;
  }
  undo() {
    if (this.finished || !this.history.length) return false;
    const step = this.history.pop();
    this.selected = step.i;
    this.board[step.i] = step.value;
    for (const [j, prev] of step.notes) this.notes[j] = prev;
    return true;
  }
  autoNotes() {
    if (this.finished) return false;
    const notes = [];
    this.board.forEach((n,i) => {
      if (n) return;
      const mask = candidates(this.board,i);
      if (mask !== this.notes[i]) {
        notes.push([i,this.notes[i]]);
        this.notes[i] = mask;
      }
    });
    if (!notes.length) return false;
    this.started = true;
    this.history.push({i:this.selected, value:this.board[this.selected], notes});
    return true;
  }
}
