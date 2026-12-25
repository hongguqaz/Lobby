/* Market Board Facade - tests of the arithmetic behind the board and of its solid.  Every number here is made up, and must be: this repository is public
   and the values of the market database are not.  Hence sevens: nothing on the board stands at 77.
   Run: node market-board-facade/test-board.mjs   (from the Lobby repository root, Node 18+) */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const B = require('./assets/core.js'), S = require('./assets/surface.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('FAIL  ' + name); console.log(e.stack || e); process.exitCode = 1; }
}
/** Weekdays from one day to another. */
function weekdays(from, to) {
  const out = [];
  for (let d = from; d <= to; d = B.daysBefore(d, -1)) if (![0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay())) out.push(d);
  return out;
}
const near = (a, b, off = 1e-9) => assert.ok(Math.abs(a - b) < off, `${a} is not ${b}`);

console.log('Market board tests');

test('days: months back stop at the end of a shorter month, positions fall on the day before a missing one', () => {
  assert.equal(B.monthsBefore('2026-12-23', 1), '2026-11-23');
  assert.equal(B.monthsBefore('2026-03-31', 1), '2026-02-28');
  assert.equal(B.monthsBefore('2028-03-31', 1), '2028-02-29');
  assert.equal(B.monthsBefore('2026-01-15', 12), '2025-01-15');
  assert.equal(B.monthsBefore('2026-01-15', 2), '2025-11-15');
  const days = weekdays('2026-12-14', '2026-12-23');
  assert.equal(days[B.indexAt(days, '2026-12-20')], '2026-12-18');            // a Sunday
  assert.equal(B.indexAt(days, '2026-12-13'), -1);
  assert.equal(B.indexAt(days, '2027-01-01'), days.length - 1);
  assert.equal(B.fullDay('2026-12-23'), '2026.12.23(수)');
});

test('valueAt: the last value before a holiday stands for it, one from long ago does not', () => {
  const days = weekdays('2026-11-02', '2026-12-23'), v = days.map(() => null);
  v[0] = 1; v[days.indexOf('2026-12-18')] = 2;
  assert.equal(B.valueAt(v, days, days.length - 1, 15), days.indexOf('2026-12-18'));
  assert.equal(B.valueAt(v, days, days.indexOf('2026-12-17'), 15), -1);
  assert.equal(B.valueAt(v, days, -1, 15), -1);
});

test('number and signed: thousands, no minus zero, arrows only for what can be seen', () => {
  assert.equal(B.number(1234.5, 2), '1,234.50');
  assert.equal(B.number(-0.0001, 2), '0.00');
  assert.equal(B.number(null, 2), '–');
  assert.deepEqual([[7.65, 1], [70.005, 2], [(7.5025 - 7.463) * 100, 1], [-7.75, 1]].map(([x, dec]) => B.number(x, dec)), ['7.7', '70.01', '4.0', '-7.8']);          // rounded as on paper
  assert.deepEqual(B.signed(77.7449, 1), { tone: 'up', text: '▲77.7' });
  assert.deepEqual(B.signed(-1234.5, 1), { tone: 'down', text: '▼1,234.5' });
  assert.deepEqual(B.signed(-0.04, 1), { tone: 'flat', text: '0.0' });
  assert.deepEqual(B.signed(null, 1), { tone: 'none', text: '–' });
});

test('change: yields and spreads in basis points, prices in per cent, the rest as it is', () => {
  near(B.change({ unit: '%', move: 'bp' }, 77, 76.99), -1);
  near(B.change({ unit: 'bp', move: 'bp' }, 7000, 7002.5), 2.5);
  near(B.change({ unit: '원', move: 'pct' }, 70, 77), 10);
  near(B.change({ unit: '', move: 'abs' }, -70, -77), -7);
  assert.equal(B.change({ unit: '원', move: 'pct' }, null, 1), null);
  assert.equal(B.change({ unit: '원', move: 'pct' }, 0, 1), null);
});

