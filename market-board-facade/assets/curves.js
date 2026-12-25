/* Market Board Facade - Lobby.  The tab of the yield curves: every market's newest curve side by side, one market against days of one's
   choice, and its way through time, flat and solid (surface.js).  board.js hands over its tools (`kit`) and puts the block on the page.

   What is chosen here is remembered with the rest of the view: `since` (up to four comparisons, each in a slot that gives it its colour for
   as long as it stays), `day` (the date picked), `market`, `span` (how much time the journey covers), `even` (one scale for all markets). */
(function (root) {
  'use strict';

  root.MarketCurves = function (kit) {
    const { B, state, el, draw, series, paint } = kit, S = root.MarketSurface, has = (x) => x !== null && x !== undefined;
    const SLOTS = 4, FIRST = '2000-01-03', SLICES = 180, ROWS = 800;          // at most: curves drawn into the solid, days listed one by one
    const SPANS = B.RANGES.slice(1);
    const SPEEDS = [{ id: 'slow', name: '느리게', seconds: 40 }, { id: 'mid', name: '보통', seconds: 18 }, { id: 'fast', name: '빠르게', seconds: 7 }];
    const FACES = [{ id: 'solid', name: '입체', turn: 32, tilt: 24 }, { id: 'top', name: '위에서', turn: 0, tilt: 90 }, { id: 'front', name: '앞에서', turn: 0, tilt: 0 }, { id: 'side', name: '옆에서', turn: 90, tilt: 0 }];
    const trip = { day: '', turn: FACES[0].turn, tilt: FACES[0].tilt, face: 'solid', speed: 'mid', playing: false };          // where the journey stands, as long as the page is open
    let live = null;                                   // the block on the page: { block, box, sync }

    /* -------------------------------------------------------------- what is chosen, and the curves of those days */

    const view = state.view, isDay = (day) => typeof day === 'string' && /^20\d\d-\d\d-\d\d$/.test(day) && day >= FIRST;
    if (!Array.isArray(view.since) || view.since.length !== SLOTS || view.since.some((id, i) => id && (!B.SINCE.some((s) => s.id === id) || view.since.indexOf(id) !== i))) view.since = ['m', 'y', '', ''];
    if (!isDay(view.day)) { view.day = ''; view.since = view.since.map((id) => (id === 'day' ? '' : id)); }
    const span = () => SPANS.find((s) => s.id === view.span) || SPANS[2];
    const market = () => live.block.choices.find(([name]) => name === view.market) || live.block.choices[0];
    const picked = () => B.SINCE.filter((s) => view.since.includes(s.id)).map((s) => Object.assign({ cls: `k${view.since.indexOf(s.id) + 1}` }, s));
    const book = () => state.curves || state.daily;          // the board itself holds some thirteen months
    const rowsOf = (points) => points.map(([, id]) => book().series[id] || []);

    /** The newest curve of a market and those of the chosen days. */
    function curves([, points]) {
      const { days } = book(), rows = rowsOf(points), now = B.lastCurve(rows, days), at = (day) => B.curveAt(rows, days, day);
      return { now, sets: picked().map((s) => Object.assign({}, s, at(B.sinceDay(s.id, now.day, view.day)))) };
    }
    /** Whether a yield went on with another benchmark bond between two days.  Of the turns before the board's own days the last one is known, which is enough. */
    const turned = (id, from, to) => { const [, days] = series(id).turns || ['', []]; return !!from && days.some((d) => d > from && d <= to); };
    const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lateOf = (points) => points.map(([, id]) => kit.lateMark(id)).find(Boolean);
    const dayOf = (day) => (day ? kit.dayOf(day) : '자료 없음');
    const breaking = (day) => (/^\d{4}\./.test(day) ? [day.slice(0, 5), el('wbr'), day.slice(5)] : day);          // a narrow column may take the year on a line of its own

    /* -------------------------------------------------------------- older days: a file of their own, read once when first asked for */

    const early = () => view.since.includes('day') && view.day < B.daysBefore(state.daily.days[0], -15);
    async function ready() {
      const ticket = state.ticket, mine = live;
      if (!state.curves && (span().long || early())) {
        mine.box.classList.add('waiting');             // the last picture stays until the file is here
        try { await kit.loadCurves(ticket); if (ticket === state.ticket) kit.remind(); } catch (error) {
          if (ticket === state.ticket) {
            if (early()) view.since = view.since.map((id) => (id === 'day' ? '' : id));
            if (span().long) view.span = '1y';
            kit.say(`오래된 날짜의 커브를 읽지 못했습니다. ${kit.explain(error, state.config)}`, 'bad');
          }
        }
        mine.box.classList.remove('waiting');
      }
      if (ticket !== state.ticket || mine !== live || !mine.box.isConnected) return;
      kit.keep();
      mine.sync(); syncControls();
      paint();
    }

    /* -------------------------------------------------------------- the row of comparisons above the tab */

    let controls = null;
    function syncControls() {
      if (!controls) return;
      const full = view.since.every(Boolean);
      controls.boxes.forEach((input, id) => { input.checked = view.since.includes(id); input.disabled = full && !input.checked; input.parentNode.title = input.disabled ? `한 번에 ${SLOTS}개까지 겹칩니다` : ''; });
      controls.date.hidden = !view.since.includes('day');
      if (document.activeElement !== controls.date) controls.date.value = view.day;
    }
    function toggle(id, on) {
      if (on && !view.since.includes(id)) view.since[view.since.indexOf('')] = id;
      if (!on) view.since = view.since.map((x) => (x === id ? '' : x));
      if (id === 'day' && on && !view.day) view.day = B.monthsBefore(state.board.end, 24);
      ready();
    }
    function choices() {
      const boxes = new Map(B.SINCE.map((s) => [s.id, el('input', { type: 'checkbox', value: s.id, onchange: (e) => toggle(s.id, e.target.checked) })]));
      /* A date being typed passes through years like 0002 and 0020: nothing happens until it is one that can be. */
      const date = el('input', { type: 'date', class: 'date', min: FIRST, max: state.board.end, 'aria-label': '비교할 날짜', onchange: () => { if (isDay(date.value) && date.value !== view.day) { view.day = date.value; ready(); } }, onblur: () => syncControls() });
      const row = el('fieldset', { class: 'choice many', onclick: (e) => { const label = e.target.closest('label'); if (label && label.title) kit.showTip(label.title, [], e.clientX, e.clientY); } },          // a finger sees no title
        el('legend', null, '비교', el('span', { class: 'more', text: ' 시점' })), B.SINCE.map((s) => el('label', null, boxes.get(s.id), el('span', { text: s.name }))), date);
      controls = { boxes, date };
      syncControls();
      return [row];
    }

    /* -------------------------------------------------------------- the three parts */

    const radio = (name, title, options, now, change) => {
      const inputs = options.map((o) => el('input', { type: 'radio', name, value: o.id, checked: o.id === now(), onchange: () => change(o.id) }));
      const box = el('fieldset', { class: 'choice small' }, el('legend', { class: title.shown ? null : 'sr-only', text: title.text }), options.map((o, i) => el('label', null, inputs[i], el('span', { text: o.name }))));
      box.sync = () => inputs.forEach((input) => { input.checked = input.value === now(); });
      return box;
    };
    const axis = (names) => (room) => { const step = Math.ceil((names.length * 34) / room); return names.map((text, i) => ({ i, text })).filter((t) => (names.length - 1 - t.i) % step === 0); };
    const decimals = (points) => Math.max(...points.map(([, id]) => series(id).dec));
    const choose = (name) => { view.market = name; return ready(); };
    /** Chosen by its small chart: the page goes down to the market when little of it is in sight. */
    async function visit(name) {
      await choose(name);
      const card = live.box.querySelector('.versus');
      if (card && card.getBoundingClientRect().top > innerHeight * 0.6) card.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
    }

    /** A curve with its comparisons, small or large. */
    function drawing(host, points, { now, sets }, options) {
      const names = points.map(([term]) => term), dec = decimals(points), words = (v, to, id) => B.signed(B.change(series(id), v, to), 1).text;
      const lines = sets.slice().reverse().map((s) => ({ name: `${s.label} ${dayOf(s.day)}`, cls: s.cls, v: s.v })).concat({ name: B.fullDay(now.day), cls: 'k0', v: now.v });
      return (width, height) => kit.plot(host, Object.assign({ width, height, lines, count: names.length, unnamed: true, dotted: true, ticks: axis(names), title: (i) => names[i], show: (k) => B.number(k, dec),
        extra: (k, l, i) => (l.cls === 'k0' || !has(now.v[i]) ? '' : `이후 ${words(k, now.v[i], points[i][1])}bp${turned(points[i][1], sets.find((s) => s.cls === l.cls).day, now.day) ? ' (새 지표물)' : ''}`) }, options));
    }

    /** In the first days of a quarter or a year some markets still stand in the old one: the end that comes before their own day is an earlier one. */
    function apart(block) {
      const lasts = block.choices.map((choice) => [choice[0], curves(choice).now.day]).filter(([, day]) => day), newest = lasts.map(([, day]) => day).sort().pop();
      return picked().filter((s) => s.id === 'qe' || s.id === 'ye').flatMap((s) => {
        const ends = {};
        lasts.forEach(([name, day]) => { const end = B.sinceDay(s.id, day); if (end !== B.sinceDay(s.id, newest)) (ends[end] = ends[end] || []).push(name); });
        return Object.entries(ends).map(([end, names]) => `${names.join('·')}: 기준일이 아직 지난 ${s.id === 'qe' ? '분기' : '해'}에 있어, ${s.label}은 ${B.longDay(end)}입니다.`);
      });
    }

    /** All markets, small: the newest curve of each with the chosen comparisons.  A click brings one into the parts below. */
    function overview(block) {
      const legend = el('div', { class: 'legend' }), foot = el('p', { class: 'key-line' });
      const even = el('input', { type: 'checkbox', onchange: () => { view.even = even.checked; kit.keep(); paint(); } });
      const small = block.choices.map((choice) => {
        const [name, points] = choice, host = el('div', { class: 'plot', onclick: () => visit(name) }), day = el('span', { class: 'day' });
        const head = el('button', { type: 'button', class: 'mini-head', onclick: () => visit(name) }, el('b', { text: name }), day);
        kit.chart(host, () => {
          const found = curves(choice), all = view.even && block.choices.map(curves).flatMap((c) => [c.now, ...c.sets]).flatMap((c) => c.v).filter(has);
          day.replaceChildren(dayOf(found.now.day), lateOf(points) || '');
          return drawing(host, points, found, { narrow: 120, least: 150, light: true, reach: all && [Math.min(...all), Math.max(...all)],
            label: `${name} 국채 수익률곡선. ${points.map(([term], i) => `${term} ${B.number(found.now.v[i], decimals(points))}`).join(', ')}` });
        });
        return { name, head, node: el('div', { class: 'mini' }, head, host) };
      });
      const box = kit.card({ type: 'overview', title: '나라별 최신 커브', wide: true }, '단위 %, 누르면 아래에서 자세히', legend, el('div', { class: 'minis' }, small.map((m) => m.node)), foot);
      box.firstChild.append(el('label', { class: 'check' }, even, el('span', { text: '세로축 같게' })));
      box.sync = () => {
        even.checked = !!view.even;
        small.forEach((m) => m.head.setAttribute('aria-pressed', m.name === market()[0] ? 'true' : 'false'));
        kit.legendOf(legend, [{ name: '최신', cls: 'k0' }, ...picked().map((s) => ({ name: s.id === 'day' ? `${s.label} ${B.longDay(view.day)}` : s.label, cls: s.cls }))], box);
        foot.replaceChildren(...apart(block).map((text) => el('span', { text }))); foot.hidden = !foot.children.length;
      };
      return box;
    }

    /** One market against the chosen days: the curves, and by how much each tenor has moved since. */
    function versus(block) {
      const legend = el('div', { class: 'legend' }), host = el('div', { class: 'plot tall' }), table = el('div', { class: 'scroll', tabindex: '0' }), foot = el('p', { class: 'key-line' });
      const which = radio('market', { text: '나라' }, block.choices.map(([name]) => ({ id: name, name })), () => market()[0], choose);
      const box = kit.card({ type: 'versus', title: ' ', sub: ' ', wide: true }, '', which, legend, el('div', { class: 'halves' }, host, el('div', null, table, foot)));
      const title = box.querySelector('h2'), sub = box.querySelector('.sub');
      const moved = (x, star) => { const m = B.signed(x, 1); return el('span', { class: m.tone, text: m.text }, star && m.tone !== 'none' && el('i', { class: 'star', text: '*' })); };
      function numbers([, points, more], { now, sets }) {
        const bp = (id, from, to) => B.change(series(id), from, to), gap = (v, a, b) => (has(v[a]) && has(v[b]) ? 100 * (v[b] - v[a]) : null);
        const cell = (x, star, below) => el('td', { class: 'num' }, moved(x, star), has(below) && el('small', { text: below }));
        /* Since the day before: as in the other tabs, from each yield's own last day.  One that has not come yet shows its last move, not a zero. */
        const last = (i) => { const { day, changes, turned: star } = state.readings[points[i][1]]; return { day, x: has(now.v[i]) ? changes.d : null, star: star.d }; };
        const row = ([term, id], i) => el('tr', { class: kit.old(id) ? 'old' : null }, el('th', { scope: 'row' }, kit.nameButton(id, term)), el('td', { class: 'num strong', text: B.number(now.v[i], series(id).dec) }),
          cell(last(i).x, last(i).star), sets.map((s) => cell(bp(id, s.v[i], now.v[i]), turned(id, s.day, now.day), B.number(s.v[i], series(id).dec))));
        const slope = ([words, a, b]) => {
          const [m, n] = [a, b].map(last), level = gap(now.v, a, b);
          return el('tr', { class: kit.old(points[a][1]) ? 'old' : null }, el('th', { scope: 'row', text: words }), el('td', { class: 'num strong', text: B.number(level, 1) }),
            cell(m.day === n.day && has(m.x) && has(n.x) ? n.x - m.x : null, m.star || n.star),
            sets.map((s) => { const x = gap(s.v, a, b); return cell(has(x) && has(level) ? level - x : null, turned(points[a][1], s.day, now.day) || turned(points[b][1], s.day, now.day), B.number(x, 1)); }));
        };
        return el('table', { class: 'sheet' }, el('thead', null, el('tr', null, el('th', { scope: 'col', text: '만기' }), el('th', { scope: 'col', class: 'num', text: '현재(%)' }), el('th', { scope: 'col', class: 'num' }, '전일', el('wbr'), '대비'),
          sets.map((s) => el('th', { scope: 'col', class: 'num' }, el('i', { class: `key ${s.cls}` }), el('span', { class: 'when', text: s.id === 'day' ? '고른 날' : s.label }), el('small', null, breaking(dayOf(s.day))))))),
        el('tbody', null, points.map(row)), el('tbody', null, el('tr', { class: 'group' }, el('th', { colspan: sets.length + 3, scope: 'colgroup' }, '장단기 금리차', el('small', { text: 'bp' }))), more.slopes.map(slope)));
      }
      kit.chart(host, () => {
        const choice = market(), [name, points, more] = choice, found = curves(choice);
        title.textContent = `${name} 국채 수익률곡선`; box.setAttribute('aria-label', title.textContent);
        sub.replaceChildren(found.now.day ? `${B.fullDay(found.now.day)} 기준` : '자료 없음', lateOf(points) || '', ` · ${more.note}`);
        kit.legendOf(legend, [{ name: `현재 ${dayOf(found.now.day)}`, cls: 'k0' }, ...found.sets.map((s) => ({ name: `${s.label} ${dayOf(s.day)}`, cls: s.cls }))], host);
        const spot = table.scrollLeft;
        table.replaceChildren(numbers(choice, found)); table.scrollLeft = spot;
        const star = table.querySelector('.star');
        foot.textContent = `${found.sets.length ? '변화는 bp, 그 아래 작은 글씨는 그날의 금리(%)와 금리차(bp)입니다.' : '변화는 bp입니다.'}${star ? ' * 그 사이에 지표물이 새 채권으로 바뀌어, 시장 움직임이 아닌 몫이 섞여 있습니다.' : ''}`;
        return drawing(host, points, found, { least: 300, label: `${title.textContent}. ${points.map(([term], i) => `${term} ${B.number(found.now.v[i], decimals(points))}`).join(', ')}` });
      });
      box.sync = () => which.sync();
      return box;
    }

    /** The way of one market's curve through time: a slider, a flat chart of the day it stands on, and all days as a solid. */
    function journey(block) {
      let way = null, at = 0, flat = null, solid = null, frame = 0, grip = null, home = null;          // home: the span from before someone went into the date field; null while nobody is in it
      const key = `${kit.keyOf(block)}/journey`, open = () => state.tables.has(key), due = () => !!span().long && !state.curves;          // due: the older days are on their way, `way` still holds the span before

      const canvas = el('canvas', { class: 'solid', tabindex: '0', role: 'img' }), stage = document.createElement('canvas');
      const hostSolid = el('div', { class: 'plot tall' }), hostFlat = el('div', { class: 'plot tall' }), legend = el('div', { class: 'legend' }), scale = el('div', { class: 'legend' });
      const table = el('div', { class: 'scroll as-table', tabindex: '0' }), pictures = el('div', { class: 'halves' }, el('div', null, scale, hostSolid), el('div', null, legend, hostFlat));
      const slider = el('input', { type: 'range', class: 'slider', min: 0, step: 1, 'aria-label': '보는 날', oninput: () => { stop(); move(+slider.value); } });
      const button = el('button', { type: 'button', class: 'main play', onclick: () => (trip.playing ? stop() : play()) });
      const step = (n, text, words) => el('button', { type: 'button', class: 'quiet', text, 'aria-label': words, title: words, onclick: () => { stop(); move(at + n); } });
      const when = el('input', { type: 'date', class: 'date', min: FIRST, 'aria-label': '보는 날짜', onfocus: () => { home = span(); }, onchange: () => { if (way && isDay(when.value)) { stop(); seek(when.value); } }, onblur: () => { home = null; if (way) when.value = way.days[at] || ''; } });
      const facts = el('p', { class: 'facts' }), take = el('button', { type: 'button', class: 'quiet', text: '이 날짜를 비교에 넣기', onclick: () => { if (way.days.length < 2) return; view.day = way.days[at]; if (view.since.includes('day')) ready(); else if (view.since.includes('')) toggle('day', true); else { view.since[SLOTS - 1] = 'day'; ready(); } } });
      const spans = radio('span', { text: '기간', shown: true }, SPANS, () => span().id, (id) => { stop(); view.span = id; trip.day = ''; ready(); });
      const faces = radio('face', { text: '보는 방향', shown: true }, FACES, () => trip.face, (id) => turnTo(FACES.find((f) => f.id === id)));
      const speeds = radio('speed', { text: '빠르기', shown: true }, SPEEDS, () => trip.speed, (id) => { trip.speed = id; });
      const as = el('button', { type: 'button', class: 'quiet', text: '표', 'aria-label': '커브의 움직임: 표로 보기', onclick: () => { stop(); if (!state.tables.delete(key)) state.tables.add(key); box.sync(); paint(); } });
      const box = kit.card({ type: 'journey', title: ' ', sub: '그림을 끌면 돌아가고, 누르면 그날로 갑니다', wide: true }, '', el('div', { class: 'row' }, spans, faces), pictures, table,
        el('div', { class: 'row time' }, button, step(-1, '‹', '이전 날'), slider, step(1, '›', '다음 날'), when), el('div', { class: 'row' }, facts, speeds, take));
      box.firstChild.append(as);
      const title = box.querySelector('h2');

      /** The days of the chosen span; the same ones again as long as nothing else was chosen. */
      function find() {
        const [name, points, more] = market(), kept = [name, span().id, !!state.curves, state.read].join();
        if (way && way.kept === kept) return;
        flat = solid = null;                            // the pictures of the days before; paint() makes the new ones
        const { days } = book(), rows = rowsOf(points), now = B.lastCurve(rows, days), from = span().months ? B.monthsBefore(now.day, span().months) : days[0];
        const part = B.stretch(rows, days, from, now.day), all = part.rows.flatMap((v) => v.filter(has));
        way = Object.assign(part, { kept, name, points, more, now, terms: points.map(([term]) => term), dec: decimals(points) });
        if (part.days.length < 2) { at = 0; when.value = ''; [facts, legend, scale].forEach((x) => x.replaceChildren()); return; }          // nothing of the market before may stand under this one's name
        const low = Math.min(...all), high = Math.max(...all), marks = B.ticks(low, high > low ? high : low + 0.1, 8), size = marks.values.length > 1 ? marks.values[1] - marks.values[0] : high - low || 0.1;
        way.low = Math.floor(low / size + 1e-9) * size; way.high = Math.ceil(high / size - 1e-9) * size;
        if (way.high - way.low < size / 2) way.high = way.low + size;
        way.levels = Array.from({ length: Math.round((way.high - way.low) / size) + 1 }, (_, i) => way.low + i * size).map((v) => [v, B.number(v, marks.dec)]);
        way.least = part.rows.map((v) => { const own = v.filter(has); return own.length ? Math.min(...own) : null; });
        way.most = part.rows.map((v) => { const own = v.filter(has); return own.length ? Math.max(...own) : null; });
        way.slices = B.thin(part.days.length, SLICES);
        at = trip.day ? Math.max(0, B.indexAt(part.days, trip.day)) : 0;
        slider.max = part.days.length - 1;
        if (when.max !== part.days[part.days.length - 1]) when.max = part.days[part.days.length - 1];          // set again, it throws out who is typing
      }

      /** Goes to a date that was typed or picked.  One that lies before the span widens it to the shortest one that reaches back so far. */
      function seek(day) {
        const wide = way.days.length < 2 ? span() : SPANS.slice(SPANS.indexOf(home || span())).find((s) => !s.months || B.monthsBefore(way.now.day, s.months) <= day);
        if (wide.id === span().id && !due()) { move(Math.max(0, B.indexAt(way.days, day))); return; }
        view.span = wide.id; trip.day = day;
        ready();
      }
      /** Goes to a day of the span, by its number, and stays there when another market is chosen. */
      function move(i) { if (way && way.days.length > 1) { trip.day = way.days[Math.max(0, Math.min(way.days.length - 1, i))]; go(i); } }
      /** Shows a day of the span. */
      function go(i) {
        if (!way || way.days.length < 2) return;
        at = Math.max(0, Math.min(way.days.length - 1, i));
        const day = way.days[at], v = way.rows.map((row) => row[at]), gap = ([words, a, b]) => has(v[a]) && has(v[b]) && `${words} ${B.number(100 * (v[b] - v[a]), 1)}bp`, one = way.more.slopes[0][2];
        slider.value = at; slider.style.setProperty('--at', `${(100 * at) / (way.days.length - 1)}%`); slider.setAttribute('aria-valuetext', B.fullDay(day));
        if (!home) when.value = day;          // document.activeElement will not do: between year, month and day it is the page's body for a moment
        const told = [B.fullDay(day), has(v[one]) && `${way.terms[one]} ${B.number(v[one], way.dec)}%`, ...way.more.slopes.map(gap)].filter(Boolean);
        facts.replaceChildren(...told.flatMap((text, i) => (i ? [' · ', el('span', { text })] : [el('span', { text })])));
        if (flat) flat(v);
        if (solid) solid.front(v);
      }
      function play() {
        if (!way || way.days.length < 2) return;
        if (at >= way.days.length - 1 && !due()) move(0);
        trip.playing = true; say();
        let place = at, before = null;
        const next = (now) => {
          if (!trip.playing || !box.isConnected) { trip.playing = false; return; }
          if (due()) { before = null; requestAnimationFrame(next); return; }          // it sets off when the older days are here
          const seconds = SPEEDS.find((s) => s.id === trip.speed).seconds, last = way.days.length - 1;
          if (Math.round(place) !== at) place = at;          // another market was chosen, in which the same day has another number
          if (before !== null) place += (Math.min(100, now - before) / 1000 / seconds) * last;          // a page that was out of sight goes on where it was
          before = now;
          if (Math.round(place) !== at) move(Math.round(place));
          if (at >= last) stop(); else requestAnimationFrame(next);
        };
        requestAnimationFrame(next);
      }
      function stop() { if (trip.playing) { trip.playing = false; say(); } }
      function say() { button.textContent = trip.playing ? '❚❚ 멈춤' : '▶ 재생'; }

      /* the flat chart: the curve of the day, the newest one, and between which yields each tenor has moved */
      kit.chart(hostFlat, () => {
        flat = null;
        if (open() || !way || way.days.length < 2) return null;
        const moving = { name: '보는 날', cls: 'kd', v: way.points.map(() => null), quiet: true }, words = el('span');
        legend.replaceChildren(el('span', { class: 'entry' }, el('i', { class: 'key kd' }), words), el('span', { class: 'entry' }, el('i', { class: 'key k0' }), el('span', { text: `최신 ${dayOf(way.now.day)}` })), el('span', { class: 'entry' }, el('i', { class: 'key area' }), el('span', { text: '기간 중 범위' })));
        return (width, height) => {
          const sheet = kit.plot(hostFlat, { width, height, least: 270, lines: [{ name: '최신', cls: 'k0', v: way.now.v }, moving], band: [way.least, way.most], reach: [Math.min(...way.least.filter(has)), Math.max(...way.most.filter(has))], count: way.terms.length, unnamed: true, dotted: true, ticks: axis(way.terms),
            title: (i) => way.terms[i], show: (k) => B.number(k, way.dec), label: `${way.name} 국채 수익률곡선: 보는 날과 최신` });
          const line = draw('path', { class: 'line kd' }), dots = way.points.map((_, i) => draw('circle', { class: 'dot small kd', cx: sheet.x(i), r: 3.5 }));
          sheet.svg.insertBefore(draw('g', null, line, dots), sheet.svg.querySelector('.cross'));
          flat = (v) => {
            words.textContent = `보는 날 ${B.longDay(way.days[at])}`;
            v.forEach((k, i) => { moving.v[i] = k; dots[i].setAttribute('visibility', has(k) ? 'visible' : 'hidden'); if (has(k)) dots[i].setAttribute('cy', sheet.y(k)); });
            line.setAttribute('d', B.path(v, null, sheet.x, sheet.y));
            sheet.again();
          };
          go(at);
        };
      });

      /* the solid: drawn once for a direction (`stage`), the two curves on top of it for every day */
      kit.chart(hostSolid, () => {
        solid = null;
        if (open()) { table.replaceChildren(rows()); return null; }
        if (way.days.length < 2) return () => hostSolid.replaceChildren(el('p', { class: 'empty', text: '이 기간에는 값이 없습니다.' }));
        const part = way.slices, last = way.days.length - 1;
        return (width, height) => {
          const sheet = { width: Math.max(240, Math.floor(width)), height: Math.max(270, Math.floor(height)) }, dots = Math.min(3, window.devicePixelRatio || 1), css = getComputedStyle(document.documentElement), ink = (name) => css.getPropertyValue(name).trim();
          const dark = parseInt(ink('--surface').slice(1, 3), 16) < 128, marks = B.dayTicks(way.days, sheet.width * 0.6, 44).map((t) => [t.i / last, t.text]), rowsHere = way.rows.map((v) => part.map((i) => v[i]));
          const colours = { day: ink('--s2'), now: ink('--ink'), rim: ink('--surface') }, front = canvas.getContext('2d'), back = stage.getContext('2d');
          [canvas, stage].forEach((c) => { c.width = sheet.width * dots; c.height = sheet.height * dots; });
          canvas.style.width = `${sheet.width}px`; canvas.style.height = `${sheet.height}px`;
          canvas.setAttribute('aria-label', `${way.name} 국채 수익률곡선의 ${span().name} 움직임을 입체로 그린 그림. 화살표 키로 돌립니다. 숫자는 표로 볼 수 있습니다.`);
          const tints = S.shades(dark, 7), bar = el('i', { class: 'tints' });
          bar.style.background = `linear-gradient(to right, ${tints.join(', ')})`;
          scale.replaceChildren(el('span', null, `금리 ${way.levels[0][1]}% `, bar, ` ${way.levels[way.levels.length - 1][1]}%`));
          let seen = null;
          solid = {
            turn() {                                   // the whole picture anew
              back.setTransform(dots, 0, 0, dots, 0, 0); back.clearRect(0, 0, sheet.width, sheet.height);
              seen = S.paint(back, Object.assign({ turn: trip.turn, tilt: trip.tilt, dark, rows: rowsHere, at: part.map((i) => i / last), terms: way.terms, low: way.low, high: way.high, levels: way.levels, times: marks,
                ink: { grid: ink('--grid'), axis: ink('--axis'), note: ink('--note'), line: dark ? 'rgba(255, 255, 255, 0.3)' : 'rgba(11, 11, 11, 0.28)' }, font: getComputedStyle(document.body).fontFamily }, sheet));
              solid.front(way.rows.map((row) => row[at]));
            },
            front(v) {
              front.setTransform(1, 0, 0, 1, 0, 0); front.clearRect(0, 0, canvas.width, canvas.height); front.drawImage(stage, 0, 0);
              front.setTransform(dots, 0, 0, dots, 0, 0);
              S.curve(front, seen, 1, way.now.v, colours.now, colours.rim, 1.8);
              S.curve(front, seen, at / last, v, colours.day, colours.rim, 2.4);
            },
            /** The day and the tenor under the pointer: a dot of the two curves that lie on top, or else what is seen of the surface there. */
            find(e) {
              const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
              const dots = [at, last].flatMap((i) => way.rows.map((v, j) => has(v[i]) && [...seen.spot(i / last, seen.term(j), v[i]), i, j]).filter(Boolean)), dot = S.nearest(dots, x, y, e.pointerType === 'touch' ? 10 : 7);
              const p = dot || S.under(seen, x, y, 18);
              return p && { i: dot ? p[3] : part[p[3]], j: p[4] };
            },
          };
          hostSolid.replaceChildren(canvas);
          solid.turn();
        };
      });
      /** As a table: day by day, of more than some three years the last day of each month. */
      function rows() {
        const { days } = way, short = days.length <= ROWS, listed = days.map((_, i) => i).filter((i) => short || i === days.length - 1 || days[i].slice(0, 7) !== days[i + 1].slice(0, 7));
        return kit.grid([short ? '날짜' : '월말', ...way.terms], listed.reverse().map((i) => [B.longDay(days[i]), ...way.rows.map((v) => B.number(v[i], way.dec))]));
      }

      /* turning it: by hand, by key, or to one of the four directions */
      const redraw = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (solid) solid.turn(); }); };
      function turnTo(face) {
        trip.face = face.id;
        const from = [trip.turn, trip.tilt], way = ((face.turn - from[0] + 540) % 360) - 180, begun = performance.now();          // the shorter way round
        const next = (now) => {
          if (trip.face !== face.id) return;
          const share = still() ? 1 : Math.min(1, (now - begun) / 450), ease = share * share * (3 - 2 * share);
          trip.turn = share === 1 ? face.turn : from[0] + way * ease; trip.tilt = from[1] + (face.tilt - from[1]) * ease;
          if (solid) solid.turn();
          if (share < 1) requestAnimationFrame(next);
        };
        next(begun);
      }
      function by(turn, tilt) {
        trip.turn = ((turn % 360) + 360) % 360; trip.tilt = Math.max(0, Math.min(90, tilt)); trip.face = '';
        faces.sync(); redraw();
      }
      function show(e) {
        const p = solid && solid.find(e);
        if (!p) { kit.hideTip(); return null; }
        kit.showTip(B.fullDay(way.days[p.i]), [{ cls: 'kd', value: `${B.number(way.rows[p.j][p.i], way.dec)}%`, name: way.terms[p.j] }], e.clientX, e.clientY);
        return p;
      }
      canvas.addEventListener('pointerdown', (e) => { if (!e.button && e.isPrimary) grip = { x: e.clientX, y: e.clientY, turn: trip.turn, tilt: trip.tilt, face: trip.face, moved: false }; });
      canvas.addEventListener('pointermove', (e) => {
        if (!e.isPrimary) return;                      // a second finger: the page is being enlarged
        if (!e.buttons) grip = null;                   // let go outside the picture
        if (!grip) { if (e.pointerType !== 'touch') show(e); return; }
        const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
        if (!grip.moved && Math.hypot(dx, dy) < 5) return;
        if (!grip.moved) { grip.moved = true; canvas.setPointerCapture(e.pointerId); kit.hideTip(); }
        by(grip.turn - dx * 0.4, e.pointerType === 'touch' ? grip.tilt : grip.tilt + dy * 0.4);          // a finger moving up or down scrolls the page
      });
      canvas.addEventListener('pointerup', (e) => { if (!e.isPrimary) return; if (grip && !grip.moved) { const p = show(e); if (p) { stop(); move(p.i); } } grip = null; });
      canvas.addEventListener('pointercancel', () => {          // the finger scrolls the page or enlarges it: the picture goes back to where it was
        const face = grip && FACES.find((f) => f.id === grip.face);
        if (grip && grip.moved) { if (face) turnTo(face); else by(grip.turn, grip.tilt); faces.sync(); }
        grip = null;
      });
      canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') kit.hideTip(); });
      canvas.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [6, 0], ArrowRight: [-6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
        if (d) { e.preventDefault(); by(trip.turn + d[0], trip.tilt + d[1]); }
      });

      say();
      box.sync = () => {
        spans.sync(); faces.sync(); speeds.sync(); find();
        title.textContent = `${way.name} 커브의 움직임`; box.setAttribute('aria-label', title.textContent);
        as.setAttribute('aria-pressed', open() ? 'true' : 'false');
        pictures.hidden = open(); table.hidden = !open();
        go(at);
      };
      return box;
    }

    function block(b) {
      live = { block: b, box: el('div', { class: 'curves wide' }) };
      trip.playing = false;
      const parts = [overview(b), versus(b), journey(b)];
      live.sync = () => parts.forEach((p) => p.sync());
      live.sync();
      live.box.append(...parts);
      if (!state.curves && (span().long || early())) queueMicrotask(ready);          // when it stands on the page
      return live.box;
    }
    return { block, choices };
  };
})(window);
