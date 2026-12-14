import {Game, difficulties, perTier, total, tierOf, labelOf, defaults, recordWin, restoreRuns, sortedRuns} from './game.js';
import {peers, units, numbers, hint} from './engine.js';
import {explain} from './hints.js';
import {icon} from './icons.js';
import {headerCast, album, unlockAt, portrait} from './friends.js';
import {setupOffline} from './offline.js';

const $ = selector => document.querySelector(selector);
const board = $('#board'), keys = $('#keys'), modal = $('#dialog');
const btn = action => $('[data-action="' + action + '"]');
const base = 'heart-sudoku:1:';
const playKey = id => 'game:' + id;
let toastTimer, storageFailed = false;
function toast(message) {
  const box = $('#toast');
  clearTimeout(toastTimer);
  box.textContent = message;
  box.hidden = false;
  toastTimer = setTimeout(() => { box.hidden = true; }, 2300);
}
function noStorage() {
  if (!storageFailed) toast('暂时无法存档，请检查浏览器的存储空间');
  storageFailed = true;
}
function read(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(base + key)) ?? fallback; }
  catch { noStorage(); return fallback; }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(base + key);
    else localStorage.setItem(base + key, JSON.stringify(value));
  } catch { noStorage(); }
}
const prefs = {...defaults, ...read('settings', {})};
const results = read('results', {});
if (restoreRuns(results, id => read(playKey(id)))) write('results', results);
let companion = read('companion');
$('.cast').innerHTML = headerCast(companion);
function showAlbum(preview) {
  panel('album', '伙伴图鉴', album(Object.keys(results).length, companion, preview));
}
function choose(id) {
  companion = id;
  write('companion',id);
  $('.cast').innerHTML = headerCast(companion);
  closePanel();
  toast('陪玩伙伴已更换');
}
let game, pencil = false, tip = null, screen = '', offline = 'loading';
let runningSince = null;
const timeFormat = ms => {
  const seconds = Math.floor(ms / 1000);
  const hundred = n => String(n).padStart(2,'0');
  return (seconds >= 3600 ? Math.floor(seconds/3600) + ':' : '') +
    hundred(Math.floor(seconds/60) % 60) + ':' + hundred(seconds % 60);
};
function elapsed() {
  return game.millis + (runningSince === null ? 0 : performance.now() - runningSince);
}
function syncClock() {
  if (runningSince !== null) game.millis = elapsed();
  const run = game.started && !game.finished && !document.hidden && !modal.open;
  runningSince = run ? performance.now() : null;
  $('#timer').textContent = timeFormat(game.millis);
}
function save() {
  syncClock();
  if (game.started) write(playKey(game.id), game.save());
}
function startTime() {
  if (!game.started) {
    game.started = true;
    syncClock();
  }
}
function loadGame(id, reset = false) {
  const data = reset ? null : read(playKey(id));
  game = new Game(id, data);
  runningSince = null;
  pencil = false;
  tip = null;
  write('current', id);
  if (reset) write(playKey(id), null);
  $('#difficulty').textContent = difficulties[tierOf(id)];
  $('#level').textContent = '第 ' + (id % perTier + 1) + ' 关';
  btn('levels').setAttribute('aria-label', labelOf(id) + '，选择难度和关卡');
  closePanel();
  if (game.finished) success(false);
}
function openGame(id, reset = false) {
  if (id !== game.id) save();
  loadGame(id, reset);
}

document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
const cells = Array.from({length:81}, (_,i) => {
  const cell = document.createElement('button');
  cell.className = 'cell';
  cell.dataset.cell = i;
  cell.setAttribute('role','gridcell');
  cell.setAttribute('aria-rowindex', 1 + Math.floor(i/9));
  cell.setAttribute('aria-colindex', 1 + i%9);
  if (i%9 === 0) {
    const row = document.createElement('div');
    row.setAttribute('role','row');
    row.className = 'board-row';
    board.append(row);
  }
  board.lastElementChild.append(cell);
  return cell;
});
const digits = Array.from({length:9}, (_,i) => {
  const key = document.createElement('button');
  key.dataset.digit = i+1;
  key.textContent = i+1;
  keys.append(key);
  return key;
});