test('reading: each comparison is with the last value on or before its day', () => {
  const days = weekdays('2025-11-19', '2026-12-23');
  const v = days.map((d, i) => i);                                          // the value is the position, so a change is a distance
  const s = { unit: 'bp', move: 'bp', dec: 0, v };
  const r = B.reading(s, days), n = days.length - 1, back = (d) => n - B.indexAt(days, d);
  assert.deepEqual([r.day, r.value, r.step], ['2026-12-23', n, 1]);
  assert.deepEqual(r.changes, { d: 1, w: 5, m: back('2026-11-23'), ytd: back('2025-12-31'), y: back('2025-12-23') });
  assert.deepEqual([r.low, r.high], [r.value - r.changes.y, n]);             // from the very value the change of a year is counted from
  const monday = weekdays('2025-01-01', '2026-04-06');                           // a year before it was a Sunday: the Friday ahead of that is no part of the year
  assert.equal(B.reading({ ...s, v: monday.map((d, i) => i) }, monday).low, monday.indexOf('2025-04-07'));
  const ended = B.reading({ ...s, v: days.map((d, i) => (d <= '2026-01-30' ? i : null)) }, days.filter((d) => d >= '2025-03-03'));          // its year begins before the days on the board
  assert.deepEqual([ended.day, ended.low, ended.high], ['2026-01-30', null, null]);
  v[n] = null; v[n - 1] = null;                                              // it has not arrived yet: the comparisons go with its own last day
  const late = B.reading(s, days);
  assert.deepEqual([late.day, late.changes.d, late.changes.w], ['2026-12-21', 1, 5]);
  assert.equal(B.reading({ ...s, v: days.map(() => null), last: '2024-01-02' }, days).value, null);
  const young = { ...s, v: days.map((d, i) => (i > n - 10 ? 5 : null)) };    // a series of two weeks knows no month and no year
  assert.deepEqual(B.reading(young, days).changes, { d: 0, w: 0, m: null, ytd: null, y: null });
});

test('times: a move against the usual one over as many days, nothing for a series that is too short or never moves', () => {
  const days = weekdays('2026-01-01', '2026-12-23');
  const v = days.map((d, i) => 100 + (i % 2)); v[days.length - 1] = v[days.length - 2] + 3;          // one up, one down, and at last three up
  const s = { unit: 'bp', move: 'bp', dec: 0, v }, r = B.reading(s, days);
  near(B.usual(s, days), 1, 0.01);
  near(r.times.d, 3, 0.05);
  near(r.times.w, r.changes.w / Math.sqrt(5), 0.05);
  assert.equal(r.times.y, null);
  assert.equal(B.reading({ ...s, v: v.map((x, i) => (i > days.length - 30 ? x : null)) }, days).times.d, null);
  assert.equal(B.reading({ ...s, v: days.map(() => 77) }, days).times.d, null);
});

test('turned: prices of two contracts are not compared, a new benchmark bond is only marked, and neither counts as usual', () => {
  const days = weekdays('2025-11-19', '2026-12-23'), turn = '2026-12-16', at = days.indexOf(turn);
  const v = days.map((d, i) => 100 + (i % 2) + (i >= at ? 50 : 0)), s = { unit: 'bp', move: 'bp', dec: 0, v };
  const future = B.reading({ ...s, turns: ['월물', ['2026-09-16', turn]] }, days), bond = B.reading({ ...s, turns: ['지표물', ['2026-06-10', turn]] }, days);
  assert.deepEqual([future.turned, future.changes.w, future.changes.m, future.changes.y, future.low], [{ d: false, w: false, m: true, ytd: true, y: true }, v[days.length - 1] - v[at], null, null, null]);
  assert.deepEqual([bond.turned, bond.times.m, bond.low], [{ d: false, w: false, m: true, ytd: true, y: true }, null, 100]);
  near(bond.changes.m, v[days.length - 1] - v[B.indexAt(days, '2026-11-23')]);
  near(B.usual({ ...s, turns: ['월물', [turn]] }, days), 1, 0.01);
  const wild = v.slice(); wild[wild.length - 2] += 9;                              // whether or not the last day is one of these, the move of the day before counts
  assert.equal(B.usual({ ...s, v: wild, turns: ['지표물', [days[days.length - 1]]] }, days), B.usual({ ...s, v: wild }, days));
  const day = days.slice(0, at + 1), first = B.reading({ ...s, v: v.slice(0, at + 1), turns: ['월물', [turn]] }, day);          // the first day of the new contract
  assert.deepEqual([first.turned.d, first.changes.d, first.step, first.times.d], [true, null, null, null]);
});

