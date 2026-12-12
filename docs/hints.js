import {candidates, numbers} from './engine.js';

const locate = i => '第 ' + (Math.floor(i/9)+1) + ' 行第 ' + (i%9+1) + ' 列';
function unit(u) {
  if (u < 9) return '第 ' + (u+1) + ' 行';
  if (u < 18) return '第 ' + (u-8) + ' 列';
  const b = u-18;
  return ['左上','上方中间','右上','左侧中间','正中','右侧中间','左下','下方中间','右下'][b] + '的九宫格';
}
export function explain(h, board) {
  const {kind,i,n} = h;
  const where = locate(i);
  switch (kind) {
    case 'wrong':
      return ['先检查这个数', where + ' 的 ' + board[i] + ' 与本关的唯一解不符。可以先擦掉它，再看看这一行还缺哪些数。'];
    case 'single':
      return ['唯一候选数', where + ' 只能填 ' + n + '。其余 8 个数字都已在同一行、同一列或同一宫出现。'];
    case 'hidden':
      return ['唯一位置', '看' + unit(h.unit) + '。其他空格都与已有的 ' + n + ' 同行、同列或同宫，只有' + where + ' 能填 ' + n + '。'];
    case 'locked':
    case 'pair': {
      const bits = numbers(h.bits).join(' 和 ');
      const cut = numbers(candidates(board,i) & h.bits).join('、');
      const reason = kind === 'locked'
        ? unit(h.from) + ' 中的 ' + bits + ' 一定在' + unit(h.unit) + '内。'
        : unit(h.unit) + ' 内的两个标记格只能填 ' + bits + '，占用了这两个数。';
      return [kind === 'locked' ? '区块排除' : '裸数对',
        reason + where + ' 可排除 ' + cut + '，还剩 ' + h.left.join('、') + '。'];
    }
    case 'branch':
      return ['尝试反证', where + ' 只可能填 ' + h.choices.join('、') + '。先试填 ' + h.choices.find(x => x !== n) + '，沿着受影响的行列推演，会遇到矛盾。'];
  }
}
