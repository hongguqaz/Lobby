/* Market Board Facade - Lobby.  Yield curves through time as a solid: days run from left to right, tenors into the depth, yields upwards.
   It knows nothing of the page: numbers in, strokes on a canvas out.  The projection is parallel, so that nothing is made larger by being
   nearer: seen from the front it is an exact graph of the tenors through time, from the side of all curves, from above a map in colour. */
(function (root) {
  'use strict';

  const HALF = [1.5, 0.95, 0.8];                       // half the size of the box: time, tenors, yield
  const PAD = { x: 46, top: 12, bottom: 24 };          // pixels left for the words around it
  /* One hue for the height of a yield, light to dark; on a dark page the other way round, so that low yields recede in both. */
  const BLUES = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
  const has = (x) => x !== null && x !== undefined;

  /** What the eye sees of a point of the box: how far right, how far up, how far away.  Degrees: `turn` about the upright axis, `tilt` above the horizon. */
  function eye(turn, tilt) {
    const a = (turn * Math.PI) / 180, b = (tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = Math.cos(b), t = Math.sin(b);
    return (x, y, z) => { const away = y * c - x * s; return [x * c + y * s, z * k + away * t, away * k - z * t]; };
  }

  /** The view of a box on a sheet of `width` by `height` pixels.  `spot(time, term, yield)`: pixels from the left and from the top, and the
      distance from the eye; time and term count from 0 to 1.  `far`: the sides of the box that turn away from the viewer. */
  function look({ width, height, turn, tilt, low, high }) {
    const to = eye(turn, tilt), ends = [-1, 1], corners = ends.flatMap((i) => ends.flatMap((j) => ends.map((k) => to(i * HALF[0], j * HALF[1], k * HALF[2]))));
    const wide = Math.max(...corners.map((c) => c[0])), tall = Math.max(...corners.map((c) => c[1]));          // the box lies around the middle, so this is half of what it takes
    let across = (width / 2 - PAD.x) / wide, up = (height - PAD.top - PAD.bottom) / 2 / tall;
    across = Math.min(across, up * 1.35); up = Math.min(up, across * 1.35);          // it may fill the sheet, but not be pulled out of shape
    const middle = PAD.top + (height - PAD.top - PAD.bottom) / 2, a = (turn * Math.PI) / 180;
    const spot = (time, term, value) => { const p = to((2 * time - 1) * HALF[0], (2 * term - 1) * HALF[1], ((2 * (value - low)) / (high - low) - 1) * HALF[2]); return [width / 2 + across * p[0], middle - up * p[1], p[2]]; };
    return { spot, far: { time: Math.sin(a) > 0 ? 0 : 1, term: Math.cos(a) > -1e-9 ? 1 : 0 } };
  }

  /** The patches of the surface, those farthest from the viewer first, so that the nearer ones cover them.  Each spans two neighbouring days
      and two tenors that both days have; where a tenor is missing the patch reaches over to the next one.  [day, tenor, next tenor]. */
  function patches(rows, count, far) {
    const out = [];
    for (let n = 0; n < count - 1; n++) {
      const k = far.time ? count - 2 - n : n, both = rows.map((v, j) => (has(v[k]) && has(v[k + 1]) ? j : -1)).filter((j) => j >= 0);
      for (let m = 0; m < both.length - 1; m++) { const j = far.term ? both.length - 2 - m : m; out.push([k, both[j], both[j + 1]]); }
    }
    return out;
  }

  const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  /** Colours from low to high, `n` of them. */
  function shades(dark, n) {
    const steps = (dark ? BLUES.slice().reverse() : BLUES).map(parts);
    return Array.from({ length: n }, (_, i) => { const at = (i / (n - 1)) * (steps.length - 1), k = Math.min(steps.length - 2, Math.floor(at)); return `rgb(${steps[k].map((c, j) => Math.round(c + (steps[k + 1][j] - c) * (at - k))).join(',')})`; });
  }

  /** Draws the box and the surface.  `o`: { width, height, turn, tilt, dark, rows (of each tenor its yields), at (of each day its place between
      0 and 1), terms (names), low, high, levels ([yield, text]), times ([place, text]), ink: { grid, axis, note, line }, font }.  Returns the
      view for `under`: `spots`, where the yields have come to stand (of each tenor, day by day), and `drawn`, the patches as they were painted. */
  function paint(pen, o) {
    const view = look(o), { spot, far } = view, last = o.terms.length - 1, term = (j) => (last ? j / last : 0.5), near = { time: 1 - far.time, term: 1 - far.term };
    const line = (from, to, colour, size) => { pen.beginPath(); pen.moveTo(from[0], from[1]); pen.lineTo(to[0], to[1]); pen.strokeStyle = colour; pen.lineWidth = size; pen.stroke(); };
    pen.lineJoin = pen.lineCap = 'round';

    // floor and back walls
    o.times.forEach(([t]) => { line(spot(t, 0, o.low), spot(t, 1, o.low), o.ink.grid, 1); });
    o.terms.forEach((_, j) => line(spot(0, term(j), o.low), spot(1, term(j), o.low), o.ink.grid, 1));
    o.levels.forEach(([v]) => { line(spot(0, far.term, v), spot(1, far.term, v), o.ink.grid, 1); line(spot(far.time, 0, v), spot(far.time, 1, v), o.ink.grid, 1); });
    [[far.time, near.term], [far.time, far.term], [near.time, far.term]].forEach(([t, m]) => line(spot(t, m, o.low), spot(t, m, o.high), o.ink.grid, 1));
    line(spot(0, near.term, o.low), spot(1, near.term, o.low), o.ink.axis, 1);
    line(spot(near.time, 0, o.low), spot(near.time, 1, o.low), o.ink.axis, 1);

    // the surface
    const colours = shades(o.dark, 64), tint = (v) => colours[Math.max(0, Math.min(63, Math.round((63 * (v - o.low)) / (o.high - o.low))))];
    const spots = o.rows.map((v, j) => v.map((x, k) => (has(x) ? spot(o.at[k], term(j), x) : null)));
    const drawn = patches(o.rows, o.at.length, far), marked = new Set(o.times.map(([t]) => o.at.reduce((best, a, k) => (Math.abs(a - t) < Math.abs(o.at[best] - t) ? k : best), 0)));
    drawn.forEach(([k, i, j]) => {
      const a = spots[i][k], b = spots[i][k + 1], c = spots[j][k + 1], d = spots[j][k];
      pen.beginPath(); pen.moveTo(a[0], a[1]); pen.lineTo(b[0], b[1]); pen.lineTo(c[0], c[1]); pen.lineTo(d[0], d[1]); pen.closePath();
      pen.fillStyle = pen.strokeStyle = tint((o.rows[i][k] + o.rows[i][k + 1] + o.rows[j][k] + o.rows[j][k + 1]) / 4);
      pen.fill(); pen.lineWidth = 1; pen.stroke();          // the stroke closes the seam between two patches
      line(a, b, o.ink.line, 0.8); line(d, c, o.ink.line, 0.8);
      if (marked.has(k)) line(a, d, o.ink.line, 1.2);
      if (marked.has(k + 1)) line(b, c, o.ink.line, 1.2);
    });

    // words: yields first, then tenors from the longest, then days from the latest; one that has no room is left out
    const taken = [];
    pen.font = `11px ${o.font}`; pen.fillStyle = o.ink.note; pen.textBaseline = 'middle';
    const write = (text, x, y, align) => {
      const w = pen.measureText(text).width, left = Math.max(1, Math.min(o.width - w - 1, align === 'center' ? x - w / 2 : align === 'right' ? x - w : x)), box = [left - 3, y - 6, left + w + 3, y + 6];
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return;
      taken.push(box); pen.textAlign = 'left'; pen.fillText(text, left, y);
    };
    const along = (place, marks) => {                  // an edge of the box: below it where it lies flat, beside it where it climbs, not at all where one looks along it
      const [ax, ay] = place(0), [bx, by] = place(1), dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
      if (Math.hypot(dx, dy) < 40) return;
      const flat = dx > 2 * dy, right = (ax + bx) / 2 > o.width / 2;
      marks.forEach(([t, text]) => { const [x, y] = place(t); if (flat) write(text, x, y + 13, 'center'); else write(text, x + (right ? 7 : -7), y + (dy > 0 ? 7 * Math.min(1, dx / dy) : 0), right ? 'left' : 'right'); });
    };
    const foot = spot(far.time, near.term, o.low), head = spot(far.time, near.term, o.high), other = spot(near.time, far.term, o.low), side = foot[0] <= other[0] ? [far.time, near.term] : [near.time, far.term];
    if (Math.abs(head[1] - foot[1]) > 40) o.levels.forEach(([v, text]) => { const [x, y] = spot(side[0], side[1], v); write(text, x - 7, y, 'right'); });
    along((m) => spot(near.time, m, o.low), o.terms.map((name, j) => [term(j), name]).reverse());
    along((t) => spot(t, near.term, o.low), o.times.slice().reverse());
    // where one looks along the tenors each is named at the right end, beside its yield there: the shortest and the longest first
    const [ax, ay] = spot(near.time, 0, o.low), [bx, by] = spot(near.time, 1, o.low), end = spot(1, 0, o.low)[0] > spot(0, 0, o.low)[0] ? o.at.length - 1 : 0;
    if (Math.hypot(bx - ax, by - ay) < 40) [0, last, ...o.terms.keys()].forEach((j, n, all) => { const p = all.indexOf(j) === n && spots[j][end]; if (p) write(o.terms[j], p[0] + 8, p[1], 'left'); });

    return Object.assign(view, { term, spots, drawn });
  }

  /** One curve on top of the picture, with a rim in the colour of the page so that it stands out from the surface. */
  function curve(pen, view, time, values, colour, rim, size) {
    const at = values.map((v, j) => (has(v) ? view.spot(time, view.term(j), v) : null)).filter(Boolean);
    const run = (c, w) => { pen.beginPath(); at.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.strokeStyle = c; pen.lineWidth = w; pen.stroke(); };
    pen.lineJoin = pen.lineCap = 'round';
    run(rim, size + 2.5); run(colour, size);
    at.forEach(([x, y]) => { pen.beginPath(); pen.arc(x, y, size + 1, 0, 7); pen.fillStyle = colour; pen.fill(); pen.strokeStyle = rim; pen.lineWidth = 1.2; pen.stroke(); });
  }

  /** The nearest of these points ([x, y, ...]) within reach, of two as near the first; null if there is none. */
  function nearest(points, x, y, reach) {
    let best = null, least = Infinity;
    points.forEach((p) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d <= reach && d < least) { least = d; best = p; } });
    return best;
  }
  /** Whether a place lies in a patch with these corners. */
  const within = (corners, x, y) => corners.reduce((odd, [ax, ay], i) => { const [bx, by] = corners[(i + 3) % 4]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);

  /** The yield that is seen at a place of the picture, as [x, y, distance, day, tenor]: a corner of the patch that was painted there last.
      Beside the surface it is the nearest yield within reach; null if there is none. */
  function under(view, x, y, reach) {
    const yields = (list) => list.filter(([j, k]) => view.spots[j][k]).map(([j, k]) => [...view.spots[j][k], k, j]);
    for (let n = view.drawn.length - 1; n >= 0; n--) {
      const [k, i, j] = view.drawn[n], corners = [[i, k], [i, k + 1], [j, k + 1], [j, k]];
      if (within(corners.map(([m, d]) => view.spots[m][d]), x, y)) return nearest(yields(corners), x, y, Infinity);
    }
    return nearest(yields(view.spots.flatMap((row, j) => row.map((_, k) => [j, k]))), x, y, reach);
  }

  const api = { eye, look, patches, shades, paint, curve, nearest, under };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MarketSurface = api;
})(typeof window !== 'undefined' ? window : null);
