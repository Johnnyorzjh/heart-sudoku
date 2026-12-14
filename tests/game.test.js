import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {Game, labelOf} from '../docs/game.js';
import {peers} from '../docs/engine.js';
import {unlockAt, headerCast} from '../docs/friends.js';

test('givens are fixed, notes are cleaned on entry and restored by undo after reopening', () => {
  const g = new Game(0);
  g.selected = g.givens.findIndex(Boolean);
  assert.equal(g.enter(0),false);
  const i = g.givens.indexOf(0);
  const j = peers[i].find(k => !g.givens[k]);
  const digit = g.answer[i];
  g.selected = j;
  g.enter(digit, {pencil:true});
  g.selected = i;
  g.enter(digit);
  assert.equal(g.notes[j],0);
  const resume = new Game(0,JSON.parse(JSON.stringify(g.save())));
  assert.equal(resume.board[i],digit);
  assert.ok(resume.undo());
  assert.equal(resume.notes[j], 1 << (digit-1));
  assert.equal(resume.board[i],0);
  assert.equal(resume.errors,0);
});

test('incorrect values, hint fills and restart', () => {
  const g = new Game(2499);
  assert.equal(labelOf(g.id),'大师 · 第 500 关');
  const i = g.selected;
  g.enter(g.answer[i] % 9 + 1);
  assert.equal(g.errors,1);
  assert.ok(g.wrong(i));
  g.enter(g.answer[i],{assist:true});
  assert.equal(g.hints,1);
  assert.ok(!g.wrong(i));
  for (const [j,n] of g.answer.entries()) {
    g.selected = j;
    g.enter(n);
  }
  assert.ok(g.finished);
  assert.ok(new Game(2499,g.save()).finished);
  assert.ok(!g.undo());
  assert.ok(!new Game(2499).finished);
  assert.ok(JSON.stringify(g.save()).length < 250);
});

test('mass candidate entry is one undoable operation', () => {
  const g = new Game(1040);
  assert.ok(g.autoNotes());
  assert.ok(g.notes.some(Boolean));
  assert.ok(g.undo());
  assert.ok(g.notes.every(n=>n===0));
});

// 入门第 1 关。第 3 行第 6 列缺 6，第 2 行第 6 列缺 3。
const lastTwo = '563184927291750648487920531726431859849265713135897462914572386672348195358619274';

test('the initial selection does not reveal a digit before play starts', () => {
  const g = new Game(10); // The centre is the last empty cell in column 5.
  assert.equal(g.lastCellDigit,0);
  g.started = true;
  assert.equal(g.lastCellDigit,5);
});

test('last-cell highlights follow the selected row without entering a value or using a hint', () => {
  const g = new Game(0, {board:lastTwo, selected:23});
  const before = JSON.stringify(g.save());
  assert.equal(g.lastCellDigit,6);
  assert.equal(JSON.stringify(g.save()),before);
  g.selected = 14;
  assert.equal(g.lastCellDigit,3);
  g.enter(3);
  assert.equal(g.lastCellDigit,0);
  g.selected = 23;
  assert.equal(g.lastCellDigit,6);
  assert.equal(g.board[23],0);
  g.enter(6);
  assert.ok(g.finished);
  assert.equal(g.lastCellDigit,0);
  assert.equal(g.hints,0);
  assert.equal(g.errors,0);
});

test('a column or box with one blank qualifies, an ordinary single does not', () => {
  const g = new Game(0, {board:lastTwo, selected:14});
  g.enter(3);
  g.selected = 23;
  g.board[22] = 0; // One blank in column 6, two in both the row and box.
  assert.equal(g.lastCellDigit,6);
  g.board[50] = 0; // Still only one candidate, but every unit has multiple blanks.
  assert.equal(g.lastCellDigit,0);
  g.board[22] = 2;
  g.board[25] = 0; // Only the upper middle box has one blank.
  assert.equal(g.lastCellDigit,6);
  g.selected = 13;
  assert.equal(g.lastCellDigit,0);
});

test('a wrong entry anywhere suppresses the last-cell highlight until corrected', () => {
  const g = new Game(0, {board:lastTwo, selected:79});
  g.enter(3);
  g.selected = 23;
  assert.equal(g.lastCellDigit,0);
  g.undo();
  g.selected = 23;
  assert.equal(g.lastCellDigit,6);
  assert.equal(g.errors,1);
});

test('all friends, app icons, scripts and assets are available for offline use', () => {
  const cast = Array.from({length:101},(_,i)=>unlockAt(i)).filter(Boolean);
  assert.equal(new Set(cast.map(c=>c.id)).size,10);
  assert.equal(unlockAt(1).name,'甜心');
  const root = new URL('../docs/',import.meta.url);
  const files = readdirSync(root, {recursive:true,withFileTypes:true}).filter(d=>d.isFile());
  const sw = readFileSync(new URL('sw.js',root),'utf8');
  for (const f of files) {
    if (f.name.startsWith('.') || f.name === 'sw.js') continue;
    assert.ok(sw.includes(f.name), f.name + ' missing from offline manifest');
  }
  for (const c of cast) {
    assert.ok(headerCast(c.id).includes(c.id + '.webp'));
    assert.ok(readFileSync(new URL('characters/' + c.id + '.webp',root)).length > 1000);
  }
});