test('rebase: each line against its last value up to the first day, as in the tables', () => {
  const days = weekdays('2026-12-14', '2026-12-18');
  const one = B.rebase({ days, values: [[70, 77, null, 70, 84], [null, 70, 77, null, 7]], before: [70, 35] });          // the second market was closed on the first day
  assert.deepEqual([one.days, one.values[0][0], one.values[1][0]], [days, 100, null]);
  near(one.values[0][4], 120); near(one.values[1][1], 200); assert.equal(one.values[1][3], null);
});

test('rebase: where a line begins later, all are exactly 100 on the first day they have in common, even if that is the last', () => {
  const days = weekdays('2026-12-14', '2026-12-18');
  for (const x of [70.1, 77.7, 7770.07, 0.77]) {
    const one = B.rebase({ days, values: [[7, 8, 9, 7, x], [null, null, null, null, x * 7.7]], before: [7, null] });
    assert.deepEqual([one.days, one.values], [['2026-12-18'], [[100], [100]]]);
  }
  const two = B.rebase({ days, values: [[70, 77, null, 70, 84], [null, 70, 77, null, 7], []], before: [70, null, null] });
  assert.deepEqual([two.days, two.values[2]], [days.slice(1), []]);          // a series without any value leaves the others alone
  near(two.values[0][3], (100 * 84) / 77); near(two.values[1][1], 110); assert.equal(two.values[1][2], null);
});

test('ticks: round numbers inside the range, with the decimals they need', () => {
  assert.deepEqual(B.ticks(70.21, 70.79, 5), { values: [70.3, 70.4, 70.5, 70.6, 70.7], dec: 1 });
  assert.deepEqual(B.ticks(0, 100, 5), { values: [0, 25, 50, 75, 100], dec: 0 });
  assert.deepEqual(B.ticks(-0.31, 0.31, 5), { values: [-0.2, 0, 0.2], dec: 1 });
  assert.deepEqual(B.ticks(70.02, 70.09, 3), { values: [70.025, 70.05, 70.075], dec: 3 });
  assert.deepEqual(B.ticks(70310, 77870, 4).values, [72000, 74000, 76000]);
});

test('dayTicks: the finer the longer the axis, never closer than asked', () => {
  const text = (days, width) => B.dayTicks(days, width, 44).map((t) => t.text);
  const year = weekdays('2025-12-23', '2026-12-23');
  assert.deepEqual(text(year, 700).slice(0, 3), ['2026', '2월', '3월']);
  assert.deepEqual(text(year, 250), ['2026', '4월', '7월', '10월']);
  assert.deepEqual(text(weekdays('2026-11-23', '2026-12-23'), 400), ['11.30', '12.7', '12.14', '12.21']);
  const weeks = []; for (let d = '2000-01-07'; d <= '2026-12-25'; d = B.daysBefore(d, -7)) weeks.push(d);
  assert.deepEqual(text(weeks, 300), ['2005', '2010', '2015', '2020', '2025']);
  for (const width of [120, 333, 900]) {
    const marks = B.dayTicks(weeks, width, 44);
    marks.slice(1).forEach((t, k) => assert.ok((t.i - marks[k].i) * width / (weeks.length - 1) >= 44));
  }
});

test('path: straight over a holiday, broken over a break, steps hold their level', () => {
  const days = weekdays('2026-10-01', '2026-12-23'), x = (i) => i, y = (k) => k;
  const v = days.map(() => null); v[0] = 1; v[1] = 2; v[3] = 4; v[days.length - 1] = 5;
  assert.equal(B.path(v, days, x, y), `M0.0 1.0L1.0 2.0L3.0 4.0M${days.length - 1}.0 5.0`);
  assert.equal(B.path([1, 1, 2], null, x, y, true), 'M0.0 1.0H1.0V1.0H2.0V2.0');
  assert.equal(B.path([null, null], null, x, y), '');
  assert.equal(B.path([1, 2, 3], days, x, y, false, [days[2]]), 'M0.0 1.0L1.0 2.0M2.0 3.0');          // a day on which it began to mean something else
});

