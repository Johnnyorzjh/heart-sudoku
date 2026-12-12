import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game, recordWin, restoreRuns, sortedRuns} from '../docs/game.js';

function finished(id, millis, errors, hints) {
  const game = new Game(id);
  game.board = game.answer.slice();
  game.finished = true;
  return Object.assign(game, {millis,errors,hints});
}

test('replays keep independent time, mistake and hint counts in either time order', () => {
  const slow = {millis:455003, errors:0, hints:2};
  const fast = {millis:285500, errors:9, hints:0};
  const tie = {millis:285500, errors:1, hints:1};
  const result = [fast,slow,tie,fast].reduce(recordWin,undefined);
  assert.equal(result.best,fast.millis);
  assert.ok(result.clean && result.solo);
  assert.deepEqual(sortedRuns(result.runs),[slow,tie,fast,fast]);
  assert.deepEqual(sortedRuns(result.runs,false),[tie,fast,fast,slow]);
  assert.deepEqual(result.runs,[fast,slow,tie,fast]);
});

test('upgrade pairs a legacy best with its own counts only when the stored finish matches', () => {
  const results = {
    0:{best:371125.76,clean:true,solo:true},
    1:{best:150000,clean:true,solo:true},
    2:{best:100000,clean:false,solo:true},
    3:{best:260000,clean:true,solo:true}
  };
  const partial = new Game(2);
  partial.millis = results[2].best;
  const saves = [finished(0,371125.76,4,1).save(),finished(1,232000,0,0).save(),partial.save()];
  assert.ok(restoreRuns(results, id => saves[id]));
  assert.deepEqual(results[0].runs,[{millis:371125.76,errors:4,hints:1}]);
  assert.deepEqual(sortedRuns(results[1].runs),[
    {millis:232000,errors:0,hints:0}, {millis:150000,errors:null,hints:null}
  ]);
  for (const id of [2,3]) {
    assert.deepEqual(results[id].runs,[{millis:results[id].best,errors:null,hints:null}]);
  }
  const restored = JSON.parse(JSON.stringify(results));
  assert.equal(restoreRuns(restored, () => assert.fail('already restored')),false);
  assert.deepEqual(restored,results);
  const replay = recordWin(restored[2],finished(2,118000,0,1));
  assert.equal(replay.runs.length,2);
  assert.equal(replay.best,100000);
  assert.ok(replay.solo && replay.clean);
});

test('wrong guesses count after undo, erasure and resuming, notes do not', () => {
  const g = new Game(1);
  const wrong = g.answer[g.selected] % 9 + 1;
  g.enter(wrong, {pencil:true});
  assert.equal(g.errors,0);
  g.enter(wrong);
  g.undo();
  g.enter(wrong);
  g.enter(0);
  const resumed = new Game(1,g.save());
  assert.equal(resumed.errors,2);
  for (let i=0; i<81; ++i) {
    resumed.selected=i;
    resumed.enter(resumed.answer[i]);
  }
  assert.ok(resumed.finished);
  const record = recordWin(undefined,resumed);
  assert.equal(record.clean,false);
  assert.equal(record.runs[0].errors,2);
});