function draw() {
  const {selected, givens, notes, board:values, finished} = game;
  const current = values[selected];
  const suggestion = prefs.lastCell && !pencil && !tip ? game.lastCellDigit : 0;
  const focus = tip?.unit === undefined ? [] : units[tip.unit];
  const counts = Array(10).fill(0);
  cells.forEach((cell,i) => {
    const n = values[i];
    const wrong = game.wrong(i);
    if (n && !wrong) counts[n]++;
    const names = ['cell'];
    if (!givens[i]) names.push('entry');
    if (peers[selected].includes(i)) names.push('peer');
    if (current && current === n && prefs.highlight) names.push('same');
    if (wrong && (prefs.check || tip?.i === i)) names.push('wrong');
    if (focus.includes(i)) names.push('focus-unit');
    if (tip?.spots?.includes(i)) names.push('source');
    if (selected === i) names.push('selected');
    if (tip?.i === i) names.push('target');
    cell.className = names.join(' ');
    cell.setAttribute('aria-selected', i === selected);
    cell.tabIndex = selected === i ? 0 : -1;
    let text = '';
    if (n) text = n + (givens[i] ? '，题目数字' : wrong && prefs.check ? '，错误' : '，已填');
    else if (notes[i]) text = '笔记 ' + numbers(notes[i]).join('、');
    else text = '空格';
    if (i === selected && suggestion) text += '，推荐填入 ' + suggestion;
    cell.setAttribute('aria-label','第' + (Math.floor(i/9)+1) + '行第' + (i%9+1) + '列，' + text);
    const content = n ? String(n) : notes[i] ? '<span class="marks">' +
      digits.map((_,k) => '<span' + (current === k+1 && prefs.highlight ? ' class="lit"' : '') + '>' +
        ((notes[i] & (1 << k)) ? k+1 : '') + '</span>').join('') + '</span>' : '';
    if (cell.innerHTML !== content) cell.innerHTML = content;
  });
  digits.forEach((key,i) => {
    const suggested = suggestion === i+1;
    key.classList.toggle('complete', counts[i+1] === 9);
    key.classList.toggle('matching', current === i+1 && prefs.highlight);
    key.classList.toggle('suggested', suggested);
    key.setAttribute('aria-label', (pencil ? '笔记 ' : '填入 ') + (i+1) +
      (suggested ? '，推荐' : '') + '，还剩 ' + (9-counts[i+1]) + ' 个');
  });
  $('#timer').hidden = $('.time [data-icon="clock"]').hidden = !prefs.clock;
  $('#pause').setAttribute('aria-label', finished ? '查看过关结果' : '暂停');
  $('#pause').innerHTML = icon(finished ? 'trophy' : 'pause');
  btn('undo').disabled = !game.history.length;
  btn('erase').disabled = !!givens[selected] || !(current || notes[selected]);
  btn('note').setAttribute('aria-pressed', pencil);
  keys.classList.toggle('pencil',pencil);
  $('#controls').hidden = !!tip || finished;
  const box = $('#hint');
  box.hidden = !tip && !finished;
  if (tip) {
    const [title, body] = explain(tip,values);
    box.innerHTML = '<div class="hint-head">' + icon('bulb') + '<b>' + title + '</b>' + dismiss('dismiss-hint') +
      '</div><p>' + body + '</p><div class="hint-actions">' +
      action('dismiss-hint','自己试试','secondary') +
      action('apply-hint',tip.kind === 'wrong' ? '帮我改正' : '帮我填入') + '</div>';
  } else if (finished) {
    box.innerHTML = '<div class="finished">' + icon('heart') + ' 已过关</div>' +
      action('next', nextLabel() + icon('arrow'));
  }
}