test('spread: end labels keep their order and their distance', () => {
  assert.deepEqual(B.spread([50, 52, 10], 14, 0, 200), [50, 64, 10]);
  assert.deepEqual(B.spread([195, 198], 14, 0, 200), [186, 200]);
});

test('the files: another format is refused, a weekly series is put in its place', () => {
  assert.throws(() => B.verify({ format: B.FORMAT + 1, days: ['2026-12-23'], series: {} }, 'days'), /형식/);
  assert.throws(() => B.verify({ format: B.FORMAT, days: [], series: {} }, 'days'), /비어/);
  assert.deepEqual(B.unfold({ weeks: ['a', 'b', 'c', 'd'], series: { x: { from: 2, v: [1, 2] } } }), { days: ['a', 'b', 'c', 'd'], series: { x: [null, null, 1, 2] } });
});

test('sinceDay: a week, one, three and twelve months, the end of the last quarter and of the last year, a day of one\'s choice', () => {
  const all = (day) => B.SINCE.map((s) => B.sinceDay(s.id, day, '2007-07-06'));
  assert.deepEqual(all('2026-12-24'), ['2026-12-17', '2026-11-24', '2026-09-24', '2025-12-24', '2026-09-30', '2025-12-31', '2007-07-06']);
  assert.deepEqual(all('2027-01-04'), ['2026-12-28', '2026-12-04', '2026-10-04', '2026-01-04', '2026-12-31', '2026-12-31', '2007-07-06']);
  assert.deepEqual(all('2026-03-31').slice(1, 6), ['2026-02-28', '2025-12-31', '2025-03-31', '2025-12-31', '2025-12-31']);
  assert.deepEqual(['2028-04-01', '2028-07-01', '2028-10-31'].map((d) => B.sinceDay('qe', d)), ['2028-03-31', '2028-06-30', '2028-09-30']);
});

/** A day of December 2026. */
const dec = (n) => `2026-12-${`${n}`.padStart(2, '0')}`;

test('curveAt: the last curve up to a day; a tenor some days behind belongs to it, one that has stopped does not', () => {
  const days = weekdays(dec(1), dec(31)), upTo = (day) => days.map((d, i) => (d <= day ? 7 + i : null)), v = (day) => 7 + days.indexOf(day);
  const rows = [upTo(dec(23)), upTo(dec(21)), upTo(dec(10)), days.map((d) => (d > dec(28) ? 70 : null))];
  assert.deepEqual(B.curveAt(rows, days, dec(25)), { day: dec(23), v: [v(dec(23)), v(dec(21)), null, null] });
  assert.deepEqual(B.curveAt(rows, days, dec(13)), { day: dec(11), v: [v(dec(11)), v(dec(11)), v(dec(10)), null] });          // a Sunday
  assert.deepEqual(B.curveAt(rows, days, dec(31)), { day: dec(31), v: [null, null, null, 70] });
  assert.deepEqual(B.curveAt(rows, days, '2026-11-30'), { day: '', v: [null, null, null, null] });
  assert.deepEqual(B.curveAt([rows[2]], days, dec(31)), { day: '', v: [null] });          // three weeks old: no curve any more
  assert.deepEqual(B.lastCurve([rows[2], rows[2]], days), { day: dec(10), v: [v(dec(10)), v(dec(10))] });          // but it is still the newest one of a market that is so late
  assert.deepEqual([B.lastCurve(rows, days).day, B.lastCurve(rows.slice(0, 3), days)], [dec(31), { day: dec(23), v: [v(dec(23)), v(dec(21)), null] }]);
  assert.deepEqual(B.lastCurve([days.map(() => null), []], days), { day: '', v: [null, null] });
});

