/* Market Board Facade - Lobby.  The arithmetic of the board: days, changes, axes, curves, the files.  Plain functions without a page,
   tested by market-board-facade/test-board.mjs; board.js draws with them. */
(function (root) {
  'use strict';

  const FORMAT = 1;                                    // of the three files; marketdb/board.py says the same
  const RANGES = [
    { id: '1m', name: '1개월', months: 1 }, { id: '3m', name: '3개월', months: 3 }, { id: '6m', name: '6개월', months: 6 }, { id: '1y', name: '1년', months: 12 },
    { id: '3y', name: '3년', months: 36, long: true }, { id: '5y', name: '5년', months: 60, long: true }, { id: '10y', name: '10년', months: 120, long: true },
    { id: 'all', name: '전체', long: true }];
  const BASES = [{ id: 'd', name: '전일' }, { id: 'w', name: '1주' }, { id: 'm', name: '1개월' }, { id: 'ytd', name: '연초' }, { id: 'y', name: '1년' }];
  /* With what a yield curve is compared: `name` on the button, `label` in the legend. */
  const SINCE = [{ id: 'w', name: '1주', label: '1주 전' }, { id: 'm', name: '1개월', label: '1개월 전' }, { id: 'q', name: '3개월', label: '3개월 전' }, { id: 'y', name: '1년', label: '1년 전' },
    { id: 'qe', name: '전분기말', label: '전분기말' }, { id: 'ye', name: '전년말', label: '전년말' }, { id: 'day', name: '날짜', label: '고른 날짜' }];
  const STALE = 15;                                    // days: a value older than this does not stand for the day asked for
  const NEAR = 4;                                      // days: how much older than its curve one tenor may be (over a weekend) where the others have come
  const GAP = 31;                                      // days: a line is drawn across holidays, not across a break in the series
  const DAY = 86400000;
  const CONTRACT = '월물';                               // what changes in a futures price, as against the benchmark bond of a yield

  /* ------------------------------------------------------------------ days (written 2026-12-23 throughout) */

  const time = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const daysBefore = (day, n) => iso(time(day) - n * DAY);

  /** The same day n months earlier, or the last of that month where it is shorter. */
  function monthsBefore(day, n) {
    const y = +day.slice(0, 4), m = +day.slice(5, 7) - 1 - n;
    return iso(Date.UTC(y, m, Math.min(+day.slice(8, 10), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())));
  }

  /** Position of the last of the days that is not after the one given; -1 when all are later. */
  function indexAt(days, day) {
    let low = 0, high = days.length;
    while (low < high) { const mid = (low + high) >> 1; if (days[mid] <= day) low = mid + 1; else high = mid; }
    return low - 1;
  }

  const has = (x) => x !== null && x !== undefined;
  /** Position of the last value; -1 if there is none. */
  function lastOf(v) { let i = v.length - 1; while (i >= 0 && !has(v[i])) i--; return i; }

  /** Position of the last value at or before position i that is no more than `within` days older; -1 if there is none. */
  function valueAt(v, days, i, within) {
    if (i < 0) return -1;
    const oldest = daysBefore(days[i], within);
    for (let k = Math.min(i, v.length - 1); k >= 0 && days[k] >= oldest; k--) if (has(v[k])) return k;
    return -1;
  }

  const WEEKDAY = '일월화수목금토';
  const weekday = (day) => WEEKDAY[new Date(time(day)).getUTCDay()];
  const shortDay = (day) => `${+day.slice(5, 7)}.${+day.slice(8, 10)}`;
  const longDay = (day) => `${day.slice(0, 4)}.${+day.slice(5, 7)}.${+day.slice(8, 10)}`;
  const fullDay = (day) => `${longDay(day)}(${weekday(day)})`;

  /* ------------------------------------------------------------------ numbers */

  const formats = {};
  /** Rounded as on paper: 2.65 becomes 2.7 although the computer holds a trifle less.  A zero has no sign.  marketdb/board.py does the same. */
  function rounded(x, dec) {
    const size = Math.floor(Math.abs(x) * 10 ** dec * (1 + 1e-12) + 0.5) / 10 ** dec;
    return x < 0 && size ? -size : size;
  }
  /** 1234.5 with two decimals: 1,234.50. */
  function number(x, dec) {
    if (!has(x)) return '–';
    formats[dec] = formats[dec] || new Intl.NumberFormat('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return formats[dec].format(rounded(x, dec));
  }

  /** From one value to another in the measure of the series: basis points, per cent, or its own unit. */
  function change(s, from, to) {
    if (!has(from) || !has(to)) return null;
    if (s.move === 'pct') return from > 0 ? (to / from - 1) * 100 : null;
    return (to - from) * (s.move === 'bp' && s.unit === '%' ? 100 : 1);
  }

  const moveDecimals = (s) => (s.move === 'bp' ? 1 : s.move === 'pct' ? 2 : s.dec);
  const moveUnit = (s) => (s.move === 'bp' ? 'bp' : s.move === 'pct' ? '%' : '');

  /** ▲ 2.5, ▼ 1.0 or 0.0, and which way it went. */
  function signed(x, dec) {
    if (!has(x)) return { tone: 'none', text: '–' };
    const size = number(Math.abs(x), dec);
    if (rounded(x, dec) === 0) return { tone: 'flat', text: size };
    return x > 0 ? { tone: 'up', text: '▲' + size } : { tone: 'down', text: '▼' + size };
  }

  /** The usual move from one day to the next: the standard deviation of those of the year before the last one.  Null for a series too short or never moving. */
  function usual(s, days) {
    const moves = [], turned = new Set(s.turns ? s.turns[1] : []);
    let before = null, at = '';
    s.v.forEach((x, i) => { if (has(x)) { if (before !== null && !turned.has(days[i])) moves.push(change(s, before, x)); before = x; at = days[i]; } });
    const known = (turned.has(at) ? moves : moves.slice(0, -1)).filter(has).slice(-250);          // on a day of a new bond its move is out already
    if (known.length < 60) return null;
    const mean = known.reduce((a, b) => a + b, 0) / known.length;
    const sd = Math.sqrt(known.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (known.length - 1));
    return sd > 1e-9 ? sd : null;
  }

  /** The last value of a series, how far it has come since the day before, a week, a month and a year ago, and the turn of the year, and
      how many times what is usual over so many days that is (`times`; the usual distance grows with the square root of the days).
      `turned` says across which of these the series went on with another bond or contract (s.turns, from marketdb/turns.py): prices of
      two contracts are not compared at all; a change across a new benchmark bond, or a new nearest contract of oil and gold, is given but
      not measured against the usual. */
  function reading(s, days) {
    const last = lastOf(s.v);
    if (last < 0) return { day: '', value: null, changes: {}, times: {}, turned: {}, sums: {}, step: null, low: null, high: null };
    const day = days[last], value = s.v[last], sd = usual(s, days), [kind, turns] = s.turns || ['', []], contract = kind === CONTRACT;
    const at = (d) => valueAt(s.v, days, indexAt(days, d), STALE);
    const from = { d: last ? valueAt(s.v, days, last - 1, GAP) : -1, w: at(daysBefore(day, 7)), m: at(monthsBefore(day, 1)), ytd: at(`${+day.slice(0, 4) - 1}-12-31`), y: at(monthsBefore(day, 12)) };
    const changes = {}, times = {}, turned = {};
    Object.keys(from).forEach((k) => {
      turned[k] = from[k] >= 0 && turns.some((t) => t > days[from[k]] && t <= day);
      changes[k] = from[k] < 0 || (contract && turned[k]) ? null : change(s, s.v[from[k]], value);
      times[k] = sd && has(changes[k]) && !turned[k] ? changes[k] / (sd * Math.sqrt(s.v.slice(from[k] + 1, last + 1).filter(has).length)) : null;
    });
    const ago = monthsBefore(day, 12), start = indexAt(days, daysBefore(ago, 1)) + 1, year = s.v.slice(start, last + 1).filter(has);          // from that day a year ago on, itself included
    const one = indexAt(days, ago) >= 0 && !(contract && turns.some((t) => t > days[start]));          // the days on the board reach back that far, and it is one contract
    const out = { day, value, last, changes, times, turned, step: has(changes.d) ? value - s.v[from.d] : null, low: one ? Math.min(...year) : null, high: one ? Math.max(...year) : null };
    if (s.flow) {                                      // net purchases and the like: what came together since each of those days
      const since = (d) => s.v.slice(indexAt(days, d) + 1, last + 1).filter(has).reduce((a, b) => a + b, 0);
      out.sums = { w: since(daysBefore(day, 7)), m: since(monthsBefore(day, 1)), ytd: since(`${+day.slice(0, 4) - 1}-12-31`), y: since(monthsBefore(day, 12)) };
    }
    return out;
  }

  /* ------------------------------------------------------------------ yield curves: `rows` holds the daily yields of each tenor, on the same days */

  /** The day that a comparison asks for, counted from `day`; `chosen` is the one picked in the calendar. */
  function sinceDay(id, day, chosen) {
    const y = +day.slice(0, 4), quarter = Math.floor((+day.slice(5, 7) - 1) / 3);
    return { w: () => daysBefore(day, 7), m: () => monthsBefore(day, 1), q: () => monthsBefore(day, 3), y: () => monthsBefore(day, 12),
      qe: () => iso(Date.UTC(y, 3 * quarter, 0)), ye: () => `${y - 1}-12-31`, day: () => chosen }[id]();
  }

  /** The curve as it stood on a day: the last one up to then (`day`, its own; '' where there is none), with null for a tenor it lacks. */
  function curveAt(rows, days, day) {
    const own = Math.max(-1, ...rows.map((v) => valueAt(v, days, indexAt(days, day), STALE)));
    return { day: own < 0 ? '' : days[own], v: rows.map((v) => { const k = valueAt(v, days, own, NEAR); return k < 0 ? null : v[k]; }) };
  }

  /** The newest curve there is, however long ago that was: a market whose source is late keeps its place, with its day beside it. */
  const lastCurve = (rows, days) => curveAt(rows, days, days[Math.max(0, ...rows.map(lastOf))]);

  /** The curves from one day to another, each of its own day alone; days with fewer than two tenors are left out. */
  function stretch(rows, days, from, to) {
    const at = [];
    for (let i = indexAt(days, daysBefore(from, 1)) + 1; i < days.length && days[i] <= to; i++) if (rows.filter((v) => has(v[i])).length > 1) at.push(i);
    return { days: at.map((i) => days[i]), rows: rows.map((v) => at.map((i) => (has(v[i]) ? v[i] : null))) };
  }

  /** At most `most` of the positions 0 ... n - 1, evenly, the first and the last among them. */
  const thin = (n, most) => Array.from({ length: Math.min(n, most) }, (_, k) => (n <= most ? k : Math.round((k * (n - 1)) / (most - 1))));

  /* ------------------------------------------------------------------ axes */

  /** Several series set to 100 on the first day, each against its last value up to that day (`before`), as the tables count their changes.
      Where one of them begins later, all are set to 100 on the day by which all have begun, and earlier days are cut off.
      Changes `part` ({days, values, before}); a series without any value stays empty. */
  function rebase(part) {
    const share = (x, one) => (has(x) ? 100 * (x / one) : null);          // in this order the first day is 100 exactly
    if (part.before.every((b, i) => b > 0 || !part.values[i].some(has))) {
      part.values = part.values.map((v, i) => v.map((x) => share(x, part.before[i])));
      return part;
    }
    const starts = part.values.map((v) => v.findIndex(has)), start = Math.max(0, ...starts);
    part.values = part.values.map((v, i) => { if (starts[i] < 0) return []; let k = start; while (!has(v[k])) k--; return v.slice(start).map((x) => share(x, v[k])); });
    part.days = part.days.slice(start);
    return part;
  }

  /** Round marks between two numbers that are not the same: as many as there can be up to n. */
  function ticks(low, high, n) {
    const power = Math.pow(10, Math.floor(Math.log10((high - low) / n)));
    const step = [1, 2, 2.5, 5, 10, 20].map((k) => k * power).find((k) => Math.floor(high / k + 1e-9) - Math.ceil(low / k - 1e-9) < n);
    const out = [];
    for (let k = Math.ceil(low / step - 1e-9); k * step <= high + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)));
    const dec = step.toFixed(8).replace(/0+$/, '').split('.')[1].length;
    return { values: out, dec };
  }

  /** Marks along the days: as fine (weeks, months, quarters, years ...) as `room` pixels a mark allow. */
  function dayTicks(days, width, room) {
    const month = (d) => +d.slice(5, 7), year = (d) => +d.slice(0, 4);
    const starts = (key) => { const out = []; for (let i = 1; i < days.length; i++) if (key(days[i]) !== key(days[i - 1])) out.push(i); return out; };
    const name = (i) => (month(days[i]) === 1 ? `${year(days[i])}` : `${month(days[i])}월`);
    const every = (n) => ({ at: starts((d) => Math.floor(year(d) / n)), text: (i) => `${year(days[i])}` });
    const kinds = [
      { at: starts((d) => Math.floor((time(d) / DAY + 3) / 7)), text: (i) => shortDay(days[i]) },
      { at: starts((d) => d.slice(0, 7)), text: name },
      { at: starts((d) => `${year(d)}/${Math.floor((month(d) - 1) / 3)}`), text: name },
      { at: starts((d) => `${year(d)}/${Math.floor((month(d) - 1) / 6)}`), text: name },
      every(1), every(2), every(5), every(10)];
    const px = width / Math.max(1, days.length - 1);
    const fits = (kind) => kind.at.length && kind.at.every((i, k) => !k || (i - kind.at[k - 1]) * px >= room);
    const kind = kinds.find(fits) || { at: [], text: () => '' };
    return kind.at.map((i) => ({ i, text: kind.text(i) }));
  }

  /** The drawn path of a line: across missing days, but not across a break longer than GAP days nor across one of the `cuts` (days on which
      the series began to mean something else); `steps` holds the level until the next day. */
  function path(v, days, x, y, steps, cuts) {
    let d = '', before = -1;
    for (let i = 0; i < v.length; i++) {
      if (!has(v[i])) continue;
      const fresh = before < 0 || (days && (time(days[i]) - time(days[before]) > GAP * DAY || (cuts || []).some((c) => c > days[before] && c <= days[i])));
      const px = x(i).toFixed(1), py = y(v[i]).toFixed(1);
      d += fresh ? `M${px} ${py}` : steps ? `H${px}V${py}` : `L${px} ${py}`;
      before = i;
    }
    return d;
  }

  /** Labels at the ends of the lines, pushed apart so that none covers another; the order stays that of the lines. */
  function spread(wanted, height, low, high) {
    const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
    order.forEach((o, k) => { o.at = Math.max(o.y, k ? order[k - 1].at + height : low); });
    for (let k = order.length - 1; k >= 0; k--) order[k].at = Math.min(order[k].at, k === order.length - 1 ? high : order[k + 1].at - height);
    const out = [];
    order.forEach((o) => { out[o.i] = o.at; });
    return out;
  }

  /* ------------------------------------------------------------------ the files */

  /** Refuses a file this page cannot draw, with the reason. */
  function verify(file, axis) {
    if (!file || file.format !== FORMAT) throw new Error('자료 파일의 형식이 이 화면과 맞지 않습니다. 화면을 새로 고친 뒤에도 같으면 Drive의 board.py와 이 화면의 버전을 맞춰야 합니다.');
    if (!Array.isArray(file[axis]) || !file[axis].length || !file.series) throw new Error('자료 파일이 비어 있거나 잘렸습니다.');
    return file;
  }

  /** The weekly file as arrays of full length, so that a week has the same position in every series. */
  function unfold(history) {
    const out = {};
    Object.keys(history.series).forEach((id) => { const s = history.series[id]; out[id] = new Array(s.from).fill(null).concat(s.v); });
    return { days: history.weeks, series: out };
  }

  /** Every day of the curves since 2000 (curves.json).  Its numbers are whole, each the step from the one before it.  From the first day of the
      board on the board's own numbers stand, so that both can never tell two things. */
  function unroll(file, daily) {
    const early = indexAt(file.days, daysBefore(daily.days[0], 1)) + 1, out = {};
    Object.keys(file.series).filter((id) => daily.series[id]).forEach((id) => {
      const s = file.series[id], v = new Array(early).fill(null), one = 10 ** s.scale;
      let sum = 0;
      for (let k = 0; k < s.v.length && s.from + k < early; k++) if (has(s.v[k])) { sum += s.v[k]; v[s.from + k] = sum / one; }
      out[id] = v.concat(daily.series[id]);
    });
    return { days: file.days.slice(0, early).concat(daily.days), series: out };
  }

  const api = { RANGES, BASES, SINCE, FORMAT, daysBefore, monthsBefore, indexAt, valueAt, number, change, signed, usual, reading, rebase, ticks, dayTicks, path, spread, verify, unfold, unroll, sinceDay, curveAt, lastCurve, stretch, thin, moveDecimals, moveUnit, shortDay, longDay, fullDay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MarketBoard = api;
})(typeof window !== 'undefined' ? window : null);