function select(i, focus = false) {
  if (game.finished) return;
  startTime();
  tip = null;
  game.selected = i;
  draw();
  if (focus) cells[i].focus({preventScroll:true});
}
function enter(n, assist = false) {
  if (game.finished || (tip && !assist)) return;
  if (game.givens[game.selected]) return toast('这是题目数字，请选一个空格');
  if (game.board[game.selected] && pencil && n && !assist) return toast('请先擦除数字，再做笔记');
  startTime();
  const changed = game.enter(n, {pencil:pencil && !assist, clean:prefs.clean, assist});
  if (!changed) return;
  tip = null;
  save();
  draw();
  if (game.finished) return success(true);
  if (!prefs.check && !game.board.includes(0)) toast('还有数字不正确，点「提示」可以检查');
}
function getHint() {
  if (game.finished) return;
  startTime();
  tip = hint(game.board, game.answer, game.selected);
  game.selected = tip.i;
  draw();
  save();
  requestAnimationFrame(() => $('#hint').scrollIntoView({block:'nearest'}));
}
function toggleNote() {
  if (game.finished || tip) return;
  pencil = !pencil;
  draw();
}
function undo() {
  tip = null;
  if (game.undo()) save();
  draw();
}

const dismiss = (name='close') => '<button class="close" data-action="' + name + '" aria-label="关闭">' + icon('close') + '</button>';
function action(name, label, cls='primary') {
  return '<button class="' + cls + '" data-action="' + name + '">' + label + '</button>';
}
function panel(name, title, body) {
  $('#toast').hidden = true;
  screen = name;
  modal.className = name;
  modal.innerHTML = '<div class="sheet"><header><h2 id="dialog-title" tabindex="-1" autofocus>' + title +
    '</h2>' + dismiss() + '</header>' + body + '</div>';
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  syncClock();
}
function closePanel() {
  if (modal.open) modal.close();
  screen = '';
  syncClock();
  draw();
}
function pause() {
  if (game.finished) return success(false);
  save();
  panel('pause', '休息一下', '<div class="pause-card"><div class="illustration"></div><h3>' +
    labelOf(game.id) + '</h3>' + (prefs.clock ? '<p>已用时 ' + timeFormat(game.millis) + '</p>' : '') +
    '</div>' + action('close','继续游戏') + action('restart',icon('restart') + '重新开始','text-button'));
}
function restart() {
  panel('restart','重新开始这一关？','<p>会清空' + labelOf(game.id) + ' 的当前盘面、笔记和计时，保留已有的过关记录。</p>' +
    action('reset','重新开始') + action('close','取消','text-button'));
}