test('stretch and thin: days with a curve, and as many of them as are asked for, the first and the last among them', () => {
  const days = weekdays(dec(14), dec(18)), rows = [[7, 70, null, 7, 77], [null, 71, null, 8, null], [9, 72, 73, null, 79]];
  assert.deepEqual(B.stretch(rows, days, dec(12), dec(31)), { days: [days[0], days[1], days[3], days[4]], rows: [[7, 70, 7, 77], [null, 71, 8, null], [9, 72, null, 79]] });
  assert.deepEqual(B.stretch(rows, days, days[1], days[3]).days, [days[1], days[3]]);
  assert.deepEqual(B.stretch(rows, days, '2027-01-01', '2027-02-01').days, []);
  assert.deepEqual([B.thin(4, 7), B.thin(71, 8), B.thin(0, 7)], [[0, 1, 2, 3], [0, 10, 20, 30, 40, 50, 60, 70], []]);
  const many = B.thin(7070, 177);
  assert.deepEqual([many.length, many[0], many[176]], [177, 0, 7069]); assert.ok(many.every((k, i) => !i || k > many[i - 1]));
});

test('unroll: the steps are added up; from the first day of the board on its own numbers stand', () => {
  const days = weekdays(dec(14), dec(23)), steps = (s) => ({ days, series: { a: s, unknown: { from: 0, scale: 0, v: [7] } } });
  const daily = { days: days.slice(4), series: { a: [77, null, 78, 79] } };
  assert.deepEqual(B.unroll(steps({ from: 1, scale: 2, v: [777, -7, null, 7, 7, 7, 7] }), daily), { days, series: { a: [null, 7.77, 7.7, null, 77, null, 78, 79] } });
  assert.deepEqual(B.unroll(steps({ from: 5, scale: 1, v: [70, 1, 1] }), daily).series.a, [null, null, null, null, 77, null, 78, 79]);          // begun lately
  const same = B.unroll(steps({ from: 0, scale: 3, v: [70007, 70, 700, -7, 1, 1, 1, 1] }), { days: [dec(24)], series: { a: [7] } });
  assert.deepEqual(same.series.a, [70.007, 70.077, 70.777, 70.77, 70.771, 70.772, 70.773, 70.774, 7]);          // exact: whole numbers are added, then divided once
});

test('the solid: a graph through time from the front, of the curves from the side, a map from above, and never off its sheet', () => {
  const sheet = { width: 700, height: 370, low: 7, high: 77 }, even = (f) => { near(f(0.5) - f(0), f(1) - f(0.5), 1e-6); return f(1) - f(0); };
  const from = (turn, tilt) => { const { spot } = S.look({ ...sheet, turn, tilt }), step = (k) => [even((t) => spot(t, 0.3, 27)[k]), even((m) => spot(0.7, m, 27)[k]), even((v) => spot(0.7, 0.3, 7 + 70 * v)[k])]; return [step(0), step(1)].map((s) => s.map((x) => (Math.abs(x) < 1e-6 ? 0 : Math.sign(x)))); };
  assert.deepEqual(from(0, 0), [[1, 0, 0], [0, 0, -1]]);          // to the right: time; upwards: the yield
  assert.deepEqual(from(90, 0), [[0, 1, 0], [0, 0, -1]]);          // to the right: tenors
  assert.deepEqual(from(0, 90), [[1, 0, 0], [0, -1, 0]]);          // upwards: tenors
  for (let turn = 0; turn < 360; turn += 15) for (let tilt = 0; tilt <= 90; tilt += 15) {
    const { spot, far } = S.look({ ...sheet, turn, tilt }), ends = [0, 1], corners = ends.flatMap((t) => ends.flatMap((m) => [7, 77].map((v) => spot(t, m, v))));
    assert.ok(corners.every(([x, y]) => x >= 0 && x <= 700 && y >= 0 && y <= 370), `${turn} ${tilt}`);
    assert.ok(ends.every((t) => ends.every((m) => spot(far.time, far.term, 7)[2] >= spot(t, m, 7)[2] - 1e-9)), `${turn} ${tilt}: another corner is farther away`);
  }
});

test('the patches: from far to near, over a missing tenor to the next one, none where a day has no neighbour', () => {
  const full = [[7, 7, 7], [7, 7, 7], [7, 7, 7]];
  assert.deepEqual(S.patches(full, 3, { time: 0, term: 1 }), [[0, 1, 2], [0, 0, 1], [1, 1, 2], [1, 0, 1]]);
  assert.deepEqual(S.patches(full, 3, { time: 1, term: 0 }), [[1, 0, 1], [1, 1, 2], [0, 0, 1], [0, 1, 2]]);
  assert.deepEqual(S.patches([[7, 7, 7], [7, null, 7], [7, 7, 7]], 3, { time: 0, term: 0 }), [[0, 0, 2], [1, 0, 2]]);
  assert.deepEqual(S.patches([[7, 7, null], [7, 7, 7]], 3, { time: 0, term: 0 }), [[0, 0, 1]]);
});

