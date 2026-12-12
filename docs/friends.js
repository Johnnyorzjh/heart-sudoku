import {icon} from './icons.js';

const cast = [
  ['sweetie','甜心',1,'今天的第一颗心，给认真填数的你。'],
  ['spectator','看客',3,'西瓜切好了，我坐这儿看你解。'],
  ['mom','妈妈',5,'伞带了，水也带了。慢慢来呀。'],
  ['thankful','感恩者',10,'谢谢你，给九宫格里的每个数字找到了家。'],
  ['sister','姐姐',15,'剩下的格子交给你，今天的晚饭交给我。'],
  ['abstract','抽象家',20,'耳机里这首歌的前奏，刚好够你填完一宫。'],
  ['ugly_collector','丑东西收集者',30,'捡到一只小青蛙，和你猜的一样可爱。'],
  ['self_strategy','自我攻略者',50,'你刚填了个 5，是不是在等我凑齐 520？'],
  ['attacker','讨伐者',75,'哪一格还不肯交代？让我瞧瞧。'],
  ['player','玩家',100,'敬第 100 次过关，也敬下一次心动。']
].map(([id,name,at,line]) => ({id,name,at,line}));

export const unlockAt = count => cast.find(c => c.at === count);
const countOpen = count => cast.filter(c => c.at <= count).length;
export const portrait = id => '<img src="./characters/' + id + '.webp" draggable="false" alt="">';
export function headerCast(chosen) {
  if (!cast.some(c => c.id === chosen)) return ['mom','sweetie','spectator'].map(portrait).join('');
  return icon('heart') + portrait(chosen) + icon('heart');
}

export function album(count, chosen, preview) {
  const active = cast.find(c => c.id === (preview || chosen)) ?? cast[0];
  const unlocked = active.at <= count;
  const picked = chosen === active.id;
  const list = cast.map(c => {
    const open = count >= c.at;
    return '<button data-friend="' + c.id + '" aria-pressed="' + (c.id === active.id) + '" aria-label="' +
      (open ? c.name : '通过 ' + c.at + ' 关解锁') + '"><span>' +
      (open ? portrait(c.id) : icon('lock')) + (c.id === chosen ? icon('heart') : '') +
      '</span><small>' + (open ? c.name : c.at + ' 关') + '</small></button>';
  }).join('');
  const pick = unlocked
    ? '<button class="primary" data-choose="' + active.id + '"' + (picked ? ' disabled' : '') + '>' +
      (picked ? icon('check') + '正在陪玩' : '让' + active.name + '陪我玩') + '</button>'
    : '<button class="primary" data-action="close">继续闯关' + icon('arrow') + '</button>';
  const description = unlocked ? active.line : '再通过 ' + (active.at-count) + ' 个不同关卡，就能邀请' + active.name + '陪玩。';
  return '<div class="friend-preview">' + portrait(active.id) + '<div><h3>' + active.name +
    '</h3><p>' + description + '</p></div></div>' +
    '<div class="album-count"><span>任意难度，重复过关只计一次</span><b>已解锁 ' + countOpen(count) +
    ' / 10</b></div><div class="album-grid">' + list + '</div>' + pick +
    (chosen ? '<button class="text-button" data-choose="">恢复三人合照</button>' : '');
}
