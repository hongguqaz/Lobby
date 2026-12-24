/* The Fin Lab analyst: Felicia Yasmin Claude, FixC's analyst ("Fixy" to friends).
   assets/analyst.jpg is her resting pose and assets/analyst-mid.jpg the attentive pose she
   keeps while a conversation is open. Video clips (assets/clips/: greet, ack, work, bye,
   and optionally request) carry her voice: she says hello and waves when clicked, answers
   "yes, understood" to a question, turns to the screen to look something up, takes an
   order for a report, and says goodbye when the visitor leaves or falls silent.
   tools/prepare_clips.py fits the clips to the photographs' framing and exposure and writes
   each clip's first and last frame as a pose (assets/frames/<clip>-in.jpg, <clip>-out.jpg);
   tools/morph_frames.py builds in-between strips between every pose the page moves between
   (assets/frames/morph/, manifest.js).

   So a clip never "starts": the canvas morphs from her current pose into the clip's first
   frame, the clip plays on top, and the canvas takes over again from its last frame and
   morphs on to the next pose. Between clips she blinks and glances at a human pace. If the
   clips cannot play, the keyframe gestures (wave, point, talk, listen) stand in; without
   the strips the poses crossfade; without the frames she still tilts toward the pointer,
   breathes and nods. Lines live in LINES.

   The chips under her are grouped: the boards (she says yes and walks you to FixC report
   or FixC Daily Picks; for prices she points to the Market Board at the gate), orders for
   FixC (she takes the order; the instruction is copied and a button opens the FixC project
   on claude.ai, whose address is asked once and kept in this browser), and the house. */