test('the painted solid: every yield has its point, words stay on the sheet, colours run one way', () => {
  const said = [], pen = new Proxy({}, { get: (o, k) => (k === 'measureText' ? (t) => ({ width: 7 * t.length }) : k === 'fillText' ? (t, x, y) => said.push([t, x, y]) : k in o ? o[k] : () => {}) });
  const o = { width: 700, height: 370, dark: false, rows: [[7, 17, 27], [17, null, 37], [27, 37, 77]], at: [0, 0.5, 1], terms: ['1y', '2y', '3y'], low: 7, high: 77, levels: [[7, '7'], [42, '42'], [77, '77']], times: [[0.2, '2007'], [0.7, '2008']], ink: {}, font: 'serif' };
  const view = S.paint(pen, { ...o, turn: 32, tilt: 24 });
  assert.deepEqual(view.spots.map((row) => row.map(Boolean)), [[true, true, true], [true, false, true], [true, true, true]]);
  assert.deepEqual(view.spots[1][2], view.spot(1, 0.5, 37)); assert.equal(view.drawn.length, 2);
  assert.deepEqual(said.map((t) => t[0]).sort(), ['1y', '2007', '2008', '2y', '3y', '42', '7', '77']); assert.ok(said.every(([t, x, y]) => x >= 0 && x + 7 * t.length <= 700 && y > 0 && y < 370));
  const light = (c) => c.match(/\d+/g).reduce((a, b) => a + +b, 0), falling = S.shades(false, 77).map(light), rising = S.shades(true, 77).map(light);
  assert.ok(falling.every((x, i) => !i || x < falling[i - 1])); assert.deepEqual(rising, falling.slice().reverse());
  const names = (turn, tilt) => { said.length = 0; S.paint(pen, { ...o, turn, tilt }); return said.filter((t) => /y$/.test(t[0])); };
  const front = names(0, 0), back = names(180, 0);          // where one looks along the tenors: at the right end, beside the yield there
  assert.deepEqual(front.map((t) => t[0]), ['1y', '3y', '2y']); assert.ok(front.every(([, x]) => x > 600)); assert.ok(front[0][2] > front[2][2] && front[2][2] > front[1][2]);
  assert.deepEqual(back.map((t) => t[0]), ['1y', '3y', '2y'].filter((name) => back.some((t) => t[0] === name))); assert.ok(back.length > 1 && back.every(([, x]) => x > 600));
  assert.equal(names(90, 0).length, 3); assert.ok(names(90, 0).some(([, x]) => x < 400));
});

test('under: the patch that is seen at a place answers, with its nearest corner; beside the surface the nearest yield within reach', () => {
  const at = (x, y) => [x, y, 0], view = { spots: [[at(0, 0), at(70, 0), null, at(20, 0), at(90, 0)], [at(0, 70), at(70, 70), null, at(20, 70), at(90, 70)]], drawn: [[0, 0, 1], [3, 0, 1]] };          // the later two days lie over the first two
  const seen = (x, y) => { const p = S.under(view, x, y, 17); return p && p.slice(3); };
  assert.deepEqual([seen(30, 10), seen(10, 60), seen(80, 60), seen(60, 10)], [[3, 0], [0, 1], [4, 1], [4, 0]]);
  assert.deepEqual([seen(100, 0), seen(120, 0), seen(-7, 77)], [[4, 0], null, [0, 1]]);
  view.drawn.reverse(); assert.deepEqual(seen(60, 10), [1, 0]);
  const points = [[7, 7, 'a'], [27, 7, 'b'], [7, 7, 'c']];
  assert.deepEqual([S.nearest(points, 9, 7, 7), S.nearest(points, 17, 7, 7), S.nearest(points, 20, 7, 7)], [points[0], null, points[1]]);
});

console.log(`${passed} tests passed`);