let tier, page;
const pageSize = 25;
const pages = perTier / pageSize;
function pickTier(t) {
  tier = t;
  let id = t === tierOf(game.id) ? game.id : t*perTier;
  if (t !== tierOf(game.id)) {
    const end = (t+1) * perTier;
    let first;
    for (let i = id; i < end; ++i) {
      if (results[i]) continue;
      first ??= i;
      if (read(playKey(i))) { first = i; break; }
    }
    id = first ?? id;
  }
  page = Math.floor((id%perTier) / pageSize);
  levels();
}
const tierCount = t => Object.keys(results).filter(id => tierOf(+id) === t).length;
function levels() {
  const start = tier*perTier + page*pageSize;
  const tabs = difficulties.map((text,t) => '<button data-tier="' + t +
    '" aria-pressed="' + (t === tier) + '">' + text + '</button>').join('');
  const list = Array.from({length:pageSize},(_,k) => {
    const i = start+k, index = i%perTier + 1;
    const done = results[i], active = i === game.id;
    const progress = active ? game.started && !game.finished : !!read(playKey(i)) && !done;
    const status = (active ? '，当前关卡' : '') + (done ? '，已过关' : progress ? '，进行中' : '');
    return '<button data-level="' + i + '" aria-label="第 ' + index + ' 关' + status + '" class="' +
      (active ? 'active ' : '') + (done ? 'done' : progress ? 'playing' : '') + '">' + index +
      (done ? icon('check') : '') + '</button>';
  }).join('');
  const choices = Array.from({length:pages}, (_,i) => '<option value="' + i + '"' +
    (page === i ? ' selected' : '') + '>' + (i*pageSize + 1) + ' – ' + ((i+1)*pageSize) + ' 关</option>').join('');
  panel('levels', '选择关卡', '<div class="tabs">' + tabs + '</div><div class="tier-summary"><span>' +
    ['直观排除，熟悉棋盘','寻找唯一的空位','交叉推理，逐步排除','尝试区块排除与数对','多步推演，逐一验证'][tier] +
    '</span><span>已过 ' + tierCount(tier) + ' / ' + perTier + '</span></div><div class="levels-grid">' + list +
    '</div><div class="page-bar"><button aria-label="上一页" data-page="-1"' + (!page ? ' disabled' : '') + '>' + icon('back') +
    '</button><label><select aria-label="跳转关卡" id="page">' + choices + '</select>' + icon('down') +
    '</label><button aria-label="下一页" data-page="1"' + (page+1 === pages ? ' disabled' : '') + '>' + icon('next') +
    '</button></div><p class="legend"><span class="dot"></span>进行中 ' + icon('check') + ' 已过关</p>');
}
function runRows(runs, descending) {
  const fastest = sortedRuns(runs, false)[0];
  const count = n => Number.isInteger(n) ? n + ' 次' : '—';
  return sortedRuns(runs, descending).map(run => {
    const badge = run === fastest ? '<span class="fastest">最快</span>' : '';
    const tone = run.errors == null ? '' : run.errors === 0 ? 'clean' : 'mistakes';
    return '<tr><td>' + timeFormat(run.millis) + badge + '</td><td class="' + tone + '">' +
      count(run.errors) + '</td><td>' + count(run.hints) + '</td></tr>';
  }).join('');
}
function runTable(id) {
  const {runs} = results[id];
  const clean = sortedRuns(runs, false).find(run => run.errors === 0);
  const unknown = runs.some(run => run.errors == null || run.hints == null);
  const benchmark = clean && runs.length > 1
    ? '<div class="clean-best">' + icon('check') + '零失误最快 <strong>' + timeFormat(clean.millis) + '</strong></div>'
    : '';
  return '<div class="run-list"><table data-run-id="' + id + '" aria-label="本关通关记录"><thead><tr>' +
    '<th scope="col" aria-sort="descending"><button data-action="sort-time" aria-label="用时从长到短，点按切换排序">用时 ' +
    icon('arrow') + '</button></th><th scope="col">失误</th><th scope="col">代填</th>' +
    '</tr></thead><tbody>' + runRows(runs,true) + '</tbody></table></div>' + benchmark +
    (unknown ? '<p class="legacy-note">「—」表示旧版未保存该项次数。</p>' : '');
}
function sortTime() {
  const header = modal.querySelector('[aria-sort]');
  const descending = header.getAttribute('aria-sort') !== 'descending';
  const runs = results[modal.querySelector('[data-run-id]').dataset.runId].runs;
  modal.querySelector('tbody').innerHTML = runRows(runs,descending);
  header.setAttribute('aria-sort',descending ? 'descending' : 'ascending');
  header.querySelector('button').setAttribute('aria-label', (descending ? '用时从长到短' : '用时从短到长') + '，点按切换排序');
  modal.querySelector('.run-list').scrollTop = 0;
}
function selectLevel(id) {
  if (!results[id]) return game.id === id ? closePanel() : openGame(id);
  const saved = read(playKey(id));
  const resume = game.id === id ? !game.finished : saved && saved.board !== new Game(id).answer.join('');
  tier = tierOf(id);
  page = Math.floor((id % perTier) / pageSize);
  panel('replay',labelOf(id), runTable(id) +
    '<button class="primary" data-' + (resume ? 'resume' : 'replay') + '="' + id + '">' +
    (resume ? '继续本关' : '再玩一次') + '</button>' + action('back-levels','返回选关','text-button'));
}