(function () {
  'use strict';
  var LINES = {
    en: {
      name: 'Felicia Yasmin Claude (Fixy)',
      greet: ['Welcome to the Fin Lab. I am Felicia Yasmin Claude, the analyst of the FixC project; Fixy is fine once we are on friendly terms. The weekly and daily reports are on the board.',
              'Good to see you. Felicia, FixC\'s analyst. Today\'s daily and the picked documents are posted; where shall we start?'],
      what: 'This is FixC\'s workroom. The weekly and daily reports I write go to the FixC report board, and the originals each daily singles out to read in full go to FixC Daily Picks. Both boards read the private repository directly, so they ask for a token once.',
      board: 'The Market Board at the gate shows where the markets closed: rates, credit, swaps, currencies and equities, from the private market database. It reads the repository directly like our boards, with the same token.',
      rooms: 'Across the hall is the Legal Quarter. Maiden Hall is upstairs over the door, the Library is in the tower above us, and the Garden is outside.',
      prices: 'The closing prices are on the Market Board at the gate, renewed every day. The ticker above is still only a placeholder.',
      react: ['Yes?', 'I am listening.', 'Careful, the coffee is hot.', 'Today\'s daily is on the board.', 'Shall I walk you to the boards?'],
      back: ['Welcome back. What next?', 'Back already? Shall we look at something else?'],
      groups: { boards: 'Boards', fixc: 'For FixC', about: 'The house' },
      chips: { report: 'Today\'s report, please', picks: 'Show me today\'s picks', prices: 'Market prices today?',
               daily: 'A daily report, please', weekly: 'A weekly report, please', url: 'Project address',
               what: 'What is this room?', board: 'And the Market Board?', rooms: 'The other rooms', bye: 'That is all, thank you', go: 'Take me to the board →',
               open: 'Open the FixC project ↗', openTitle: 'Opens claude.ai in a new tab' },
      wait: 'One moment, let me finish.',
      fixc: { daily: 'Daily report, please.', weekly: 'Weekly report, please.',
              copied: 'Noted. I copied the order "%s" for you: open the FixC project with the button below and paste it there. The report shows up on the board as soon as FixC pushes it.',
              nocopy: 'Noted. Open the FixC project with the button below and write: "%s". The report shows up on the board as soon as FixC pushes it.',
              askUrl: 'Paste the address of the FixC project on claude.ai, for example https://claude.ai/project/... (kept in this browser only):',
              saved: 'Address saved. Press the button once more and the FixC project opens in a new tab.',
              badUrl: 'That does not look like a claude.ai project address. Open the project on claude.ai and copy the address from the address bar.' },
      hint: 'Click me and I will say hello.',
      clips: { greet: 'Hello!', ack: 'Yes, understood.', work: '(She turns to the screen to look it up.)', bye: 'See you again.',
               request: '— That report by tomorrow, please.\n— Yes, understood.' }
    },
    ko: {
      name: '펠리시아 야스민 클로드 (픽시)',
      greet: ['핀랩에 오신 것을 환영합니다. FixC 프로젝트의 금융시장 분석을 맡고 있는 펠리시아 야스민 클로드예요. 친해지면 픽시라고 불러 주셔도 돼요. 위클리와 데일리는 게시판에 올려 두었어요.',
              '반갑습니다, 펠리시아예요. 오늘 데일리와 선별 자료는 게시판에 올라가 있어요. 무엇부터 보여 드릴까요?'],
      what: '이 방은 FixC의 작업실이에요. 제가 쓰는 위클리·데일리 보고서는 FixC report 게시판에, 그날 끝까지 읽을 만한 원문 자료는 FixC Daily Picks 게시판에 올라가요. 두 게시판은 비공개 저장소를 바로 읽기 때문에 토큰을 한 번 물어봐요.',
      board: '정문의 Market Board는 금리, 신용, 스왑, 환율, 주식이 어디서 마감했는지 보여 드려요. 비공개 시장 DB를 우리 게시판처럼 바로 읽고, 토큰도 같은 것을 써요.',
      rooms: '복도 건너편은 Legal Quarter, 정문 위층은 Maiden Hall, 우리 위 탑은 Library, 밖은 Garden입니다.',
      prices: '마감 가격은 정문의 Market Board에 매일 올라가요. 위의 티커는 아직 자리만 잡아 둔 상태예요.',
      react: ['네?', '듣고 있어요.', '커피 조심하세요, 뜨거워요.', '오늘 데일리는 올려 두었어요.', '게시판으로 안내해 드릴까요?'],
      back: ['다녀오셨어요? 다음은 무엇을 볼까요?', '벌써 돌아오셨네요. 다른 것도 보여 드릴까요?'],
      groups: { boards: '게시판', fixc: 'FixC에게', about: '안내' },
      chips: { report: '오늘 분석보고서 제출해 줘', picks: '오늘 선별자료 보고 싶어', prices: '오늘 시장가격은?',
               daily: 'Daily 리포트 부탁해', weekly: 'Weekly 리포트 부탁해', url: '프로젝트 주소',
               what: '이 방은 무엇인가요?', board: 'Market Board는요?', rooms: '다른 방들', bye: '그럼 이만', go: 'Market Board로 →',
               open: 'FixC 프로젝트 열기 ↗', openTitle: 'claude.ai가 새 탭으로 열려요' },
      wait: '잠시만요, 하던 말 마저 할게요.',
      fixc: { daily: 'Daily 리포트 부탁해.', weekly: 'Weekly 리포트 부탁해.',
              copied: '네. 지시문을 복사해 두었어요: "%s". 아래 버튼으로 FixC 프로젝트를 열고 붙여 넣어 주세요. FixC가 올리는 대로 게시판에 바로 보여요.',
              nocopy: '네. 아래 버튼으로 FixC 프로젝트를 열고 이렇게 적어 주세요: "%s". FixC가 올리는 대로 게시판에 바로 보여요.',
              askUrl: 'claude.ai의 FixC 프로젝트 주소를 붙여 넣어 주세요. 예: https://claude.ai/project/... (이 브라우저에만 저장합니다):',
              saved: '주소를 저장했어요. 버튼을 한 번 더 누르면 FixC 프로젝트가 새 탭으로 열려요.',
              badUrl: 'claude.ai 프로젝트 주소 같지 않아요. claude.ai에서 프로젝트를 연 뒤 주소창의 주소를 복사해 주세요.' },
      hint: '저를 클릭하면 인사할게요.',
      clips: { greet: '안녕하세요?', ack: '네, 알겠습니다.', work: '(화면을 보며 자료를 찾습니다.)', bye: '또 봐요.',
               request: '— 그 보고서 내일까지 부탁해.\n— 네, 알겠습니다.' }
    }
  };
  var FRAME_IDS = ['look', 'talk', 'wave', 'point', 'blink', 'listen', 'wave-mid', 'point-mid'];
  var CLIPS = (window.LOBBY_CLIPS && window.LOBBY_CLIPS.clips) || {};   // written by tools/prepare_clips.py
  var CLIP_NAMES = Object.keys(CLIPS);
  var FRAME_DIR = 'assets/frames/';
  var MID_SRC = 'assets/analyst-mid.jpg';
  var MORPH_DIR = FRAME_DIR + 'morph/';
  var MANIFEST = window.LOBBY_MORPH || null;        // written by tools/morph_frames.py

  var figure = document.getElementById('figure');
  var tilt = document.getElementById('figure-tilt');
  var bubbleText = document.getElementById('bubble-text');
  var chips = document.getElementById('chips');
  var nameEl = document.getElementById('fig-name');
  var soundBtn = document.getElementById('fig-sound');
  if (!figure || !tilt || !bubbleText) return;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var lang = 'en';
  try { lang = localStorage.getItem('lobby-lang') || ((navigator.language || '').slice(0, 2) === 'ko' ? 'ko' : 'en'); } catch (e) { /* ignore */ }
  if (!LINES[lang]) lang = 'en';

  // ---------------------------------------------------------------- poses
  var baseImg = figure.querySelector('.figure-photo.base');
  var frames = { base: baseImg };                       // id -> Image, only those that exist
  var layers = Array.prototype.slice.call(figure.querySelectorAll('.figure-photo.frame'));
  var canvas = figure.querySelector('canvas.morph');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var canvasMode = !!(ctx && MANIFEST && MANIFEST.pairs && !reduced);
  var active = -1;
  var pose = 'base';                                    // where she is when nothing is playing
  var hovering = false, talking = false;
  var holdTimer = null, talkTimer = null, idleTimer = null, waveTimer = null, leaveTimer = null;

  function has(id) { return id === 'base' || !!frames[id]; }
  function ready(id) { var im = frames[id]; return !!im && im.complete && im.naturalWidth > 0; }

  // Fallback display: two crossfading <img> layers over the portrait.
  function setStatic(id) {
    if (id === 'base' || !has(id)) { layers.forEach(function (l) { l.classList.remove('on'); }); return; }
    var next = (active + 1) % layers.length;
    var layer = layers[next];
    layer.src = frames[id].src;
    layer.classList.add('on');
    layers.forEach(function (l, i) { if (i !== next) l.classList.remove('on'); });
    active = next;
  }

  // ---------------------------------------------------------------- canvas
  function fitCanvas() {
    if (!canvasMode) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(tilt.offsetWidth * dpr)), h = Math.max(1, Math.round(tilt.offsetHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!anim) drawPose(pose, 1);
  }
  function drawPose(id, alpha) {
    var im = frames[id] || baseImg;
    if (!im || !im.complete || !im.naturalWidth) return;
    ctx.globalAlpha = alpha; ctx.drawImage(im, 0, 0, canvas.width, canvas.height); ctx.globalAlpha = 1;
  }
  function drawStrip(s, i, alpha) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(s.img, i * MANIFEST.width, 0, MANIFEST.width, MANIFEST.height, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }
  var strips = {};                                      // 'a-b' -> { img, ready, waiting }
  function stripFor(a, b) {
    if (!MANIFEST || !MANIFEST.pairs) return null;
    if (MANIFEST.pairs.indexOf(a + '-' + b) >= 0) return { key: a + '-' + b, reverse: false };
    if (MANIFEST.pairs.indexOf(b + '-' + a) >= 0) return { key: b + '-' + a, reverse: true };
    return null;
  }
  function loadStrip(key, then) {
    var s = strips[key];
    if (!s) {
      var img = new Image();
      s = strips[key] = { img: img, ready: false, waiting: [] };
      img.onload = function () { s.ready = true; s.waiting.forEach(function (f) { f(); }); s.waiting = []; };
      img.src = MORPH_DIR + key + '.webp';
    }
    if (then) { if (s.ready) then(); else s.waiting.push(then); }
    return s;
  }
  function preloadStrips() {
    if (!canvasMode) return;
    var order = ['base-greet-in', 'greet-out-mid', 'mid-blink', 'base-mid', 'mid-ack-in', 'ack-out-work-in', 'work-out-mid', 'mid-bye-in', 'bye-out-base',
                 'look-blink', 'base-look', 'base-blink', 'look-talk', 'look-wave', 'base-wave', 'look-point', 'base-point', 'look-listen', 'base-listen'];
    var queue = order.filter(function (k) { return MANIFEST.pairs.indexOf(k) >= 0; })
      .concat(MANIFEST.pairs.filter(function (k) { return order.indexOf(k) < 0; }));
    (function next() { var k = queue.shift(); if (k) loadStrip(k, next); })();
  }

  /* A track runs from pose a (position 0) to pose b (position K+1) through the K strip
     frames. drawAt blends the two nearest sources, so any position is a picture. */
  function makeTrack(a, b) {
    var s = stripFor(a, b);
    var st = s ? loadStrip(s.key) : null;
    return { a: a, b: b, s: s, st: st, K: MANIFEST.frames, usable: !!(st && st.ready && ready(a === 'base' ? 'base' : a) && ready(b === 'base' ? 'base' : b)) };
  }
  function drawSource(track, j, alpha) {
    if (j <= 0) drawPose(track.a, alpha);
    else if (j >= track.K + 1) drawPose(track.b, alpha);
    else drawStrip(track.st, track.s.reverse ? track.K - j : j - 1, alpha);
  }
  function drawAt(track, f) {
    var end = track.K + 1;
    f = Math.max(0, Math.min(end, f));
    var lo = Math.floor(f), frac = f - lo;
    drawSource(track, lo, 1);
    if (frac > 0.02 && lo < end) drawSource(track, lo + 1, frac);
  }

  // ---------------------------------------------------------------- easing and the animator
  var EASE = {
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    in_: function (t) { return t * t * t; },
    inQ: function (t) { return t * t; },
    outQ: function (t) { return 1 - (1 - t) * (1 - t); },
    sine: function (t) { return -(Math.cos(Math.PI * t) - 1) / 2; },
    linear: function (t) { return t; }
  };
  var anim = null, pending = null, lastTrack = null;
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  /* Run position from f0 to f1 on a track over ms milliseconds. */
  function runRange(track, f0, f1, ms, ease, then) {
    var t0 = now();
    anim = { cancel: false };
    var me = anim;
    (function frame() {
      if (me.cancel) return;
      var p = Math.min(1, (now() - t0) / Math.max(1, ms));
      drawAt(track, f0 + (f1 - f0) * (ease || EASE.inOut)(p));
      if (p < 1) { requestAnimationFrame(frame); return; }
      anim = null;
      if (then) then();
      flush();
    })();
  }
  function cancelAnim() { if (anim) { anim.cancel = true; anim = null; } pending = null; }
  function flush() { if (pending && !anim) { var p = pending; pending = null; goTo(p.id, p.ms, p.ease, p.then); } }

  /* A raised hand passes through its mid-rise keyframe when that exists (manifest.via), so
     the move is two legs: accelerating into the first, easing out of the second. Returns the
     list of poses to visit. */
  function route(from, to) {
    var via = (MANIFEST && MANIFEST.via) || {};
    var mid = via[to];
    if (mid && has(mid) && from !== mid && stripFor(from, mid) && stripFor(mid, to)) return [mid, to];
    mid = via[from];
    if (mid && has(mid) && to !== mid && stripFor(from, mid) && stripFor(mid, to)) return [mid, to];
    return [to];
  }
  /* Move from the current pose to `id` over `ms` milliseconds. Uses the strip between them
     when it is loaded, a canvas crossfade otherwise; the layer fallback outside canvas mode. */
  function goTo(id, ms, ease, then) {
    if (!has(id)) id = 'base';
    if (id === pose && !anim) { if (then) then(); return; }
    if (anim) { pending = { id: id, ms: ms, ease: ease, then: then }; return; }
    if (!canvasMode) { setStatic(id); pose = id; if (then) then(); return; }
    var legs = route(pose, id);
    if (legs.length === 2) {
      var total = ms || 800;
      leg(legs[0], total * 0.55, EASE.inQ, function () { leg(legs[1], total * 0.45, EASE.outQ, then); });
      return;
    }
    leg(id, ms, ease, then);
  }
  function leg(id, ms, ease, then) {
    var track = makeTrack(pose, id);
    var from = pose;
    pose = id;
    if (track.usable) {
      lastTrack = track;
      runRange(track, 0, track.K + 1, ms || 600, ease, then);
    } else {
      // plain dissolve between the two photographs
      lastTrack = null;
      var t0 = now(); anim = { cancel: false }; var me = anim;
      (function frame() {
        if (me.cancel) return;
        var p = Math.min(1, (now() - t0) / Math.max(1, ms || 400));
        drawPose(from, 1); drawPose(id, EASE.sine(p));
        if (p < 1) { requestAnimationFrame(frame); return; }
        anim = null; if (then) then(); flush();
      })();
    }
  }
  /* From the current pose part-way along the strip toward `id` and back: a syllable, a nod
     of the head. `depth` is 0..1 of the way there. */
  function playPartial(id, depth, msOut, msBack, then) {
    if (!canvasMode || anim) { if (then) then(); return; }
    var track = makeTrack(pose, id);
    if (!track.usable) { if (then) then(); return; }
    var target = Math.max(1, Math.min(track.K + 1, depth * (track.K + 1)));
    runRange(track, 0, target, msOut, EASE.out, function () {
      runRange(track, target, 0, msBack, EASE.inOut, then);
    });
  }
  /* A small wave of the raised hand: dip along the last part of the track and back. */
  function waveHand(times, then) {
    var track = lastTrack;
    if (!canvasMode || !track || track.b !== pose || anim) { if (then) then(); return; }
    var end = track.K + 1, dip = end - 1.2, n = 0;
    (function once() {
      runRange(track, end, dip, 190, EASE.sine, function () {
        runRange(track, dip, end, 210, EASE.sine, function () { if (++n < times) once(); else if (then) then(); });
      });
    })();
  }
  function restingPose() { return mode === 'engaged' ? 'mid' : (hovering ? 'look' : 'base'); }
  function blink(then) {
    if (!has('blink')) { if (then) then(); return; }
    goTo('blink', 120, EASE.in_, function () {
      holdTimer = setTimeout(function () { goTo(restingPose(), 190, EASE.out, then); }, 60);
    });
  }
  function preloadFrames() {
    var wanted = FRAME_IDS.map(function (id) { return [id, FRAME_DIR + id + '.jpg']; });
    wanted.push(['mid', MID_SRC]);
    CLIP_NAMES.forEach(function (c) { wanted.push([c + '-in', FRAME_DIR + c + '-in.jpg'], [c + '-out', FRAME_DIR + c + '-out.jpg']); });
    var left = wanted.length;
    wanted.forEach(function (pair) {
      var img = new Image();
      img.onload = function () { frames[pair[0]] = img; if (--left <= 0) scheduleIdle(); };
      img.onerror = function () { if (--left <= 0) scheduleIdle(); };
      img.src = pair[1];
    });
  }

  // ---------------------------------------------------------------- idling
  function scheduleIdle() {
    if (reduced) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(idle, 3500 + Math.random() * 4500);
  }
  function idle() {
    if (busy || talking || anim) { scheduleIdle(); return; }
    if (mode === 'engaged' && pose === 'mid') {
      var q = Math.random();
      var quietFor = now() - lastTouch;
      if (q < 0.22 && quietFor > 12000 && clipMode && variants('work').length) {
        var w = pickVariant('work');
        var v = videos[w];
        if (v && v.readyState >= 3) {
          busy = true; caption(LINES[lang].clips.work);
          playClip(w, function () { goTo('mid', 650, EASE.inOut, function () { busy = false; queueNext(); }); });
          scheduleIdle(); return;
        }
      }
      if (q < 0.75) blink();
      else if (has('listen') && stripFor('mid', 'listen')) playPartial('listen', 0.25 + Math.random() * 0.25, 900, 1100);
    } else if (!hovering && pose === 'base') {
      var r = Math.random();
      if (r < 0.5) blink();
      else if (r < 0.78 && has('look')) {
        goTo('look', 700, EASE.inOut, function () {
          holdTimer = setTimeout(function () { if (!talking && !hovering && !busy) goTo('base', 850, EASE.inOut); }, 1400 + Math.random() * 1200);
        });
      } else if (has('listen')) playPartial('listen', 0.3 + Math.random() * 0.3, 900, 1100);
    }
    scheduleIdle();
  }

  // ---------------------------------------------------------------- speech
  var typing = null;
  function talkLoop() {
    if (!talking) return;
    if (!canvasMode) {
      var open = pose !== 'talk' && has('talk');
      setStatic(open ? 'talk' : 'look'); pose = open ? 'talk' : 'look';
      talkTimer = setTimeout(talkLoop, 150 + Math.random() * 130);
      return;
    }
    if (pose !== 'look') { goTo('look', 500, EASE.inOut, talkLoop); return; }
    var depth = 0.45 + Math.random() * 0.55;                   // how far the mouth opens
    playPartial('talk', depth, 90 + Math.random() * 60, 120 + Math.random() * 70, function () {
      talkTimer = setTimeout(talkLoop, 40 + Math.random() * 150);
    });
  }
  function startTalking() {
    talking = true;
    figure.classList.add('talking');
    clearTimeout(talkTimer);
    if (has('talk')) talkLoop();
  }
  function stopTalking() {
    talking = false;
    figure.classList.remove('talking');
    clearTimeout(talkTimer);
    var settle = function () {
      clearTimeout(holdTimer);
      holdTimer = setTimeout(function () { goTo(restingPose(), 850, EASE.inOut); }, 1500);
    };
    if (anim) pending = { id: 'look', ms: 300, ease: EASE.out, then: settle }; else goTo('look', 300, EASE.out, settle);
  }
  var sayCurrent = 0;    // the say() whose deferred callbacks may still speak; captions bump it
  function say(text, gesture) {
    if (busy) return;
    var me = ++sayCurrent;
    if (typing) { clearInterval(typing); typing = null; }
    clearTimeout(talkTimer); clearTimeout(holdTimer); talking = false; figure.classList.remove('talking');
    bubbleText.textContent = '';
    if (reduced) { bubbleText.textContent = text; if (gesture && has(gesture)) { setStatic(gesture); pose = gesture; } return; }
    var i = 0;
    var type = function () {
      if (me !== sayCurrent) return;
      typing = setInterval(function () {
        i++;
        bubbleText.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typing); typing = null; stopTalking(); }
      }, 22);
    };
    if (gesture === 'wave' && has('wave')) {
      // hand up, a couple of waves, then it comes down as she starts to speak
      goTo('wave', 800, EASE.inOut, function () {
        waveHand(2, function () {
          holdTimer = setTimeout(function () { if (me !== sayCurrent) return; startTalking(); type(); }, 250);
        });
      });
    } else if (gesture && has(gesture)) {
      // point or listen: she takes the pose, begins speaking, and lets it go a moment later
      goTo(gesture, 850, EASE.inOut, function () {
        if (me !== sayCurrent) return;
        type();
        holdTimer = setTimeout(startTalking, 1300);
      });
    } else {
      startTalking(); type();
    }
  }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function wave() {
    figure.classList.remove('waving'); void figure.offsetWidth; figure.classList.add('waving');
    clearTimeout(waveTimer);
    waveTimer = setTimeout(function () { figure.classList.remove('waving'); }, 1300);
  }
  function chipButton(text, cls, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = text; if (cls) b.className = cls;
    b.addEventListener('click', onClick);
    return b;
  }
  function chipLink(text, href, cls, onClick) {
    var a = document.createElement('a');
    a.href = href; a.textContent = text; if (cls) a.className = cls;
    if (onClick) a.addEventListener('click', onClick);
    return a;
  }
  function groupLabel(text) { var s = document.createElement('span'); s.className = 'group'; s.textContent = text; return s; }
  function modified(e) { return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey; }
  /* A chip pressed while a clip is running: say so instead of swallowing the click. */
  function whenFree(fn) {
    if (clipMode && busy) { if (!typing) caption(LINES[lang].wait); return; }
    fn();
  }
  function renderChips() {
    var L = LINES[lang];
    chips.replaceChildren();
    // the boards: she says yes and walks you there; while she is busy, or with a modifier
    // key, the links behave as plain links
    chips.appendChild(groupLabel(L.groups.boards));
    [['report', 'reports/'], ['picks', 'picks/']].forEach(function (pair) {
      var a = chipLink(L.chips[pair[0]], pair[1], null, null);
      a.addEventListener('click', function (e) {
        if (modified(e)) return;
        if (clipMode && busy) { clearNav(); markReturn(); return; }   // a plain link while she is busy
        e.preventDefault(); goWithClip(a.href);
      });
      chips.appendChild(a);
    });
    chips.appendChild(chipButton(L.chips.prices, null, function () { whenFree(function () { touch(); if (clipMode) answerWithClips(L.prices); else say(L.prices, 'point'); }); }));
    // orders for FixC: she takes the order, the visitor hands it to the project
    chips.appendChild(groupLabel(L.groups.fixc));
    ['daily', 'weekly'].forEach(function (kind) {
      chips.appendChild(chipButton(L.chips[kind], null, function () { whenFree(function () { requestFixC(kind); }); }));
    });
    chips.appendChild(chipButton(L.chips.url, 'minor', function () { touch(); var before = fixcUrl(); var u = setFixcUrl(true); if (u && u !== before && pendingOrder) { offerOpen({ quiet: true }); caption(L.fixc.saved); } }));
    if (pendingOrder) chips.insertBefore(openChip(), chips.querySelector('button.minor'));
    // the house
    chips.appendChild(groupLabel(L.groups.about));
    [['what', null], ['board', 'point'], ['rooms', 'listen']].forEach(function (pair) {
      chips.appendChild(chipButton(L.chips[pair[0]], null, function () { whenFree(function () { touch(); if (clipMode) answerWithClips(L[pair[0]]); else say(L[pair[0]], pair[1]); }); }));
    });
    if (clipMode) {
      chips.appendChild(chipButton(L.chips.bye, 'bye', function () { whenFree(function () { if (mode === 'engaged') leave(); else caption(L.clips.bye); }); }));
    }
    var a = chipLink(L.chips.go, '../market-board-facade/', null, null);
    a.addEventListener('click', function (e) {
      if (modified(e)) return;
      if (!clipMode || mode !== 'engaged' || busy) { clearNav(); markReturn(); return; }   // a plain link, and the last click wins
      e.preventDefault();
      var href = a.href;
      clearNav(); navigating = true;
      leave(function () { navigate(href); });
      navTimers.push(setTimeout(function () { navigate(href); }, 4500));
    });
    chips.appendChild(a);
    nameEl.textContent = L.name;
  }
  /* Leaving the page. One navigation at a time: a later request clears the timers of an
     earlier one, and the sequence state is reset first so that a page restored from the
     back/forward cache (the Back button) finds her free, not frozen mid-sentence. */
  var navTimers = [], navigating = false;
  function clearNav() { navTimers.forEach(clearTimeout); navTimers = []; navigating = false; }
  var RETURN_KEY = 'lobby-fin-lab:return';
  function markReturn() { try { sessionStorage.setItem(RETURN_KEY, String(Date.now())); } catch (e) { /* ignore */ } }
  function navigate(href) {
    clearNav();
    busy = false; clearTimeout(quietTimer); clearTimeout(idleTimer);
    markReturn();
    window.location.href = href;
  }
  /* True when this load is the visitor coming back (Back button) from a page she walked them to. */
  function cameBack() {
    var mark = 0, type = '';
    try { mark = +sessionStorage.getItem(RETURN_KEY) || 0; sessionStorage.removeItem(RETURN_KEY); } catch (e) { /* ignore */ }
    try { var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; type = nav ? nav.type : ''; } catch (e) { /* ignore */ }
    return !!mark && type === 'back_forward' && Date.now() - mark < 1800000;
  }
  /* The page restored from the back/forward cache (the Back button from a board): whatever
     was running is dropped, and she is at her desk, attentive, ready for the next request. */
  function resetAfterReturn() {
    clearNav();
    busy = false; pendingOrder = null;
    clearTimeout(holdTimer); clearTimeout(talkTimer); clearTimeout(idleTimer); clearTimeout(quietTimer); clearTimeout(leaveTimer);
    if (typing) { clearInterval(typing); typing = null; }
    talking = false; figure.classList.remove('talking');
    Object.keys(videos).forEach(function (k) { var v = videos[k]; v.classList.remove('on'); try { v.pause(); } catch (e) { /* ignore */ } });
    if (anim) { anim.cancel = true; anim = null; } pending = null;
    renderChips();
    if (clipMode) {
      mode = 'engaged';
      goTo('mid', 500, EASE.inOut, function () { warmClips(); touch(); scheduleIdle(); });
      caption(pick(LINES[lang].back));
    } else {
      mode = 'rest';
      goTo('base', 500, EASE.inOut);
      say(pick(LINES[lang].back), 'listen');
      scheduleIdle();
    }
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) resetAfterReturn(); });
  /* A board: "yes, understood" played to its end, then the page changes. A clip that never
     starts, or stalls, still hands the visitor over after a moment. */
  function goWithClip(href) {
    touch();
    if (!clipMode) {
      if (navigating) return;
      clearNav(); navigating = true;
      say(LINES[lang].clips.ack, 'point');
      navTimers.push(setTimeout(function () { navigate(href); }, 1400));
      return;
    }
    if (busy) return;
    busy = true; clearTimeout(holdTimer); clearTimeout(idleTimer); clearTimeout(quietTimer);
    clearNav(); navigating = true;
    engage(function () {
      caption(LINES[lang].clips.ack);
      playClip(pickVariant('ack'), function () { navigate(href); });
    });
    navTimers.push(setTimeout(function () { navigate(href); }, 12000));   // whatever happens
  }
  /* An order for FixC. The project lives on claude.ai and has no door of its own, so she
     takes the order in a clip (the "request" clip or one of her acknowledgements), the
     instruction is copied to the clipboard while the click still
     counts as a gesture, and a chip then opens the project for the visitor to paste it.
     The chip is a button until the project's address is known (asked once, kept in this
     browser) and a plain link afterwards, so no popup is ever opened from script. */
  var FIXC_URL_KEY = 'fixc.project.url';
  var fixcUrlMem = '';
  var pendingOrder = null;        // { kind, copied: { ok } } while an order is on offer
  function fixcUrl() {
    if (fixcUrlMem) return fixcUrlMem;
    try { return localStorage.getItem(FIXC_URL_KEY) || ''; } catch (e) { return ''; }
  }
  function setFixcUrl(force) {
    var url = fixcUrl();
    if (url && !force) return url;
    var v = window.prompt(LINES[lang].fixc.askUrl, url || '');
    if (v === null) return url;
    v = v.trim();
    if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v;
    if (!/^https:\/\/claude\.ai\/[^\s?#]*[A-Za-z0-9]/.test(v) || /^https:\/\/claude\.ai\/(project|chat)s?\/?$/.test(v)) {
      if (!busy) caption(LINES[lang].fixc.badUrl);
      return url;
    }
    fixcUrlMem = v;
    try { localStorage.setItem(FIXC_URL_KEY, v); } catch (e) { /* kept in memory for this visit */ }
    return v;
  }
  function copyText(text) {
    var status = { ok: false };
    try {
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { status.ok = true; }).catch(function () { /* the caption shows the words anyway */ });
    } catch (e) { /* ignore */ }
    return status;
  }
  function openChip() {
    var L = LINES[lang], url = fixcUrl(), text = pendingOrder ? L.fixc[pendingOrder.kind] : '';
    var el;
    if (url) {
      el = chipLink(L.chips.open, url, 'open', null);
      el.target = '_blank'; el.rel = 'noopener';
      el.addEventListener('click', function () { touch(); if (text) copyText(text); });
    } else {
      el = chipButton(L.chips.open, 'open', function () {
        touch(); if (text) copyText(text);
        var u = setFixcUrl(false);
        if (u) { offerOpen({ quiet: true }); caption(L.fixc.saved); }
      });
    }
    el.title = L.chips.openTitle; el.setAttribute('aria-label', L.chips.open + ' (' + L.chips.openTitle + ')');
    return el;
  }
  /* Put (or refresh) the open chip after the FixC chips and, unless quiet, say what happened. */
  function offerOpen(opts) {
    opts = opts || {};
    var L = LINES[lang];
    var old = chips.querySelector('.open');
    if (old) old.remove();
    if (!pendingOrder) return;
    chips.insertBefore(openChip(), chips.querySelector('button.minor'));
    if (opts.quiet) return;
    var text = L.fixc[pendingOrder.kind];
    var line = (pendingOrder.copied.ok ? L.fixc.copied : L.fixc.nocopy).replace('%s', text);
    if (opts.speak) say(line, 'listen'); else caption(line);
  }
  /* An order may be answered by the request clip (the visitor asking, her yes) or by any
     of her acknowledgements, never the same one twice in a row. */
  var lastOrderClip = null;
  function pickOrderClip() {
    var names = variants('request').concat(variants('ack'));
    if (!names.length) return null;
    var pool = names.length > 1 ? names.filter(function (n) { return n !== lastOrderClip; }) : names;
    var name = pool[Math.floor(Math.random() * pool.length)];
    lastOrderClip = name;
    if (upNext.ack === name) delete upNext.ack;
    warm(name);
    return name;
  }
  function requestFixC(kind) {
    if (busy) return;
    var L = LINES[lang], text = L.fixc[kind];
    touch();
    pendingOrder = { kind: kind, copied: copyText(text) };
    if (!clipMode) { offerOpen({ speak: true }); return; }
    busy = true; clearTimeout(holdTimer); clearTimeout(idleTimer);
    var finished = false, safety = null;
    var done = function () {
      if (finished) return; finished = true; clearTimeout(safety);
      busy = false; touch(); queueNext(); scheduleIdle(); offerOpen();
    };
    engage(function () {
      var name = pickOrderClip();
      caption(CLIPS[name] && CLIPS[name].kind === 'request' ? L.clips.request : L.clips.ack);
      playClip(name, function () { goTo('mid', 600, EASE.inOut, done); });
    });
    safety = setTimeout(done, 14000);   // a clip that stalls must not keep the order from the visitor
  }
  function setLang(next) {
    lang = LINES[next] ? next : 'en';
    try { localStorage.setItem('lobby-lang', lang); } catch (e) { /* ignore */ }
    Array.prototype.forEach.call(document.querySelectorAll('.nameplate button'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
    renderChips();
    if (busy) return;
    if (pendingOrder) { offerOpen({ speak: !clipMode }); return; }
    if (clipMode) caption(mode === 'engaged' ? pick(LINES[lang].react) : LINES[lang].hint);
    else say(pick(LINES[lang].greet));
  }
  Array.prototype.forEach.call(document.querySelectorAll('.nameplate button'), function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
    b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
  });

  // ---------------------------------------------------------------- she turns toward the pointer
  var current = { x: 0, y: 0 }, target = { x: 0, y: 0 }, raf = null;
  function animate() {
    current.x += (target.x - current.x) * 0.12;
    current.y += (target.y - current.y) * 0.12;
    tilt.style.transform = 'rotateY(' + current.x.toFixed(2) + 'deg) rotateX(' + current.y.toFixed(2) + 'deg)';
    if (Math.abs(target.x - current.x) > 0.05 || Math.abs(target.y - current.y) > 0.05) raf = requestAnimationFrame(animate);
    else raf = null;
  }
  function lookAt(clientX, clientY) {
    var r = figure.getBoundingClientRect();
    var px = (clientX - (r.left + r.width / 2)) / Math.max(r.width, 1);
    var py = (clientY - (r.top + r.height / 2)) / Math.max(r.height, 1);
    var dist = Math.min(1, Math.hypot(px, py) / 1.6);
    target.x = Math.max(-9, Math.min(9, px * 14)) * (1 - dist * 0.35);
    target.y = Math.max(-7, Math.min(7, -py * 10)) * (1 - dist * 0.35);
    if (!raf) raf = requestAnimationFrame(animate);
  }
  if (!reduced) {
    document.addEventListener('pointermove', function (e) { lookAt(e.clientX, e.clientY); });
    document.addEventListener('pointerleave', function () { target.x = 0; target.y = 0; if (!raf) raf = requestAnimationFrame(animate); });
  }
  var guide = figure.closest('.guide') || figure;
  guide.addEventListener('pointerenter', function () {
    hovering = true; clearTimeout(leaveTimer);
    if (mode === 'rest' && !busy && !talking && has('look')) { clearTimeout(holdTimer); goTo('look', 650, EASE.inOut); }
  });
  guide.addEventListener('pointerleave', function () {
    hovering = false;
    if (mode === 'rest' && !busy && !talking) { clearTimeout(holdTimer); leaveTimer = setTimeout(function () { if (!talking && !hovering && !busy && mode === 'rest') goTo('base', 800, EASE.inOut); }, 600); }
  });

  // ---------------------------------------------------------------- the clips
  var videos = {};
  Array.prototype.forEach.call(figure.querySelectorAll('video.clip'), function (v) { videos[v.getAttribute('data-clip')] = v; });
  function variants(kind) { return CLIP_NAMES.filter(function (n) { return CLIPS[n].kind === kind && videos[n]; }); }
  var probe = videos[variants('greet')[0]];
  var clipMode = !!(canvasMode && probe && probe.canPlayType && MANIFEST.pairs.indexOf('base-' + variants('greet')[0] + '-in') >= 0 &&
    (probe.canPlayType('video/webm; codecs="vp9, opus"') || probe.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"')));
  var lastPlayed = {};            // kind -> the variant used last time, so it is not repeated
  var upNext = {};                // kind -> the variant chosen and loading for the next turn
  function pickVariant(kind) {
    var names = variants(kind);
    if (!names.length) return null;
    if (upNext[kind] && names.indexOf(upNext[kind]) >= 0) { var n = upNext[kind]; delete upNext[kind]; return n; }
    var pool = names.length > 1 ? names.filter(function (n) { return n !== lastPlayed[kind]; }) : names;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function warm(name) {
    var v = videos[name];
    if (v && v.preload !== 'auto') { v.preload = 'auto'; try { v.load(); } catch (e) { /* ignore */ } }
  }
  function queueNext() {
    // choose the next acknowledgement, piece of work and goodbye now and start fetching them
    ['ack', 'work', 'bye', 'request'].forEach(function (kind) {
      if (!upNext[kind]) {
        var names = variants(kind);
        var pool = names.length > 1 ? names.filter(function (n) { return n !== lastPlayed[kind]; }) : names;
        if (pool.length) upNext[kind] = pool[Math.floor(Math.random() * pool.length)];
      }
      if (upNext[kind]) warm(upNext[kind]);
    });
  }
  var mode = 'rest';          // 'rest' (portrait) or 'engaged' (attentive pose, conversation open)
  var busy = false;           // a clip or a scripted sequence is running
  var sound = true;
  try { sound = localStorage.getItem('lobby-sound') !== 'off'; } catch (e) { /* ignore */ }
  var quietTimer = null, byeAfterQuiet = 45000;

  function setSound(on) {
    sound = !!on;
    try { localStorage.setItem('lobby-sound', sound ? 'on' : 'off'); } catch (e) { /* ignore */ }
    if (soundBtn) { soundBtn.setAttribute('aria-pressed', String(sound)); soundBtn.textContent = sound ? '\uD83D\uDD0A' : '\uD83D\uDD07'; }
    Object.keys(videos).forEach(function (k) { videos[k].muted = !sound; });
  }
  if (soundBtn) soundBtn.addEventListener('click', function () { setSound(!sound); });
  setSound(sound);
  if (!clipMode) { Object.keys(videos).forEach(function (k) { videos[k].removeAttribute('preload'); videos[k].preload = 'none'; }); if (soundBtn) soundBtn.hidden = true; }

  function warmClips() { queueNext(); }
  /* Morph into the clip's first frame, play it over the canvas, hand the last frame back to
     the canvas. `then(ok)` runs at the end; ok is false when the clip could not play. */
  function playClip(name, then, onStart) {
    var v = videos[name];
    if (!clipMode || !v || !has(name + '-in') || !has(name + '-out')) { if (then) then(false); return; }
    if (CLIPS[name]) lastPlayed[CLIPS[name].kind] = name;
    goTo(name + '-in', 380, EASE.inOut, function () {
      var done = false;
      var finish = function (ok) {
        if (done) return; done = true;
        v.removeEventListener('ended', onEnded); v.removeEventListener('error', onError); v.removeEventListener('playing', onPlaying);
        if (ok) { pose = name + '-out'; drawPose(pose, 1); }
        v.classList.remove('on');
        try { v.pause(); } catch (e) { /* ignore */ }
        if (then) then(ok);
      };
      var onPlaying = function () { v.classList.add('on'); if (onStart) { var f = onStart; onStart = null; f(); } };
      var onEnded = function () { finish(true); };
      var onError = function () { finish(false); };
      v.addEventListener('playing', onPlaying); v.addEventListener('ended', onEnded); v.addEventListener('error', onError);
      v.muted = !sound;
      try { v.currentTime = 0; } catch (e) { /* ignore */ }
      var p = v.play();
      if (p && p.catch) {
        p.catch(function () {
          // autoplay with sound refused: try muted once, else give up on the clip
          v.muted = true;
          var q = v.play();
          if (q && q.catch) q.catch(function () { finish(false); });
        });
      }
      // a clip that never starts should not hang the figure
      setTimeout(function () { if (!done && v.paused && v.currentTime === 0) finish(false); }, 4000);
    });
  }
  function caption(text) {
    sayCurrent++;
    if (typing) { clearInterval(typing); typing = null; }
    bubbleText.textContent = text;
  }
  function typeCaption(text) {
    sayCurrent++;
    if (typing) { clearInterval(typing); typing = null; }
    var i = 0; bubbleText.textContent = '';
    typing = setInterval(function () { i++; bubbleText.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(typing); typing = null; } }, 22);
  }
  var lastTouch = now();
  function touch() {
    lastTouch = now();
    clearTimeout(quietTimer);
    if (mode === 'engaged') quietTimer = setTimeout(function () { if (mode === 'engaged' && !busy && !talking) leave(); }, byeAfterQuiet);
  }
  function engage(then) {
    mode = 'engaged'; warmClips(); touch();
    if (pose === 'mid') { if (then) then(); return; }
    goTo('mid', 700, EASE.inOut, then);
  }
  /* Hello: from rest she looks up, waves and speaks, then settles into the attentive pose. */
  function greetWithClip() {
    if (busy) return;
    busy = true; clearTimeout(holdTimer); clearTimeout(idleTimer);
    caption(LINES[lang].clips.greet);
    playClip(pickVariant('greet'), function (ok) {
      if (!ok) { busy = false; wave(); say(pick(LINES[lang].greet), has('wave') ? 'wave' : null); return; }
      goTo('mid', 600, EASE.inOut, function () { busy = false; mode = 'engaged'; warmClips(); touch(); scheduleIdle(); typeCaption(pick(LINES[lang].greet)); });
    });
  }
  /* A question: "yes, understood", then she turns to the screen while the answer appears. */
  function answerWithClips(text) {
    if (busy) return;
    busy = true; clearTimeout(holdTimer); clearTimeout(idleTimer);
    engage(function () {
      caption(LINES[lang].clips.ack);
      var work = pickVariant('work');
      if (work) warm(work);
      playClip(pickVariant('ack'), function (ok) {
        if (!ok) { busy = false; say(text); return; }
        // the answer types while she looks it up
        typeCaption(text);
        playClip(work, function () {
          goTo('mid', 650, EASE.inOut, function () { busy = false; touch(); queueNext(); scheduleIdle(); });
        });
      });
    });
  }
  /* Goodbye: she says so and goes back to work. `after` runs when she has settled. */
  function leave(after) {
    if (busy && !after) return;
    busy = true; clearTimeout(holdTimer); clearTimeout(idleTimer); clearTimeout(quietTimer);
    var finish = function () { goTo('base', 800, EASE.inOut, function () { mode = 'rest'; busy = false; scheduleIdle(); setTimeout(function () { if (mode === 'rest' && !busy) caption(LINES[lang].hint); }, 2500); if (after) after(); }); };
    engage(function () {
      caption(LINES[lang].clips.bye);
      playClip(pickVariant('bye'), function (ok) { if (!ok) caption(LINES[lang].clips.bye); finish(); });
    });
  }

  function greetClick() {
    touch();
    if (clipMode) {
      if (mode === 'rest') { greetWithClip(); return; }
      if (busy) return;
      // already talking to her: a small acknowledgement
      caption(pick(LINES[lang].react));
      if (has('listen') && stripFor('mid', 'listen')) playPartial('listen', 0.5, 500, 600); else blink();
      return;
    }
    wave(); say(pick(LINES[lang].react), has('wave') ? 'wave' : null);
  }
  figure.addEventListener('click', greetClick);
  figure.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); greetClick(); } });

  // ---------------------------------------------------------------- start
  if (canvasMode) {
    canvas.classList.add('on');
    var paint = function () { fitCanvas(); drawPose('base', 1); };
    if (baseImg.complete && baseImg.naturalWidth) paint(); else baseImg.addEventListener('load', paint);
    window.addEventListener('resize', fitCanvas);
  }
  preloadFrames();
  renderChips();
  var greeted = false;
  function greet() {
    if (greeted) return; greeted = true;
    wave(); say(pick(LINES[lang].greet), has('wave') ? 'wave' : null);
  }
  if (cameBack()) {
    // back from a board: she is still at her desk, attentive, and asks what is next
    greeted = true;
    caption(pick(LINES[lang].back));
    setTimeout(resetAfterReturn, 350);
  } else if (clipMode) {
    // Her voice needs a click first (browsers only allow sound after a gesture), so she
    // glances at the visitor and the bubble invites the click.
    caption(LINES[lang].hint);
    setTimeout(function () {
      if (mode === 'rest' && !busy && !hovering && has('look')) {
        goTo('look', 700, EASE.inOut, function () { holdTimer = setTimeout(function () { if (mode === 'rest' && !busy && !hovering) goTo('base', 850, EASE.inOut); }, 1800); });
      }
    }, 1600);
  } else {
    // Greet once the wave frame and its strip are in, so the first movement is already smooth.
    var waveStrip = canvasMode ? stripFor('base', 'wave') : null;
    if (waveStrip) loadStrip(waveStrip.key, function () { var w = function () { if (ready('wave')) setTimeout(greet, 400); else setTimeout(w, 100); }; w(); });
    setTimeout(greet, waveStrip ? 3000 : 600);
  }
  setTimeout(preloadStrips, 700);
})();
