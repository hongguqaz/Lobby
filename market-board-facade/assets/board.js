/* Market Board Facade - Lobby.  The daily market board, for viewing only.

   This page is a drawing machine without a single number in it.  Everything on the board (series, order, names, remarks) comes
   from three files that the market database in the private Drive repository writes every day beside its raw data:

     market-board-facade/data/market/board/board.json     what stands on the board, with some thirteen months of daily values
     market-board-facade/data/market/board/history.json   the same series week by week since 2000, read when a long range is chosen
     market-board-facade/data/market/board/curves.json    every day since 2000 of the yield curves, read when an early day of them is asked for

   It reads them through the GitHub API with a token kept in this browser only (localStorage key ds.github.token, the one the Fin Lab
   boards use) and holds them in memory: nothing is copied into Lobby, and nothing of the data stays in the browser once the page is
   closed.  Without a token that may read the private repository there are no numbers to see.

   To change what the board shows, edit marketdb/board_plan.py in Drive, not this file.  The arithmetic is in core.js, the tab of the
   yield curves in curves.js and surface.js. */
(function () {
  'use strict';

  const B = window.MarketBoard;
  const GITHUB = 'https://api.github.com';
  const DEFAULTS = { owner: 'hongguqaz', repo: 'Drive', branch: '', path: 'market-board-facade/data/market/board' };
  const KEYS = { token: 'ds.github.token', config: 'market-board.config', view: 'market-board.view', theme: 'lobby-theme' };
  const OLD = 4;                                       // days after which the board says that it was not renewed
  const PAST = 5;                                      // days behind the board after which a value is no news any more
  const AGAIN = 6 * 3600 * 1000;                       // a page left open reads the files again when it is looked at after this long
  const LEAST = 232;                                   // pixels: the height of a chart; style.css gives .plot the same

  const $ = (id) => document.getElementById(id);
  const has = (x) => x !== null && x !== undefined;

  /* ------------------------------------------------------------------ elements: text is always set as text, never as markup */

  function fill(node, attrs, children) {
    Object.keys(attrs || {}).forEach((k) => {
      const value = attrs[k];
      if (value === null || value === undefined || value === false) return;
      if (k === 'text') node.textContent = value;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), value);
      else node.setAttribute(k, value === true ? '' : value);
    });
    children.flat(2).forEach((c) => { if (has(c) && c !== false) node.append(c); });
    return node;
  }
  const el = (tag, attrs, ...children) => fill(document.createElement(tag), attrs, children);
  const draw = (tag, attrs, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, children);

  const pen = document.createElement('canvas').getContext('2d');
  function textWidth(text, size) {
    pen.font = `${size}px ${getComputedStyle(document.body).fontFamily}`;
    return pen.measureText(text).width;
  }
  const link = (href, text) => (/^https:\/\//.test(href || '') ? el('a', { href, target: '_blank', rel: 'noopener noreferrer', text }) : el('span', { text }));

  /* ------------------------------------------------------------------ what this browser remembers: the token and the last view, no data */

  function recall(key, otherwise) {
    try { const kept = JSON.parse(localStorage.getItem(key)); return kept && typeof kept === typeof otherwise ? kept : otherwise; } catch (e) { return otherwise; }
  }
  function remember(key, value) {
    try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch (e) { /* no storage: it lasts as long as the page */ }
  }
  const visible = (token) => token.replace(/[^\x21-\x7e]/g, '');          // a paste may bring blanks and characters nobody sees
  const state = {
    token: visible(recall(KEYS.token, '')), config: Object.assign({}, DEFAULTS, recall(KEYS.config, {})),
    view: Object.assign({ range: '1y', base: 'd' }, recall(KEYS.view, {})),
    board: null, daily: null, weekly: null, curves: null, readings: {}, tab: '', tables: new Set(), picked: {}, charts: [], ticket: 0, read: 0,
  };
  const range = () => B.RANGES.find((r) => r.id === state.view.range) || B.RANGES[3];
  const base = () => B.BASES.find((b) => b.id === state.view.base) || B.BASES[0];

  /* ------------------------------------------------------------------ reading the private repository */

  class Refused extends Error {
    constructor(status, limited) { super(`GitHub ${status}`); this.status = status; this.limited = limited; }
  }
  async function fetchFile(name, token, config) {
    const part = encodeURIComponent, path = `${config.path}/${name}`.split('/').filter(Boolean).map(part).join('/');
    const url = `${GITHUB}/repos/${part(config.owner)}/${part(config.repo)}/contents/${path}${config.branch ? `?ref=${part(config.branch)}` : ''}`;
    const answer = await fetch(url, { cache: 'no-store', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' } })
      .catch(() => { throw new Refused(0); });
    if (!answer.ok) throw new Refused(answer.status, answer.headers.get('x-ratelimit-remaining') === '0');
    return answer.json().catch((error) => { throw error instanceof SyntaxError ? error : new Refused(0); });          // cut off on the way
  }
  function explain(error, config) {
    const where = `${config.owner}/${config.repo}`;
    if (error instanceof Refused) {
      if (!error.status) return '네트워크 오류: api.github.com에 닿지 못했습니다.';
      if (error.status === 401) return '토큰이 맞지 않거나 기한이 지났습니다(401). 설정에 새 토큰을 넣으세요.';
      if (error.limited) return 'GitHub의 시간당 요청 한도를 다 썼습니다. 잠시 뒤에 다시 읽으세요.';
      if (error.status === 403) return `GitHub가 거절했습니다(403). 토큰에 ${where}의 Contents 읽기 권한이 있는지 확인하세요.`;
      if (error.status === 404) return `자료 파일을 찾지 못했습니다(404). 토큰이 ${where}를 읽을 수 있는지, ${config.branch ? `브랜치 ${config.branch}` : '기본 브랜치'}에 ${config.path} 폴더가 있는지 확인하세요.`;
      return `GitHub가 응답하지 않습니다(${error.status}). 잠시 뒤에 다시 읽으세요.`;
    }
    if (error instanceof SyntaxError) return '자료 파일이 잘렸거나 깨졌습니다. 다시 읽으세요.';
    if (error.constructor === Error) return error.message;
    console.error(error);
    return `자료 파일에 있어야 할 것이 없어 그리지 못했습니다(${error.message}).`;
  }

  function say(text, tone) {
    const box = $('notice');
    box.hidden = !text;
    box.className = `notice ${tone || ''}`;
    box.replaceChildren(text ? el('p', { text }) : '');
    if (tone === 'bad') { if ($('detail').open) $('detail').close(); box.scrollIntoView({ block: 'center' }); }
  }

  async function load() {
    const ticket = ++state.ticket;
    if (!document.documentElement.dataset.gate) { say('화면 파일을 다 받지 못했습니다. 새로 고치세요.', 'bad'); return; }          // start.js or gate.js was lost on the way: no key was asked for
    if (!state.token) {
      $('asof').textContent = '토큰 없음';
      say('이 화면은 비공개 저장소(Drive)의 자료를 직접 읽어 그립니다. Fin Lab 게시판에서 쓰는 GitHub 토큰을 아래에 한 번 넣으면 열립니다. 토큰은 이 브라우저에만 남습니다.', 'warn');
      settings(true);
      return;
    }
    say(''); asking = null;
    document.body.classList.add('waiting');
    if (!state.board) $('asof').textContent = '자료를 읽는 중…';
    try {
      const board = B.verify(await fetchFile('board.json', state.token, state.config), 'days');
      if (ticket !== state.ticket) return;
      take(board);
      if (range().long) {
        try { await loadHistory(ticket); } catch (error) { if (ticket === state.ticket) { state.view.range = '1y'; say(`긴 기간 자료를 읽지 못해 1년으로 보여 드립니다. ${explain(error, state.config)}`, 'bad'); } }
      }
      if (ticket === state.ticket) { if ($('detail').open) $('detail').close(); route(); }
    } catch (error) {
      if (ticket !== state.ticket) return;
      if (!state.board) $('asof').textContent = '읽지 못함';
      say(explain(error, state.config), 'bad');
      if (error instanceof Refused && [401, 403, 404].includes(error.status)) settings(true);
    } finally {
      if (ticket === state.ticket) document.body.classList.remove('waiting');
    }
  }

  function take(board) {
    state.board = board;
    state.weekly = state.curves = asking = null;
    state.read = Date.now();
    state.daily = { days: board.days, series: {} };
    state.readings = {};
    Object.keys(board.series).forEach((id) => {
      state.daily.series[id] = board.series[id].v;
      state.readings[id] = B.reading(board.series[id], board.days);
    });
    const made = board.made || '';
    $('asof').textContent = `${B.fullDay(board.end)}까지의 자료` + (made ? ` · ${B.shortDay(made.slice(0, 10))} ${made.slice(11, 16)} 갱신` : '');
    const behind = Object.keys(board.series).filter(old).length, status = board.tabs.find((t) => t.blocks.some((b) => b.type === 'status'));
    $('dates').replaceChildren('기준일 ', ...(board.asof || []).map(([name, id]) => el('span', { title: board.series[id].name }, name, el('b', { text: state.readings[id].day ? B.shortDay(state.readings[id].day) : '–' }))),
      status ? el('a', { href: `#${status.id}`, text: behind ? `늦은 자료 ${behind}개` : '늦은 자료 없음' }) : '');
    $('dates').hidden = false;
    remind();
  }
  /** Says so when the board was not renewed for some days, counted in Seoul's calendar; clears the notice otherwise. */
  function remind() {
    const end = state.board.end, late = Math.floor((Date.now() + 9 * 3600000 - Date.parse(end)) / 86400000);
    say(late > OLD ? `마지막 자료가 ${late}일 전(${B.fullDay(end)})입니다. 매일 갱신 작업이 돌고 있는지 확인하세요.` : '', 'warn');
  }

  /** The weekly file, once, when a long range is first asked for. */
  async function loadHistory(ticket) {
    if (state.weekly) return;
    const history = B.unfold(B.verify(await fetchFile('history.json', state.token, state.config), 'weeks'));
    if (ticket === state.ticket) state.weekly = history;
  }
  /** Every day of the curves since 2000, once, when an early day is first asked for; who asks meanwhile waits for the same answer. */
  let asking = null;
  function loadCurves(ticket) {
    if (state.curves) return Promise.resolve();
    const answer = asking || fetchFile('curves.json', state.token, state.config).then((file) => { if (ticket === state.ticket) state.curves = B.unroll(B.verify(file, 'days'), state.daily); });
    asking = answer;
    return answer.finally(() => { if (asking === answer) asking = null; });
  }

  /* ------------------------------------------------------------------ the frame: tabs, range, base, settings */

  function route() {
    if (!state.board) return;
    const wanted = location.hash.slice(1);
    const tab = state.board.tabs.find((t) => t.id === wanted) || state.board.tabs[0];
    const same = tab.id === state.tab;
    state.tab = tab.id;
    const held = $('tabs').contains(document.activeElement);
    $('tabs').replaceChildren(...state.board.tabs.map((t) => el('a', { href: `#${t.id}`, 'aria-current': t === tab ? 'page' : null, text: t.name })));
    const open = $('tabs').querySelector('[aria-current]');
    if (held) open.focus({ preventScroll: true });
    $('tabs').scrollLeft = open.offsetLeft - ($('tabs').clientWidth - open.offsetWidth) / 2;
    document.title = `${tab.name} - Market Board Facade - Lobby`;
    filters(tab);
    show(tab);
    if (!same) window.scrollTo(0, 0);
  }

  /** The choices that hold for everything below them. */
  function filters(tab) {
    const kinds = new Set(tab.blocks.map((b) => b.type));
    const choice = (name, [title, more], options, now, change) => el('fieldset', { class: 'choice' }, el('legend', null, title, el('span', { class: 'more', text: more })),
      options.map((o) => el('label', null, el('input', { type: 'radio', name, value: o.id, checked: o.id === now, onchange: () => change(o.id) }), el('span', { text: o.name }))));
    $('filters').replaceChildren(
      ...(kinds.has('lines') || kinds.has('bars') ? [choice('range', ['그래프', ' 기간'], B.RANGES, range().id, chooseRange)] : []),
      ...(kinds.has('matrix') ? [choice('base', ['표의 변화', ' 기준'], B.BASES, base().id, (id) => { state.view.base = id; remember(KEYS.view, state.view); show(tab); })] : []),
      ...(kinds.has('curves') ? curves.choices() : []));
    $('filters').hidden = !$('filters').children.length;
  }

  async function chooseRange(id) {
    const before = state.view.range, ticket = state.ticket;
    state.view.range = id;
    remember(KEYS.view, state.view);
    if (range().long && !state.weekly) {
      document.body.classList.add('waiting');          // the charts keep their last picture until the long history is here
      try { await loadHistory(ticket); if (ticket === state.ticket) remind(); } catch (error) {
        if (ticket === state.ticket && state.view.range === id) { state.view.range = before; say(`긴 기간 자료를 읽지 못했습니다. ${explain(error, state.config)}`, 'bad'); }
      }
      if (ticket !== state.ticket) return;
      document.body.classList.remove('waiting');
    }
    remember(KEYS.view, state.view);
    document.querySelectorAll('input[name="range"], input[name="detail-range"]').forEach((i) => { i.checked = i.value === state.view.range; });
    paint();
  }

  function show(tab) {
    state.charts = [];
    $('blocks').replaceChildren(...tab.blocks.map((block) => { try { return (BLOCKS[block.type] || unknown)(block); } catch (error) { return card(block, '', failed(error)); } }));
    paint();
  }
  const unknown = (block) => card(block, '', el('p', { class: 'empty', text: `이 화면이 모르는 묶음입니다: ${block.type}` }));
  /** What stands in the place of a block or a chart that cannot be drawn; the others go on. */
  const failed = (error) => { console.error(error); return el('p', { class: 'empty', text: `그리지 못했습니다(${error.message}).` }); };

  /** Charts are drawn once they stand on the page, as wide as their card and as high as its neighbour lets them be, and again when the page changes its width. */
  function chart(host, picture) { state.charts.push({ host, picture }); return host; }
  function paint() {
    hideTip();
    state.charts = state.charts.filter((c) => c.host.isConnected);
    const guard = (c, work) => { try { return work(); } catch (error) { c.host.replaceChildren(failed(error)); return null; } };
    const ready = state.charts.map((c) => { c.host.replaceChildren(); return guard(c, c.picture); });          // without the last picture and with the new legend ...
    const sizes = state.charts.map((c) => [c.host.clientWidth, c.host.clientHeight]);                          // ... this is the room there is
    ready.forEach((drawing, i) => drawing && guard(state.charts[i], () => drawing(...sizes[i])));
  }

  function settings(open) {
    $('settings').hidden = !open;
    $('settings-button').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) return;
    ['owner', 'repo', 'branch', 'path'].forEach((k) => { $(`cfg-${k}`).value = state.config[k]; });
    $('cfg-token').value = '';
    $('cfg-token').placeholder = state.token ? '저장되어 있음 (바꾸려면 새 토큰)' : 'github_pat_…';
    $('cfg-forget').hidden = !state.token;
    $('cfg-result').textContent = '';
  }
  function asked() {
    const value = (k) => $(`cfg-${k}`).value.trim();
    return { owner: value('owner') || DEFAULTS.owner, repo: value('repo') || DEFAULTS.repo, branch: value('branch'), path: value('path').replace(/^\/+|\/+$/g, '') || DEFAULTS.path };
  }

  /* ------------------------------------------------------------------ pieces shared by the blocks */

  const series = (id) => state.board.series[id];
  /** The change since the day before ('d'), a week ago ('w') ...; with a star where the benchmark bond changed in between. */
  const moved = (id, k, unit) => {
    const r = state.readings[id], m = B.signed(r.changes[k], B.moveDecimals(series(id))), star = r.turned[k];
    return el('span', { class: m.tone, title: star ? remark([id], { [k]: '' }).map((r) => r[0]).join(' ') : null, text: m.text + (m.tone === 'none' || !unit ? '' : B.moveUnit(series(id))) }, star && m.tone !== 'none' && el('i', { class: 'star', text: '*' }));
  };
  /** What has to be said below a table about the changes in it: which of them reach across a new bond or a new contract, and, in the first days
      of a year, that a market still in the old one tells of all of it.  `rooms`: the changes shown, each with the room its column needs ('' for
      none).  A line needs as much as the first of its columns: it goes where they go. */
  function remark(ids, rooms) {
    const last = { 지표물: new Set(), 근월물: new Set(), 월물: new Set() }, room = { 지표물: [], 근월물: [], 월물: [] }, mixed = '이 끼어 있어, 시장 움직임이 아닌 몫이 섞여 있습니다.';
    ids.forEach((id) => Object.keys(rooms).forEach((k) => {
      if (!state.readings[id].turned[k]) return;
      const [kind, turns] = series(id).turns;
      last[kind].add(turns[turns.length - 1]); room[kind].push(rooms[k]);
    }));
    const line = (kind, before, after) => last[kind].size && [`${before}(${[...last[kind]].sort().map(B.shortDay).join(', ')})${after}`, room[kind].sort()[0]];
    return [line('지표물', '* 지표물이 새 채권으로 바뀐 날', mixed), line('근월물', '* 원유·금은 월물이 바뀐 날', mixed),
      line('월물', '주가지수·국채선물은 월물이 바뀐 날', '을 건너서는 비교하지 않습니다(–).'),
      has(rooms.ytd) && ids.some((id) => state.readings[id].day && state.readings[id].day.slice(0, 4) < state.board.end.slice(0, 4)) && ['기준일이 지난해인 자료의 연초대비는 지난해 한 해의 변화입니다.', rooms.ytd]].filter(Boolean);
  }
  const remarks = (ids, rooms) => remark(ids, rooms).map(([text, room]) => el('p', { class: `key-line ${room}`.trim(), text }));
  const plain = (id, x) => { const m = B.signed(x, series(id).dec); return el('span', { class: m.tone, text: m.text }); };          // in the unit of the series
  const value = (id) => { const s = series(id), r = state.readings[id]; return B.number(r.value, s.dec); };
  const nameButton = (id, label) => el('button', { type: 'button', class: 'name', title: series(id).name, onclick: () => detail(id), text: label });
  /** Late by its own timetable, or simply more than a long weekend behind the board: old news, which gets no colour and enters no ranking. */
  const old = (id) => !!series(id).late || state.readings[id].day < B.daysBefore(state.board.end, PAST);
  const lateMark = (id) => series(id).late && el('span', { class: 'late', title: series(id).late, text: series(id).late.startsWith('제공이 끝남') ? '종료' : '지연' });
  const dayOf = (day) => (day < B.daysBefore(state.board.end, 180) ? B.longDay(day) : B.shortDay(day));          // the year only where it could be mistaken

  function card(block, measure, ...content) {
    const sub = [block.sub, measure].filter(Boolean).join(' · ');
    return el('section', { class: `card ${block.type}${block.wide ? ' wide' : ''}`, 'aria-label': block.title },
      el('div', { class: 'card-head' }, el('div', null, el('h2', { text: block.title }), sub && el('p', { class: 'sub', text: sub }))), content);
  }
  /** The days on which one of these series began to mean something else, with what changed. */
  const breaks = (ids) => Object.entries(Object.fromEntries(ids.map((id) => series(id).broke).filter(Boolean)));
  /** The unit, if all these series share one. */
  function unitOf(ids) {
    const units = new Set(ids.filter(Boolean).map((id) => series(id).unit || ''));
    return units.size === 1 ? [...units][0] : '';
  }

  /** The place of a block on the board, under which the page remembers what was chosen in it. */
  const keyOf = (block) => `${state.tab}/${state.board.tabs.find((t) => t.id === state.tab).blocks.indexOf(block)}`;

  /** A chart that can also be read as a table. */
  function figure(block, measure, picture, rows) {
    const key = keyOf(block), open = () => state.tables.has(key);
    const legend = el('div', { class: 'legend' }), host = el('div', { class: 'plot' }), table = el('div', { class: 'scroll as-table', tabindex: '0' });
    const button = el('button', { type: 'button', class: 'quiet', text: '표', 'aria-label': `${block.title}: 표로 보기`, onclick: () => { if (!state.tables.delete(key)) state.tables.add(key); arrange(); paint(); } });
    function arrange() {
      button.setAttribute('aria-pressed', open() ? 'true' : 'false');
      host.hidden = legend.hidden = open();
      table.hidden = !open();
    }
    arrange();
    const box = card(block, measure, legend, chart(host, () => (open() ? table.replaceChildren(rows()) : picture(host, legend))), table);
    box.firstChild.append(button);
    return box;
  }

  function grid(head, body, cls) {
    return el('table', { class: cls }, el('thead', null, el('tr', null, head.map((h, i) => el('th', { scope: 'col', class: i ? 'num' : null, text: h })))),
      el('tbody', null, body.map((cells) => el('tr', null, cells.map((c, i) => (i ? el('td', { class: 'num' }, c) : el('th', { scope: 'row' }, c)))))));
  }

  /* ------------------------------------------------------------------ the read-out under the pointer */

  const tip = $('tip');
  function hideTip() { tip.hidden = true; document.querySelectorAll('.cross').forEach((c) => c.setAttribute('visibility', 'hidden')); }
  function showTip(title, rows, x, y) {
    tip.replaceChildren(el('p', { text: title }), ...rows.map((r) => el('div', null, el('i', { class: `key ${r.cls}` }), el('b', { text: r.value }), el('span', { text: r.name }), r.extra && el('small', { text: r.extra }))));
    const home = $('detail').open ? $('detail') : document.body;          // nothing outside an open dialog can lie above it
    if (tip.parentNode !== home) home.append(tip);
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight, room = document.documentElement.clientWidth;
    tip.style.left = `${Math.max(8, x + 16 + w > room - 8 ? x - w - 16 : x + 16)}px`;
    tip.style.top = `${Math.max(8, Math.min(y - h / 2, window.innerHeight - h - 8))}px`;
  }

  /* ------------------------------------------------------------------ the one drawing: lines over equal steps, for days, weeks and tenors */

  /** Draws into `host`.  Pictures are made in two steps (see paint): legend first, then a function that draws at the size left.  Returns the
      sheet and its two scales, for whoever draws more on it, and `again`, to be called when a line has moved under a read-out that stands.
      `reach`: two values that shall be on it as well; `band`: [lowest, highest] of each place, as an area behind the lines; a `quiet` line is
      only read out, not drawn. */
  function plot(host, o) {
    const width = Math.max(o.narrow || 240, Math.floor(o.width)), height = Math.max(o.least || LEAST, Math.floor(o.height || 0));
    const all = o.lines.flatMap((l) => l.v.filter(has)).concat(o.reach || []);
    if (!all.length) { host.replaceChildren(el('p', { class: 'empty', text: '이 기간에는 값이 없습니다.' })); return; }
    let low = Math.min(...all), high = Math.max(...all);
    if (o.zero) { low = Math.min(low, 0); high = Math.max(high, 0); }
    const air = (high - low > Math.abs(high) * 1e-9 && (high - low) * 0.06) || Math.abs(high) * 0.02 || 1;          // a flat line gets room too
    if (!(o.zero && low === 0)) low -= air;
    if (!(o.zero && high === 0)) high += air;
    if (high === low) high = low + 1;                  // nothing but zeros

    const scale = B.ticks(low, high, o.parts || 5), texts = scale.values.map((k) => B.number(k, scale.dec));
    const left = Math.ceil(Math.max(...texts.map((t) => textWidth(t, 11)))) + 8;
    const longest = Math.ceil(Math.max(...o.lines.map((l) => textWidth(l.name, 12))));
    const named = !o.unnamed && o.lines.length > 1 && o.lines.length <= 4 && width >= 440 && longest <= 116;
    const right = named ? longest + 18 : 10;
    const top = 8, floor = height - 22, inner = width - left - right;
    const step = o.bars ? inner / o.count : inner / Math.max(1, o.count - 1), x = (i) => left + (o.bars ? (i + 0.5) * step : o.count > 1 ? i * step : inner / 2);
    const y = (k) => top + ((high - k) * (floor - top)) / (high - low);

    const svg = draw('svg', { class: 'chart', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', tabindex: '0', 'aria-label': o.label });
    scale.values.forEach((k, i) => svg.append(
      draw('line', { class: o.zero && k === 0 ? 'axis' : 'grid', x1: left, x2: width - right, y1: Math.round(y(k)) + 0.5, y2: Math.round(y(k)) + 0.5 }),
      draw('text', { class: 'tick', x: left - 6, y: y(k) + 4, 'text-anchor': 'end', text: texts[i] })));
    o.ticks(inner).forEach((t) => {
      const half = textWidth(t.text, 11) / 2;
      svg.append(draw('text', { class: 'tick', x: Math.min(Math.max(x(t.i), half), width - half), y: height - 5, 'text-anchor': 'middle', text: t.text }));
    });
    const words = (o.marks || []).map(([day, name]) => {
      const i = B.indexAt(o.days, day);
      if (i < 1) return null;
      const end = x(i) + 6 + textWidth(name, 11) > width - right;
      svg.append(draw('line', { class: 'axis', x1: Math.round(x(i)) + 0.5, x2: Math.round(x(i)) + 0.5, y1: top, y2: floor }));
      return draw('text', { class: 'tick over', x: x(i) + (end ? -6 : 6), y: top + 9, 'text-anchor': end ? 'end' : 'start', text: name });
    });
    if (o.band) {
      const at = o.band[0].map((k, i) => (has(k) ? i : -1)).filter((i) => i >= 0), side = (v, list) => list.map((i) => `${x(i).toFixed(1)} ${y(v[i]).toFixed(1)}`).join('L');
      svg.append(draw('path', { class: 'area', d: `M${side(o.band[1], at)}L${side(o.band[0], at.slice().reverse())}Z` }));
    }
    if (o.bars) ['up', 'down'].forEach((way) => svg.append(draw('path', { class: `column ${way}`, d: bars(o.lines[0].v, way === 'up' ? 1 : -1, x, y, step) })));
    else o.lines.filter((l) => !l.quiet).forEach((l) => svg.append(draw('path', { class: `line ${l.cls}`, 'data-line': l.name, d: B.path(l.v, o.days, x, y, l.steps, (o.marks || []).map((m) => m[0])) })));
    svg.append(...words.filter(Boolean));          // legible where a line runs through them

    if (o.dotted) o.lines.filter((l) => !l.quiet && (!o.light || l.cls === 'k0')).forEach((l) => l.v.forEach((k, i) => { if (has(k)) svg.append(draw('circle', { class: `dot small ${l.cls}`, 'data-line': l.name, cx: x(i), cy: y(k), r: 3 })); }));          // each tenor is a price of its own

    const ends = o.lines.map((l) => { let i = l.v.length - 1; while (i >= 0 && !has(l.v[i])) i--; return i; });
    const places = B.spread(o.lines.map((l, k) => (ends[k] < 0 ? -99 : y(l.v[ends[k]]))), 15, top + 4, floor);
    o.lines.forEach((l, k) => {
      if (ends[k] < 0 || o.bars) return;
      const ex = x(ends[k]), ey = y(l.v[ends[k]]);
      if (named) {
        if (Math.abs(places[k] - ey) > 4 || width - right - ex > 6) svg.append(draw('path', { class: 'leader', d: `M${ex + 5} ${ey}L${width - right + 10} ${places[k]}` }));
        svg.append(draw('text', { class: 'end', x: width - right + 13, y: places[k] + 4, text: l.name }));
      }
      if (!o.dotted) svg.append(draw('circle', { class: `dot ${l.cls}`, 'data-line': l.name, cx: ex, cy: ey, r: 4 }));
    });

    const rule = draw('line', { y1: top, y2: floor }), dots = o.lines.map((l) => draw('circle', { class: `dot ${l.cls}`, r: 4 }));
    const cross = draw('g', { class: 'cross', visibility: 'hidden' }, rule, dots);
    svg.append(cross, draw('rect', { class: 'hit', x: left, y: 0, width: inner, height }));
    let at = o.count - 1, held = [];
    function point(i, px, py, moving) {
      at = Math.max(0, Math.min(o.count - 1, i)); held = [px, py];
      hideTip();
      rule.setAttribute('x1', x(at)); rule.setAttribute('x2', x(at));
      const rows = o.lines.map((l, k) => {
        const j = o.days ? B.valueAt(l.v, o.days, at, 8) : has(l.v[at]) ? at : -1;           // on a holiday: the value of the day before, with its day
        dots[k].setAttribute('visibility', j < 0 || o.bars ? 'hidden' : 'inherit');
        if (j >= 0) { dots[k].setAttribute('cx', x(j)); dots[k].setAttribute('cy', y(l.v[j])); }
        return { cls: l.cls, name: l.name, order: j < 0 ? -Infinity : l.v[j], value: j < 0 ? '–' : o.show(l.v[j], l, j), extra: j >= 0 && j !== at ? B.shortDay(o.days[j]) : j >= 0 && o.extra ? o.extra(l.v[j], l, j) : '' };
      }).sort((a, b) => b.order - a.order);
      cross.setAttribute('visibility', 'visible');
      const box = svg.getBoundingClientRect();
      tip.setAttribute('aria-live', has(px) || moving ? 'off' : 'polite');          // read out for the keys, not for every movement of a mouse or of a line
      showTip(o.title(at), rows, has(px) ? px : box.left + x(at), has(py) ? py : box.top + height / 2);
    }
    const nearest = (e) => Math.round((e.clientX - svg.getBoundingClientRect().left - left) / step - (o.bars ? 0.5 : 0));
    svg.addEventListener('pointermove', (e) => point(nearest(e), e.clientX, e.clientY));
    svg.addEventListener('pointerdown', (e) => point(nearest(e), e.clientX, e.clientY));
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hideTip(); });          // a tap leaves the numbers standing
    svg.addEventListener('blur', hideTip);
    svg.addEventListener('focus', () => requestAnimationFrame(() => { if (svg.matches(':focus-visible')) point(at); }));          // after the page has scrolled to it, which takes the read-out away
    svg.addEventListener('keydown', (e) => {
      const to = { ArrowLeft: at - 1, ArrowRight: at + 1, PageUp: at - 20, PageDown: at + 20, Home: 0, End: o.count - 1 }[e.key];
      if (e.key === 'Escape') hideTip();
      if (to === undefined) return;
      e.preventDefault();
      point(to);
    });
    host.replaceChildren(svg);
    return { svg, x, y, again: () => { if (cross.getAttribute('visibility') === 'visible') point(at, ...held, true); } };
  }

  /** The columns that point one way, as one shape: each from the zero line to its value, a little air between them where there is room. */
  function bars(v, way, x, y, step) {
    const wide = Math.max(1, step > 4 ? step - 2 : step * 0.8), zero = y(0).toFixed(1);
    return v.map((k, i) => (has(k) && k * way > 0 ? `M${(x(i) - wide / 2).toFixed(1)} ${zero}V${y(k).toFixed(1)}h${wide.toFixed(1)}V${zero}Z` : '')).join('');
  }

  /** Names of the lines with their last value.  Pointing at a name brings its line forward. */
  function legendOf(box, lines, host) {
    box.replaceChildren(...(lines.length < 2 ? [] : lines.map((l) => {
      const bring = (on) => host.querySelectorAll('[data-line]').forEach((p) => p.classList.toggle('faint', on && !p.classList.contains(l.cls)));          // by its colour, which no other line of a chart has
      return el(l.open ? 'button' : 'span', { type: l.open && 'button', class: 'entry', onpointerenter: () => bring(true), onpointerleave: () => bring(false), onfocus: (e) => bring(e.target.matches(':focus-visible')), onblur: () => bring(false), onclick: l.open },
        el('i', { class: `key ${l.cls}` }), el('span', { text: l.name }), l.last && el('b', { text: l.last }));
    })));
  }

  /* ------------------------------------------------------------------ blocks */

  /** The part of the store that the chosen range covers, cut where none of the series has begun yet. */
  function windowOf(ids) {
    const from = range().long && state.weekly ? state.weekly : state.daily, days = from.days, all = ids.map((id) => from.series[id] || []);
    const own = Math.max(...all.map((v) => B.valueAt(v, days, days.length - 1, 15))), end = days[own < 0 ? days.length - 1 : own];          // counted back from the last value, as in the tables
    let first = Math.max(0, range().months ? B.indexAt(days, B.monthsBefore(end, range().months)) : 0);
    while (first < days.length - 1 && all.every((v) => !has(v[first]))) first++;
    return { days: days.slice(first), values: all.map((v) => v.slice(first)), before: all.map((v) => { const k = B.valueAt(v, days, first, 15); return k < 0 ? null : v[k]; }), weekly: from === state.weekly };
  }

  function lines(block) {
    const ids = block.lines.map((l) => l[0]), [unit, per, places] = block.unit || [unitOf(ids), 1];          // e.g. sums of 억원 in 조원
    const dec = (id) => (has(places) ? places : block.rebase ? 1 : series(id).dec);
    const content = () => {
      const part = windowOf(ids);
      if (block.rebase) B.rebase(part);
      if (per > 1) part.values = part.values.map((v) => v.map((k) => (has(k) ? k / per : null)));
      return part;
    };
    const picture = (host, legend) => {
      const { days, values, weekly } = content();
      const drawn = block.lines.map(([id, name, slot], k) => {
        const got = values[k].filter(has);
        return { name, cls: `c${slot}`, v: values[k], steps: !!series(id).moved, dec: dec(id), open: () => detail(id), last: got.length ? B.number(got[got.length - 1], dec(id)) : '–' };
      });
      legendOf(legend, drawn, host);
      if (block.bars) legend.append(el('span', { text: weekly ? '막대 하나는 한 주의 합' : '막대 하나는 하루' }));
      if (block.rebase && days.length) legend.append(el('span', { text: `${B.longDay(days[0])} = 100` }));
      const under = drawn.slice().sort((a, b) => (b.cls === 'c0') - (a.cls === 'c0'));          // what the others are held against lies below them
      return (width, height) => plot(host, { width, height, lines: under, days, count: days.length, zero: block.zero || block.bars, bars: block.bars, marks: breaks(ids),
        ticks: (room) => B.dayTicks(days, room, 48), title: (i) => (weekly ? `${B.longDay(days[i])}로 끝난 주` : B.fullDay(days[i])),
        show: (k, l) => B.number(k, l.dec), label: `${block.title}. 마지막 값: ${drawn.map((l) => `${l.name} ${l.last}`).join(', ')}` });
    };
    const rows = () => {                               // here too it must be said what the numbers are: the legend is hidden with the chart
      const { days, values, weekly } = content(), out = [], first = weekly ? '한 주의 끝날' : '날짜', what = block.bars && weekly ? ' (한 주의 합)' : '';
      for (let i = days.length - 1; i >= 0; i--) if (values.some((v) => has(v[i]))) out.push([B.longDay(days[i]), ...values.map((v, k) => B.number(v[i], dec(ids[k])))]);
      return grid([block.rebase && days.length ? `${first} (${B.longDay(days[0])} = 100)` : first, ...block.lines.map((l) => l[1] + what)], out);
    };
    return figure(block, block.rebase ? '' : unit, picture, rows);
  }

  /** The curve of one market: its last day, a month and a year before. */
  function curve(block) {
    const key = keyOf(block);
    const chosen = () => block.choices[state.picked[key] || 0];
    const at = (id, day) => { const k = B.valueAt(state.daily.series[id], state.daily.days, B.indexAt(state.daily.days, day), 15); return k < 0 ? null : state.daily.series[id][k]; };
    const content = () => {
      const points = chosen()[1], day = points.map((p) => state.readings[p[1]].day).sort().pop() || state.board.end;
      const month = B.monthsBefore(day, 1), year = B.monthsBefore(day, 12);
      return { names: points.map((p) => p[0]), sets: [
        { name: `1년 전(${B.longDay(year)})`, since: 'y', cls: 'past-2', v: points.map((p) => at(p[1], year)) },
        { name: `1개월 전(${B.shortDay(month)})`, since: 'm', cls: 'past-1', v: points.map((p) => at(p[1], month)) },
        { name: B.fullDay(day), cls: 'now', v: points.map((p) => at(p[1], day)) }] };
    };
    const dec = () => Math.max(...chosen()[1].map((p) => series(p[1]).dec));
    const ranked = (sets) => sets.slice().reverse();          // the lines of the past are drawn first, but named last
    const since = (l, i, to) => { const id = chosen()[1][i][1], s = series(id); return `이후 ${B.signed(B.change(s, l.v[i], to), B.moveDecimals(s)).text}${B.moveUnit(s)}${state.readings[id].turned[l.since] ? ' (새 지표물)' : ''}`; };
    const picture = (host, legend) => {
      const { names, sets } = content(), now = sets[sets.length - 1];
      legendOf(legend, ranked(sets), host);
      return (width, height) => plot(host, { width, height, lines: sets, count: names.length, unnamed: true, dotted: true,
        ticks: (room) => { const step = Math.ceil((names.length * 34) / room); return names.map((text, i) => ({ i, text })).filter((t) => (names.length - 1 - t.i) % step === 0); },
        title: (i) => names[i], show: (k) => B.number(k, dec()),
        extra: (k, l, i) => (l === now || !has(now.v[i]) ? '' : since(l, i, now.v[i])),
        label: `${block.title}. ${names.map((n, i) => `${n} ${B.number(now.v[i], dec())}`).join(', ')}` });
    };
    const rows = () => { const { names, sets } = content(), order = ranked(sets); return grid(['만기', ...order.map((c) => c.name)], names.map((n, i) => [n, ...order.map((c) => B.number(c.v[i], dec()))])); };
    const box = figure(block, unitOf(block.choices.flatMap((c) => c[1].map((p) => p[1]))), picture, rows);
    if (block.choices.length > 1) {
      box.firstChild.after(el('fieldset', { class: 'choice small' }, el('legend', { class: 'sr-only', text: '시장' }), block.choices.map((c, i) => el('label', null,
        el('input', { type: 'radio', name: key, checked: i === (state.picked[key] || 0), onchange: () => { state.picked[key] = i; paint(); } }), el('span', { text: c[0] })))));
    }
    return box;
  }

  /** The numbers the day is judged by, in rows of one closing time each.  A tile names its day only where it is not that of its row. */
  function tiles(block) {
    return el('section', { class: 'tiles wide', 'aria-label': block.title }, block.groups.map(([name, items]) => {
      const days = items.map(([id]) => state.readings[id].day).sort(), often = (d) => days.filter((x) => x === d).length, day = days.reduce((a, b) => (often(b) >= often(a) ? b : a));
      const n = items.length, row = el('div', { class: 'row' }, items.map((item) => tile(item, day)));
      row.style.setProperty('--across', n <= 7 ? n : [6, 5, 7, 4].find((k) => n % k === 0) || 6);         // full rows
      return [el('h2', null, name, el('small', { text: day ? B.fullDay(day).slice(5) : '' })), row];
    }), remarks(block.groups.flatMap((g) => g[1].map((i) => i[0])), { d: '' }));
  }
  function tile([id, label], usual) {
    const s = series(id), r = state.readings[id];
    return el('button', { type: 'button', class: old(id) ? 'tile old' : 'tile', title: s.name, onclick: () => detail(id) },
      el('span', { class: 'tile-name', text: label }),
      el('span', { class: 'tile-value', text: value(id) }, s.unit && el('small', { text: s.unit })),
      el('span', { class: 'tile-move' }, s.flow ? plain(id, r.sums.w) : moved(id, 'd', true), s.flow ? el('small', { text: '1주 합' }) : s.move === 'pct' && has(r.step) && el('small', { text: B.signed(r.step, s.dec).text })),
      spark(id), el('span', { class: 'tile-day' }, r.day === usual ? '' : r.day ? B.fullDay(r.day).slice(5) : '–', lateMark(id)));
  }
  function spark(id) {
    const v = state.daily.series[id].slice(-66), got = v.filter(has), w = 92, h = 28;
    if (got.length < 2) return null;
    const low = Math.min(...got), high = Math.max(...got), x = (i) => 3 + (i * (w - 8)) / (v.length - 1), y = (k) => (high > low ? 4 + ((high - k) * (h - 8)) / (high - low) : h / 2);
    let last = v.length - 1; while (!has(v[last])) last--;
    return draw('svg', { class: 'spark', width: w, height: h, 'aria-hidden': 'true' }, draw('path', { d: B.path(v, null, x, y) }), draw('circle', { cx: x(last), cy: y(v[last]), r: 3 }));
  }

  /** The quote table; for policy rates with their last move, for flows (net purchases) with sums instead of changes, as `rank` with the place
      in the last ten years.  A column is [head, room, cell]: one that needs `room` (a class in style.css) is left out of a narrower card, and
      its numbers are read in the window that a click on the name opens. */
  function sheet(block) {
    const ids = block.groups.flatMap((g) => g[1].map((i) => i[0])), price = block.wide && ids.some((id) => series(id).move === 'pct');
    const far = (k) => (id) => moved(id, k, series(id).move === 'pct'), ten = (k) => (id) => B.number((series(id).ten || [])[k], series(id).dec), sum = (k) => (id) => plain(id, state.readings[id].sums[k]);
    const size = (id) => { const x = B.signed(series(id).moved ? series(id).moved[1] : null, 0); return el('span', { class: x.tone, text: x.text }); };
    const place = (id) => { const s = series(id), dot = el('i'); dot.style.left = `${s.rank}%`; return el('span', { class: 'times', title: `최근 10년 가운데 아래에서 ${s.rank}%입니다.` }, el('span', { class: 'band', 'aria-hidden': 'true' }, dot), `${s.rank}%`); };
    const day = (id) => (price && series(id).move === 'pct' ? [el('span', { class: 'room-5' }, plain(id, state.readings[id].step)), el('span', { class: 'no-room-5' }, far('d')(id))] : far('d')(id));          // of a price, or in per cent
    const columns = {
      policy: [['현재', '', value], ['마지막 변경', '', (id) => (series(id).moved ? B.longDay(series(id).moved[0]) : '–')], ['폭(bp)', '', size], ['연초대비', 'room-1', far('ytd')], ['1년', 'room-2', far('y')]],
      rank: [['현재', '', value], ['10년 최저', 'room-3', ten(0)], ['중앙값', 'room-4', ten(1)], ['최고', 'room-3', ten(2)], ['10년 중 위치', '', place]],
      flow: [['당일', '', (id) => plain(id, state.readings[id].value)], ['1주 합', '', sum('w')], ['1개월 합', 'room-1', sum('m')], ['연초부터', '', sum('ytd')], ['1년 합', 'room-2', sum('y')]],
      quote: [['현재', '', value], ['전일대비', '', day], ...(price ? [['등락률', 'room-5', (id) => (series(id).move === 'pct' ? far('d')(id) : '')]] : []), ['1주', 'room-3', far('w')], ['1개월', 'room-2', far('m')], ['연초대비', '', far('ytd')],
        ...(block.wide ? [['1년', 'room-5', far('y')]] : []), ['52주 범위', 'room-4', band]],
    }[block.kind || 'quote'].concat([['기준일', 'day', (id) => [lateMark(id), dayOf(state.readings[id].day || series(id).last)]]]);
    const row = ([id, label]) => el('tr', { class: old(id) ? 'old' : null }, el('th', { scope: 'row' }, nameButton(id, label)), columns.map(([, room, cell], i) => el('td', { class: `num ${i ? '' : 'strong '}${room}` }, cell(id))));
    const all = unitOf(ids);
    return card(block, all, el('div', { class: 'scroll', tabindex: '0' }, el('table', { class: 'sheet' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }), columns.map(([head, room]) => el('th', { scope: 'col', class: `num ${room === 'day' ? '' : room}`, text: head })))),
      block.groups.map(([name, items]) => { const unit = all ? '' : unitOf(items.map((i) => i[0])); return el('tbody', null, name && el('tr', { class: 'group' }, el('th', { colspan: columns.length + 1, scope: 'colgroup' }, name, unit && el('small', { text: unit }))), items.map(row)); }))),
      remarks(ids, { policy: { ytd: 'room-1' }, rank: {}, flow: { ytd: '' } }[block.kind] || Object.assign({ d: '', w: 'room-3', m: 'room-2', ytd: '' }, block.wide && { y: 'room-5' })));
  }
  function band(id) {
    const s = series(id), r = state.readings[id];
    if (!has(r.low) || r.high === r.low) return '–';
    const share = B.number((100 * (r.value - r.low)) / (r.high - r.low), 0), words = `52주 최저 ${B.number(r.low, s.dec)}, 최고 ${B.number(r.high, s.dec)}: 아래에서 ${share}%`;
    const dot = el('i');
    dot.style.left = `${share}%`;
    return el('span', { class: 'band', role: 'img', 'aria-label': words, title: words }, dot);
  }

  /** Levels in a grid with the change since the chosen day, tinted where it is more than usual over so many days: once, twice, three times. */
  function matrix(block) {
    const ids = block.rows.flatMap((r) => r[1]).filter(Boolean), unit = unitOf(ids), since = { d: '전일', w: '1주 전', m: '1개월 전', ytd: '연초', y: '1년 전' }[base().id];
    const cell = (id) => {
      if (!id) return el('td', { class: 'num none', text: '' });
      const r = state.readings[id], x = r.changes[base().id], much = old(id) ? 0 : Math.min(3, Math.floor(Math.abs(r.times[base().id] || 0)));
      return el('td', { class: `num cell${old(id) ? ' old' : ''}${much ? ` tint-${x > 0 ? 'up' : 'down'}-${much}` : ''}` }, el('button', { type: 'button', title: `${series(id).name}, ${B.fullDay(r.day || series(id).last)}`, onclick: () => detail(id) },
        el('b', { text: value(id) }), moved(id, base().id, !unit)));
    };
    const row = ([name, list]) => {
      const mine = list.filter(Boolean), late = mine.find((id) => series(id).late), days = mine.map((id) => state.readings[id].day).filter(Boolean).sort();
      const day = () => [late && lateMark(late), days.length ? dayOf(days[days.length - 1]) : '–'];
      return el('tr', null, el('th', { scope: 'row' }, name, !unit && el('small', { text: unitOf(mine) }), el('small', { class: 'no-room-3' }, day())), list.map(cell), el('td', { class: 'num day room-3' }, day()));
    };
    return card(block, `${unit ? `${unit}, ` : ''}아래는 ${since} 대비 변화${unit ? `(${B.moveUnit(series(ids[0]))})` : ''}`, el('div', { class: 'scroll', tabindex: '0' }, el('table', { class: 'matrix' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }), block.cols.map((c) => el('th', { scope: 'col', class: 'num', text: c })), el('th', { scope: 'col', class: 'num room-3', text: '기준일' }))),
      el('tbody', null, block.rows.map(row)))),
      el('p', { class: 'key-line' }, '바탕색: 그 기간의 평소 변동보다', [1, 2, 3].map((k) => el('span', null, el('i', { class: `tint-up-${k}` }), el('i', { class: `tint-down-${k}` }), `${k}배 이상`))), remarks(ids, { [base().id]: '' }));
  }

  /** What moved most on its last day, measured in its own usual daily move: at most `each` of a group, so that one market does not fill the
      list, and `most` in all.  Below it the new highs and lows of the year, which no single day need show. */
  function moves(block) {
    const far = (f) => Math.abs(f.times), fresh = (id) => !old(id);
    const found = block.groups.flatMap(([, items]) => items.filter(([id]) => fresh(id)).map(([id, label]) => ({ id, label, times: state.readings[id].times.d })).filter((f) => f.times)
      .sort((a, b) => far(b) - far(a)).slice(0, block.each)).sort((a, b) => far(b) - far(a)).slice(0, block.most);
    const most = Math.max(2, ...found.map(far)), all = block.groups.flatMap((g) => g[1]);
    const peaks = (end, way) => all.filter(([id]) => { const r = state.readings[id]; return fresh(id) && !r.turned.d && has(r.low) && r.value === r[end] && r.changes.d * way > 0; }).map(([id, label]) => el('span', null, nameButton(id, label)));
    const line = (name, list) => list.length > 0 && el('p', { class: 'key-line' }, el('b', { text: name }), list);
    const extra = [found.length && far(found[0]) < 2 ? el('p', { class: 'key-line', text: '평소의 2배를 넘은 움직임은 없습니다.' }) : null, line('52주 최고', peaks('high', 1)), line('52주 최저', peaks('low', -1))];
    return card(block, '', el('div', { class: 'scroll', tabindex: '0' }, grid(['', '현재', '전일대비', '평소의 몇 배', '기준일'], found.map((f) => {
      const bar = el('i', { class: f.times > 0 ? 'up' : 'down' }), r = state.readings[f.id];
      bar.style.width = `${(50 * Math.abs(f.times)) / most}%`;
      return [nameButton(f.id, f.label), el('b', { text: value(f.id) }), moved(f.id, 'd', true), el('span', { class: 'times' }, el('span', { class: 'track', 'aria-hidden': 'true' }, bar), `${B.number(Math.abs(f.times), 1)}배`), B.shortDay(r.day)];
    }), 'sheet')), extra);
  }

  /** What the last check of the database found, and where the numbers come from. */
  function status(block) {
    const s = state.board.status, names = { 도착: '자료 도착', 링크: '출처 링크', 대조: '두 출처 대조' };
    const count = ([kind, [good, all, unknown]]) => `${names[kind] || kind} ${all}건 ${good === all ? '모두' : `중 ${good}건`} 정상${unknown ? `(${unknown}건은 자동으로 확인할 수 없음)` : ''}`;
    const behind = Object.keys(state.board.series).filter(old), together = {};          // of one publisher, up to one day: named once
    behind.forEach((id) => { const { source, last, late } = series(id), key = [source, last, late].join(); (together[key] = together[key] || []).push(id); });
    return card(block, '',
      el('p', { class: 'facts' }, `마지막 점검 ${s.checked ? B.fullDay(s.checked) : '없음'}: `, Object.entries(s.counts).map(count).join(' · ')),
      behind.length ? el('p', { class: 'key-line names' }, el('b', { text: `늦은 자료 ${behind.length}개` }), Object.values(together).map((ids) => el('span', null, nameButton(ids[0], series(ids[0]).name), el('span', { text: `${ids.length > 1 ? `외 ${ids.length - 1}개, ` : ''}${dayOf(series(ids[0]).last)}까지` }), lateMark(ids[0]))),
        el('span', { text: "표시가 없는 것은 공표 일정이나 휴일 때문이거나, 읽지 못한 지 며칠 안 된 것입니다." })) : '',
      s.odd.length ? el('div', { class: 'scroll', tabindex: '0' }, el('table', { class: 'sheet words' }, el('thead', null, el('tr', null, ['항목', '상태', '내용'].map((h) => el('th', { scope: 'col', text: h })))),
        el('tbody', null, s.odd.map(([, item, what, words]) => el('tr', null, el('th', { scope: 'row', text: item }), el('td', { class: 'state', text: what }), el('td', { text: words })))))) : el('p', { class: 'facts', text: '살펴볼 것이 없습니다.' }),
      el('div', { class: 'scroll', tabindex: '0' }, el('table', { class: 'sheet words' }, el('thead', null, el('tr', null, ['출처', '자료', '이 화면의 계열', '마지막 자료'].map((h, i) => el('th', { scope: 'col', class: ['', 'room-4', 'num room-4', 'num'][i], text: h })))),
        el('tbody', null, s.sources.map((o) => el('tr', null, el('th', { scope: 'row' }, link(o.home, o.org)), el('td', { class: 'room-4', text: o.db }), el('td', { class: 'num room-4', text: o.series }), el('td', { class: 'num' }, dayOf(o.last), o.until && el('small', { text: `${B.longDay(o.until)}까지 제공` }))))))),
      el('p', { class: 'key-line', text: "지금 값을 받아 오는 곳입니다. 과거 구간에만 쓴 곳까지는 Drive에 있는 엑셀의 '출처일람표' 시트에 있습니다." }));
  }

  const curves = window.MarketCurves({ B, state, el, draw, series, paint, chart, plot, card, grid, legendOf, nameButton, keyOf, old, lateMark, dayOf, showTip, hideTip, loadCurves, explain, say, remind,
    keep: () => remember(KEYS.view, state.view) });
  const BLOCKS = { tiles, lines, bars: (block) => lines(Object.assign({ bars: true }, block)), curve, curves: curves.block, sheet, matrix, moves, status };

  /* ------------------------------------------------------------------ one series: a click on any name */

  function detail(id) {
    const s = series(id), r = state.readings[id], box = $('detail'), host = el('div', { class: 'plot' });
    const fact = (name, words) => words && el('div', null, el('dt', { text: name }), el('dd', null, words));
    const spans = B.BASES.map((b) => el('span', null, s.flow && b.id === 'd' ? '당일' : b.name + (s.flow ? ' 합' : ''), s.flow ? plain(id, b.id === 'd' ? r.value : r.sums[b.id]) : moved(id, b.id, true),
      b.id === 'd' && s.move === 'pct' && has(r.step) && el('small', { text: B.signed(r.step, s.dec).text })));          // of a price both, as in the wide table
    const extreme = ([day, x]) => `${B.number(x, s.dec)} (${B.longDay(day)})`, since = s.broke ? s.broke[0] : s.first, ten = since <= B.monthsBefore(s.last, 120), whole = s.broke ? `${B.longDay(since)} 이후` : '전체 기간';
    const picture = () => {
      const { days, values, weekly } = windowOf([id]), got = values[0].filter(has);
      return (width) => plot(host, { width, height: 280, lines: [{ name: s.flow && weekly ? '주간 합계' : '', cls: 'c1', v: values[0], steps: !!s.moved }], days, count: days.length, zero: s.flow, bars: s.flow, marks: breaks([id]), ticks: (room) => B.dayTicks(days, room, 48),
        title: (i) => (weekly ? `${B.longDay(days[i])}로 끝난 주` : B.fullDay(days[i])), show: (k) => B.number(k, s.dec) + (s.unit ? ` ${s.unit}` : ''),
        label: `${s.name}. ${got.length ? `${weekly && !s.flow ? '주간 종가 기준 ' : ''}기간 최저 ${B.number(Math.min(...got), s.dec)}, 최고 ${B.number(Math.max(...got), s.dec)}` : ''}` });
    };
    box.replaceChildren(
      el('div', { class: 'card-head' }, el('div', null, el('h2', { id: 'detail-title', text: s.name }), el('p', { class: 'sub', text: s.source })), el('button', { type: 'button', class: 'quiet', onclick: () => box.close(), text: '닫기' })),
      el('p', { class: 'headline' }, el('b', { text: value(id) }), s.unit && el('small', { text: s.unit }), el('span', { class: 'tile-day' }, r.day ? B.fullDay(r.day) : B.longDay(s.last), lateMark(id))),
      r.day ? el('p', { class: 'spans' }, spans) : '', ...(s.flow ? [] : remarks([id], Object.fromEntries(B.BASES.map((b) => [b.id, ''])))),
      el('fieldset', { class: 'choice small' }, el('legend', { class: 'sr-only', text: '그래프 기간' }), B.RANGES.map((o) => el('label', null,
        el('input', { type: 'radio', name: 'detail-range', value: o.id, checked: o.id === range().id, onchange: () => chooseRange(o.id) }), el('span', { text: o.name })))),
      host,
      el('dl', null, fact('52주 최저 ~ 최고', has(r.low) && `${B.number(r.low, s.dec)} ~ ${B.number(r.high, s.dec)}`), fact(`${ten ? '최근 10년' : `${B.longDay(since)} 이후`} 중 위치`, has(s.rank) && !s.flow && `아래에서 ${s.rank}%`),
        fact('최근 10년 최저 · 중앙값 · 최고', s.ten && !s.flow && s.ten.map((x) => B.number(x, s.dec)).join(' · ')), fact('마지막 변경', s.moved && `${B.longDay(s.moved[0])} ${B.signed(s.moved[1], 0).text}bp`),
        fact(`${whole} 최고`, extreme(s.high)), fact(`${whole} 최저`, extreme(s.low)), fact('자료 시작', B.longDay(s.first)), fact('늦어진 이유', s.late), fact('참고', s.note), fact('출처 화면', s.page && link(s.page, '열어 보기'))));
    const opener = document.activeElement, names = opener.closest('.legend'), place = names ? [...names.children].indexOf(opener) : -1;
    box.onclose = () => { if (!opener.isConnected) ((names && names.isConnected && names.children[place]) || $('blocks')).focus({ preventScroll: true }); };          // the names above a chart are made anew with it
    box.showModal();
    chart(host, picture);
    picture()(host.clientWidth);
  }

  /* ------------------------------------------------------------------ start */

  function theme() {
    const root = document.documentElement, dark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
    const button = $('theme'), label = () => { button.textContent = dark() ? '☀ 밝게' : '☾ 어둡게'; };
    const turn = () => { label(); if (document.querySelector('#blocks canvas')) paint(); };          // what is painted, not drawn, does not follow by itself
    button.addEventListener('click', () => { root.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem(KEYS.theme, root.dataset.theme); } catch (e) { /* no storage */ } turn(); });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', turn);
    label();
    let kept;                                          // paper is white
    window.addEventListener('beforeprint', () => { kept = root.dataset.theme; root.dataset.theme = 'light'; turn(); });
    window.addEventListener('afterprint', () => { if (kept) root.dataset.theme = kept; else delete root.dataset.theme; turn(); });
  }

  const typed = () => visible($('cfg-token').value);
  $('reload').addEventListener('click', load);
  $('settings-button').addEventListener('click', () => settings($('settings').hidden));
  $('settings').addEventListener('submit', (e) => {
    e.preventDefault();
    state.token = typed() || state.token;
    state.config = asked();
    remember(KEYS.token, state.token);
    remember(KEYS.config, state.config);
    settings(false);
    load();
  });
  $('cfg-forget').addEventListener('click', () => { state.token = ''; remember(KEYS.token, ''); location.reload(); });
  $('cfg-check').addEventListener('click', async () => {
    const token = typed() || state.token, config = asked(), out = $('cfg-result');
    if (!token) { out.textContent = '토큰을 먼저 넣으세요.'; return; }
    out.textContent = '확인 중…';
    try { const board = B.verify(await fetchFile('board.json', token, config), 'days'); out.textContent = `읽을 수 있습니다. 자료는 ${B.fullDay(board.end)}까지, 계열 ${Object.keys(board.series).length}개.`; }
    catch (error) { out.textContent = explain(error, config); }
  });
  window.addEventListener('hashchange', () => { if ($('detail').open) $('detail').close(); route(); });
  document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); $('blocks').focus(); });          // its address is none of the tabs
  window.addEventListener('scroll', () => { if (!tip.hidden) hideTip(); }, { passive: true, capture: true });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest || !e.target.closest('svg.chart')) hideTip(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state.board && Date.now() - state.read > AGAIN) load(); });
  let wide = 0;
  new ResizeObserver(() => { const now = $('blocks').clientWidth; if (now !== wide) { wide = now; requestAnimationFrame(paint); } }).observe($('blocks'));
  theme();
  const root = document.documentElement;               // behind the gate, if it is locked, nothing is read before the key
  if (!root.classList.contains('gated')) load();
  else new MutationObserver((_, watch) => { if (!root.classList.contains('gated')) { watch.disconnect(); load(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