function stats() {
  const records = Object.values(results);
  const rows = difficulties.map((name,i) => {
    const count = tierCount(i);
    return '<div class="stat"><b>' + name + '</b><progress max="' + perTier + '" value="' + count +
      '"></progress><span>' + count + ' / ' + perTier + '</span></div>';
  }).join('');
  panel('stats','我的记录','<div class="summary"><div><strong>' + records.length +
    '</strong>累计过关</div><div><strong>' + records.filter(r=>r.solo).length +
    '</strong>无代填过关</div><div><strong>' + records.filter(r=>r.clean).length +
    '</strong>零失误过关</div></div>' + rows +
    '<p class="muted">每关只计一次，记录保存在这台设备上。</p>' + action('levels','选择关卡' + icon('arrow')));
}
function settings() {
  const toggles = [
    ['check','错误提醒','用红色标出填错的数字'],
    ['highlight','同数高亮','点选数字，找出棋盘上的相同数字'],
    ['lastCell','最后一格高亮','选中行、列或宫中唯一的空格，点亮对应数字键'],
    ['clean','自动清理笔记','填对后，移除同行、列、宫的相同笔记'],
    ['clock','显示计时','隐藏时仍会记录过关用时']
  ];
  panel('settings','设置',toggles.map(([key,name,desc]) =>
    '<label class="setting"><span><b>' + name + '</b><small>' + desc + '</small></span><input type="checkbox" data-pref="' +
    key + '" ' + (prefs[key] ? 'checked' : '') + '></label>').join('') +
    (game.finished ? '' : action('notes-all',icon('pencil') + '自动填写候选数','secondary')) +
    action('restart',icon('restart') + '重新开始本关','text-button'));
}
function help() {
  panel('help','玩法说明',
    '<h3>每个数字只出现一次</h3><p>在空格里填入 1 到 9，让每一行、每一列和每个粗线围成的 3 × 3 宫都没有重复的数字。</p>' +
    '<h3>选格与填数</h3><p>点空格，再点数字。深色是题目，绿色是你填的数。点一个已填的数字，就能看到它的其他位置。填满 9 个后，数字键会变淡。</p>' +
    '<h3>只差一格时</h3><p>在设置里开启「最后一格高亮」，选中一行、一列或一宫里唯一的空格时，对应的数字键会亮起。仍需自己填数，不计入代填次数。做笔记或盘面有错时不会亮起。</p>' +
    '<h3>暂时拿不准？</h3><p>打开「笔记」可以标上几个候选数，再点一次数字即可取消。在设置里也能自动填写候选数。关闭「笔记」后就能正式填数。</p>' +
    '<h3>卡住时点「提示」</h3><p>先看推理，再决定要不要代填。看提示不计入代填次数。选关时会保留每一关的进度。</p>' +
    action('close','知道了'));
}
function offlinePanel() {
  const state = {
    loading:'正在保存游戏和全部题库。请保持联网，等待页面下方显示「已可离线」。',
    ready:'游戏和 2,500 道题都已保存在本机，断网也能玩。',
    failed:'离线内容尚未准备好。请在联网时刷新页面，等到显示「已可离线」。',
    unsupported:'请使用 Safari 打开游戏的 HTTPS 地址，才能保存离线内容。'
  };
  panel('offline','离线游玩','<p>' + state[offline] + '</p><h3>在 iPhone 上安装</h3>' +
    '<p>在 Safari 轻点「共享」，选择「添加到主屏幕」。如果看到「作为网页 App 打开」，请保持开启。</p>' +
    '<p>添加后，联网从主屏幕图标打开一次，等到下方显示「已可离线」。建议从这个图标开始游戏，Safari 标签页和主屏幕的存档可能是分开的。</p>' +
    '<p class="muted">清除网站数据或删除网页 App 可能会丢失本机进度。两台手机分别保存。</p>' +
    (offline === 'failed' ? action('reload','重新加载') : action('close','知道了')));
}
function nextLabel() {
  if (game.id === total-1) return '选择关卡';
  if ((game.id+1)%perTier === 0) return '进入' + difficulties[tierOf(game.id+1)] + '难度';
  return '下一关';
}
function success(record) {
  syncClock();
  let unlocked;
  if (record) {
    const old = results[game.id];
    results[game.id] = recordWin(old, game);
    if (!old) unlocked = unlockAt(Object.keys(results).length);
    write('results',results);
    save();
  }
  const title = Object.keys(results).length === total ? '全部通关！' : '顺利过关！';
  const art = unlocked
    ? '<div class="new-friend">' + portrait(unlocked.id) + '<b>解锁新伙伴 · ' + unlocked.name + '</b><p>' +
        unlocked.line + '</p><button data-choose="' + unlocked.id + '">让' + unlocked.name + '陪我玩' + icon('heart') + '</button></div>'
    : '<div class="illustration"></div>';
  panel('success',title,art + '<h3>' + labelOf(game.id) +
    '</h3><div class="summary"><div><strong>' + timeFormat(game.millis) +
    '</strong>用时</div><div><strong>' + game.errors + '</strong>失误</div><div><strong>' +
    game.hints + '</strong>代填</div></div>' + action('next',nextLabel() + icon('arrow')) +
    action('levels','选择其他关卡','text-button'));
}

const actions = {
  album:() => showAlbum(),
  levels:() => pickTier(tierOf(game.id)),
  'back-levels':levels, 'sort-time':sortTime, stats, settings, help, pause, restart,
  reset:() => openGame(game.id, true),
  next:() => {
    if (game.id === total-1) return pickTier(tierOf(game.id));
    selectLevel(game.id+1);
  },
  'notes-all':() => {
    const changed = game.autoNotes();
    closePanel();
    save();
    toast(changed ? '已填写候选数，可撤销' : '候选数没有变化');
  },
  note:toggleNote, undo, erase:() => enter(0), hint:getHint,
  'dismiss-hint':() => { tip = null; draw(); },
  'apply-hint':() => enter(tip.n,true),
  offline:offlinePanel, reload:() => location.reload(), close:closePanel
};
document.addEventListener('click', event => {
  const hit = event.target.closest('button');
  if (!hit || hit.disabled) return;
  const d = hit.dataset;
  if ('cell' in d) select(+d.cell);
  else if ('digit' in d) enter(+d.digit);
  else if ('tier' in d) pickTier(+d.tier);
  else if ('page' in d) { page += +d.page; levels(); }
  else if ('level' in d) selectLevel(+d.level);
  else if ('friend' in d) showAlbum(d.friend);
  else if ('choose' in d) choose(d.choose);
  else if ('resume' in d) game.id === +d.resume ? closePanel() : openGame(+d.resume);
  else if ('replay' in d) openGame(+d.replay, true);
  else actions[d.action]?.();
});
modal.addEventListener('change', event => {
  const el = event.target;
  if (el.id === 'page') { page = +el.value; levels(); }
  if (el.dataset.pref) {
    prefs[el.dataset.pref] = el.checked;
    write('settings',prefs);
    draw();
  }
});
modal.addEventListener('click', e => {
  if (e.target === modal) closePanel();
});
modal.addEventListener('cancel', e => { e.preventDefault(); closePanel(); });
document.addEventListener('keydown', event => {
  if (modal.open || game.finished || event.altKey) return;
  const key = event.key.toLowerCase();
  if (tip) {
    if (key === 'escape') actions['dismiss-hint']();
    return;
  }
  const i = game.selected;
  if (key === 'z' && (event.metaKey || event.ctrlKey)) undo();
  else if (event.ctrlKey || event.metaKey) return;
  else if (/^[0-9]$/.test(key)) enter(+key);
  else if (['backspace','delete'].includes(key)) enter(0);
  else if (key === 'n') toggleNote();
  else if (key === 'h') getHint();
  else if (key === 'escape') pause();
  else if (key === 'arrowright') select(i%9 === 8 ? i : i+1, true);
  else if (key === 'arrowleft') select(i%9 === 0 ? i : i-1, true);
  else if (key === 'arrowup') select(i<9 ? i : i-9,true);
  else if (key === 'arrowdown') select(i>71 ? i : i+9,true);
  else return;
  event.preventDefault();
});

loadGame(read('current',0));
setInterval(() => {
  if (runningSince !== null) $('#timer').textContent = timeFormat(elapsed());
}, 500);
document.addEventListener('visibilitychange',() => {
  if (document.hidden) save();
  else syncClock();
});
window.addEventListener('pagehide',save);
window.addEventListener('pageshow',syncClock);
setupOffline(status => {
  offline = status;
  $('#offline-label').textContent = {
    loading:'正在准备离线题库', ready:'已可离线',
    failed:'离线准备未完成', unsupported:'离线使用说明'
  }[status];
  $('#offline [data-icon]').innerHTML = icon(status === 'ready' ? 'ready' : 'cloud');
  if (screen === 'offline') offlinePanel();
});
