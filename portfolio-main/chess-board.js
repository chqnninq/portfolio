// Dot-matrix chessboards that replay the finish of a famous game. Each board
// is an element with data-chess="<game>" holding a <canvas>; the game's
// settings are in GAMES below.
//
// - Homepage (data-chess="immortal"): the Immortal Game, Anderssen v
//   Kieseritzky, London 1851. Shows the top four ranks behind the profile
//   photo and name. On desktop the board spans the text column and its bottom
//   rows fade out behind the bio; on phones it sits at the right end with
//   fainter squares carrying on to the left (cropped on narrow screens). From the real
//   position after 20. Ke2 it plays 20...Na6 to 23. Be7#, holds the mate, then
//   fades and starts over.
// - 404 page (data-chess="swindle"): Evans v Reshevsky, US Championship
//   1963-64, the "Swindle of the Century". The full board, centred. From the
//   real position after 47. h4 it plays 47...Re2+ 48. Kh1 Qxg3?? 49. Qg8+!
//   Kxg8 50. Rxg7+!, then 50...Kxg7, the stalemate that made the players agree
//   a draw, and holds it.
//
// How it's drawn: each frame, the board is painted into a tiny offscreen
// canvas at one pixel per dot (squares, last-move highlight, check glow,
// shaded piece silhouettes, a slow light sweep and a glow under the pointer).
// That image is read back and redrawn as square dots in the page's text
// colour, each sized by its brightness. White's pieces are bright, Black's are
// dimmer. Dots under the photo, name and title are dimmed so text stays
// readable.
//
// It pauses while scrolled out of view. With reduced motion turned on, it shows
// the final position as a still.
(function () {
  var wrap = document.querySelector('[data-chess]');
  if (!wrap) return;
  var canvas = wrap.querySelector('canvas');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  // ---- The games ----
  // Moves are from-square + to-square. A mark of '+' is check, '#' is mate and
  // '=' is stalemate; the king of the side to move then lights up (and pulses
  // at mate or stalemate).
  var IMMORTAL = ('e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 ' +
                  'f3h4 h6g5 h4f5 c7c6 g2g4 h5f6 h1g1 c6b5 h2h4 g5g6 h4h5 g6g5 d1f3 f6g8 ' +
                  'c1f4 g5f6 b1c3 f8c5 c3d5 f6b2 f4d6 c5g1 e4e5 b2a1 f1e2 b8a6 f5g7 e8d8 ' +
                  'f3f6 g8f6 d6e7').split(' ');
  var GAMES = {
    immortal: {
      opening: IMMORTAL.slice(0, 39),  // replayed instantly: up to 20. Ke2
      moves: IMMORTAL.slice(39),       // 20...Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#
      marks: ['', '+', '', '+', '', '#'],
      view: 4,             // ranks shown, from the top
      tail: 10,            // then 10 more rows of dots (50px) of the next rank, fading out
      wideTail: 24,        // desktop: 24 rows (120px), fading out behind the bio
      align: 'right',      // board ends at the right edge of the text column
      fit: false,          // keep full-size squares; crop on narrow screens
      wide: '(min-width: 561px)', // here the squares grow so the board spans the column
      loop: true,
      plyTime: 2800,       // ms between moves
      firstDelay: 2800     // ms before the first move
    },
    swindle: {
      // Position after 47. h4 (Black to move), as FEN ranks 8 to 1.
      fen: '2Q5/5Rpk/8/1p2p1qp/1P2Pn1P/4rPP1/7K/8',
      moves: ['e3e2', 'h2h1', 'g5g3', 'c8g8', 'h7g8', 'f7g7', 'g8g7'],
      marks: ['+', '', '', '+', '', '+', '='],
      view: 8,
      align: 'center',
      fit: true,           // shrink the squares to fit narrow screens
      loop: false,
      plyTime: 2000,
      firstDelay: 1600
    }
  };
  var game = GAMES[wrap.getAttribute('data-chess')];
  if (!game) return;

  var PITCH = 5;          // CSS px from one dot to the next
  var MAX_SQ = 12;        // dots per board square
  var MOVE_TIME = 1000;   // ms a move takes to slide
  var FADE_TIME = 700;    // ms for a captured piece to disappear
  var END_HOLD = 6000;    // ms to hold the final position before looping
  var RESET_FADE = 1200;  // ms to fade the pieces out and back in between loops
  var SWEEP_TIME = 12000; // ms for the light sweep to cross

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var field = document.createElement('canvas');
  var fctx = field.getContext('2d', { willReadFrequently: true });

  var cssW = 0, cssH = 0, dpr = 1, gx = 0, gy = 0;
  var SQ = MAX_SQ, tail = game.tail || 0, cols = 0, rows = game.view * SQ + tail, bx = 0, edge = [], fade = [], mask = null;
  var color = '#000';
  var pieces = [], ply = 0, lastMove = null, check = null;
  var nextAt = 0, endAt = 0, fadeIn = -1e9, fadeOut = 0;
  var pointer = null;
  var running = false, raf = 0, lastFrame = 0;

  // ---- Piece silhouettes, rendered once from the Unicode chess glyphs ----
  var GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  var sprites = {};

  // Shade a white silhouette so it reads as a lit, rounded piece: a gradient
  // from bright at the top left to darker at the bottom right, a bright rim on
  // the lit edges and a dark rim on the shadow side. The dots then pick up the
  // shading as smaller, fainter dots.
  var LIGHT = '#ffffff', SHADOW = '#9a9a9a', RIM = 7;
  function shade(c, g, S) {
    var silhouette = document.createElement('canvas');
    silhouette.width = silhouette.height = S;
    silhouette.getContext('2d').drawImage(c, 0, 0);

    g.globalCompositeOperation = 'source-in';
    var grad = g.createLinearGradient(S * 0.25, S * 0.1, S * 0.75, S * 0.95);
    grad.addColorStop(0, LIGHT);
    grad.addColorStop(1, SHADOW);
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);

    // The silhouette minus itself shifted by (dx, dy) leaves the edge facing
    // away from the shift; paint that edge in the given colour.
    function rim(dx, dy, colour, alpha) {
      var t = document.createElement('canvas');
      t.width = t.height = S;
      var tg = t.getContext('2d');
      tg.drawImage(silhouette, 0, 0);
      tg.globalCompositeOperation = 'destination-out';
      tg.drawImage(silhouette, dx, dy);
      tg.globalCompositeOperation = 'source-in';
      tg.fillStyle = colour;
      tg.fillRect(0, 0, S, S);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = alpha;
      g.drawImage(t, 0, 0);
      g.globalAlpha = 1;
    }
    rim(RIM, RIM, '#fff', 0.9);    // top-left edges catch the light
    rim(-RIM, -RIM, '#000', 0.3);  // bottom-right edges fall into shadow
    g.globalCompositeOperation = 'source-over';
  }

  function sprite(type) {
    if (sprites[type]) return sprites[type];
    var S = 96;
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.font = '80px "Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    var ch = GLYPH[type] + '︎'; // ︎ asks for the text glyph, not an emoji
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.fillText(ch, S / 2, 80);
    g.strokeText(ch, S / 2, 80); // fills in the glyph's inner lines so it reads as a solid shape
    // Turn whatever was drawn (even a colour emoji) into a white silhouette.
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S, S);
    shade(c, g, S);
    // Crop to the glyph's bounds.
    var d = g.getImageData(0, 0, S, S).data, x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        if (d[(y * S + x) * 4 + 3] > 24) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = S - 1; }
    return (sprites[type] = { c: c, sx: x0, sy: y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1 });
  }

  // ---- Board state ----
  // Files a-h are f = 0-7, ranks 1-8 are r = 0-7. Side 0 is White, 1 is Black.
  function square(s) { return [s.charCodeAt(0) - 97, +s.charAt(1) - 1]; }
  function at(f, r) {
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i];
      if (!p.dying && p.f === f && p.r === r) return p;
    }
    return null;
  }
  function piece(type, side, f, r) {
    return { type: type, side: side, f: f, r: r, pf: f, pr: r, t0: -1e9 };
  }

  function setUp() {
    pieces = [];
    if (game.fen) {
      game.fen.split('/').forEach(function (row, i) {
        var f = 0, r = 7 - i;
        for (var k = 0; k < row.length; k++) {
          var ch = row.charAt(k);
          if (/\d/.test(ch)) { f += +ch; continue; }
          var up = ch.toUpperCase();
          pieces.push(piece(up, ch === up ? 0 : 1, f, r));
          f++;
        }
      });
    } else {
      var back = 'RNBQKBNR';
      for (var f = 0; f < 8; f++) {
        pieces.push(piece(back.charAt(f), 0, f, 0), piece('P', 0, f, 1),
                    piece('P', 1, f, 6), piece(back.charAt(f), 1, f, 7));
      }
    }
    (game.opening || []).forEach(function (m) { move(m, '', 0, false); });
  }

  function move(uci, mark, now, animate) {
    var a = square(uci.slice(0, 2)), b = square(uci.slice(2, 4));
    var mover = at(a[0], a[1]), victim = at(b[0], b[1]);
    if (!mover) return;
    if (victim) {
      if (animate) victim.dying = now + MOVE_TIME * 0.6; // fades as the attacker lands
      else pieces.splice(pieces.indexOf(victim), 1);
    }
    mover.pf = a[0]; mover.pr = a[1];
    mover.f = b[0]; mover.r = b[1];
    mover.t0 = animate ? now : -1e9;
    lastMove = { from: a, to: b, t: animate ? now : -1e9 };
    // Check, mate or stalemate: light up the king of the side now to move.
    check = null;
    var kind = { '+': 'check', '#': 'mate', '=': 'stalemate' }[mark];
    if (kind) {
      for (var k = 0; k < pieces.length; k++) {
        var p = pieces[k];
        if (p.type === 'K' && p.side !== mover.side && !p.dying) {
          check = { piece: p, kind: kind, t: animate ? now + MOVE_TIME : -1e9 };
        }
      }
    }
  }

  function reset(now, toEnd) {
    setUp();
    lastMove = null;
    check = null;
    ply = 0;
    if (toEnd) {
      for (; ply < game.moves.length; ply++) move(game.moves[ply], game.marks[ply], now, false);
    }
    fadeIn = now;
    fadeOut = 0;
    endAt = 0;
    nextAt = now + game.firstDelay;
  }

  function step(now) {
    if (fadeOut) {
      if (now - fadeOut > RESET_FADE) reset(now, false);
      return;
    }
    if (ply >= game.moves.length) {
      if (game.loop && now > endAt) fadeOut = now;
      return;
    }
    if (now < nextAt) return;
    move(game.moves[ply], game.marks[ply], now, true);
    ply++;
    if (ply >= game.moves.length) endAt = now + MOVE_TIME + END_HOLD;
    nextAt = now + game.plyTime;
  }

  function cleanUp(now) {
    for (var i = pieces.length - 1; i >= 0; i--) {
      var p = pieces[i];
      if (p.dying && now > p.dying + FADE_TIME) pieces.splice(i, 1);
    }
  }

  // ---- Drawing ----
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }

  // Board coordinates (file, rank) to field pixels; rank 8 is at the top.
  function sx(f) { return bx + f * SQ; }
  function sy(r) { return (7 - r) * SQ; }

  function paintField(now) {
    var f, r;
    fctx.globalCompositeOperation = 'source-over';
    fctx.globalAlpha = 1;
    fctx.fillStyle = '#000';
    fctx.fillRect(0, 0, cols, rows);

    // Squares: the board itself, then (on the homepage) fainter ones carrying
    // on to the left.
    var firstFile = game.align === 'right' ? Math.min(0, -Math.ceil(bx / SQ)) : 0;
    var lastFile = game.align === 'right' ? 8 + Math.max(0, Math.ceil((cols - bx - 8 * SQ) / SQ)) : 8;
    for (f = firstFile; f < lastFile; f++) {
      var onBoard = f >= 0 && f < 8;
      for (r = 8 - game.view - Math.ceil(tail / SQ); r < 8; r++) {
        var light = (((f + r) % 2) + 2) % 2 === 1;
        fctx.fillStyle = onBoard ? (light ? '#2b2b2b' : '#111') : (light ? '#1e1e1e' : '#0b0b0b');
        fctx.fillRect(sx(f), sy(r), SQ, SQ);
      }
    }

    fctx.globalCompositeOperation = 'lighter';

    // Last move: its two squares lit a little.
    if (lastMove) {
      var lm = clamp01((now - lastMove.t) / MOVE_TIME);
      fctx.fillStyle = 'rgba(255,255,255,' + (0.1 * lm).toFixed(3) + ')';
      fctx.fillRect(sx(lastMove.from[0]), sy(lastMove.from[1]), SQ, SQ);
      fctx.fillRect(sx(lastMove.to[0]), sy(lastMove.to[1]), SQ, SQ);
    }

    // Check: the king's square lights up (the king itself pulses at mate or
    // stalemate; see the pieces below).
    if (check && now >= check.t) {
      fctx.fillStyle = 'rgba(255,255,255,0.12)';
      fctx.fillRect(sx(check.piece.f), sy(check.piece.r), SQ, SQ);
    }

    // Slow diagonal light sweep.
    var ph = reduce ? 0.62 : (now % SWEEP_TIME) / SWEEP_TIME;
    var cx = -0.3 * cols + ph * 1.6 * cols, cy = rows / 2;
    var dx = 1, dy = 0.55, len = Math.sqrt(dx * dx + dy * dy), W = 30;
    dx /= len; dy /= len;
    var g = fctx.createLinearGradient(cx - dx * W, cy - dy * W, cx + dx * W, cy + dy * W);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, cols, rows);

    // Glow under the pointer.
    if (pointer) {
      var rg = fctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 18);
      rg.addColorStop(0, 'rgba(255,255,255,0.28)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      fctx.fillStyle = rg;
      fctx.fillRect(0, 0, cols, rows);
    }

    // Pieces, faded as a group between loops.
    fctx.globalCompositeOperation = 'source-over';
    var group = clamp01((now - fadeIn) / RESET_FADE);
    if (fadeOut) group = 1 - clamp01((now - fadeOut) / RESET_FADE);
    var scale = (SQ * 0.82) / sprite('K').sh;
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i];
      var t = clamp01((now - p.t0) / MOVE_TIME), e = ease(t);
      var pf = p.pf + (p.f - p.pf) * e, pr = p.pr + (p.r - p.pr) * e;
      var lift = Math.sin(Math.PI * t);
      var a = p.side === 0 ? 1 : 0.5;
      if (p.dying) a *= 1 - clamp01((now - p.dying) / FADE_TIME);
      a = Math.min(1, a + 0.2 * lift * (a > 0 ? 1 : 0));
      if (check && p === check.piece && now >= check.t) {
        // In check: brighter. Mated or stalemated: pulses between dim and bright.
        a = check.kind === 'check' ? 0.75 : 0.6 + 0.4 * Math.sin((now - check.t) / 220 - Math.PI / 2);
      }
      a *= group;
      if (a <= 0) continue;
      var s = sprite(p.type), k = scale * (1 + 0.1 * lift);
      var w = s.sw * k, h = s.sh * k;
      var x = sx(pf) + SQ / 2 - w / 2;
      var y = sy(pr) + SQ * 0.92 - h - lift * SQ * 0.15;
      fctx.globalAlpha = a;
      fctx.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, x, y, w, h);
    }
    fctx.globalAlpha = 1;
  }

  function mod(a, n) { return ((a % n) + n) % n; }

  function draw(now) {
    if (!cols) return;
    cleanUp(now);
    paintField(now);
    var d = fctx.getImageData(0, 0, cols, rows).data;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = color;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var i = y * cols + x;
        var v = (d[i * 4] / 255) * edge[x] * fade[y] * mask[i] * intensity;
        if (v < 0.02) continue;
        var s = Math.max(0.5, PITCH * 0.86 * Math.pow(v, 0.7));
        ctx.globalAlpha = 0.22 + 0.78 * v;
        ctx.fillRect(gx + x * PITCH + (PITCH - s) / 2, gy + y * PITCH + (PITCH - s) / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---- Sizing, theme, visibility, pointer ----
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  // Dim the dots under the profile photo, the name, the button, the game title
  // and (on desktop) the bio (with a soft edge), so text on top of the board
  // stays readable.
  function buildMask(rect) {
    mask = new Float32Array(cols * rows);
    mask.fill(1);
    var boxes = [];
    var img = wrap.querySelector('.intro-portrait');
    if (img) boxes.push(img.getBoundingClientRect());
    var h1 = wrap.querySelector('h1');
    if (h1) {
      var range = document.createRange();
      range.selectNodeContents(h1);
      boxes.push(range.getBoundingClientRect()); // the text itself, not the full-width block
    }
    var title = wrap.querySelector('.chess-title a');
    if (title) boxes.push(title.getBoundingClientRect());
    var ctas = wrap.querySelector('.intro-ctas');
    if (ctas) {
      // The button (just its own width, not the row's).
      [].forEach.call(ctas.querySelectorAll('.cta'), function (el) {
        boxes.push(el.getBoundingClientRect());
      });
    }
    // Desktop: the board's bottom rows run behind the first lines of the bio.
    if (tail > (game.tail || 0)) {
      [].forEach.call(document.querySelectorAll('.intro > p'), function (p) {
        var r = document.createRange();
        r.selectNodeContents(p);
        [].forEach.call(r.getClientRects(), function (line) { boxes.push(line); });
      });
    }
    var PAD = 2, SOFT = 5;
    boxes.forEach(function (b) {
      if (!b.width) return;
      var x0 = (b.left - rect.left - gx) / PITCH - PAD, x1 = (b.right - rect.left - gx) / PITCH + PAD;
      var y0 = (b.top - rect.top - gy) / PITCH - PAD, y1 = (b.bottom - rect.top - gy) / PITCH + PAD;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var ddx = Math.max(x0 - x, 0, x - x1), ddy = Math.max(y0 - y, 0, y - y1);
          var k = 1 - 0.75 * Math.max(0, 1 - Math.sqrt(ddx * ddx + ddy * ddy) / SOFT);
          var i = y * cols + x;
          if (k < mask[i]) mask[i] = k;
        }
      }
    });
  }

  // Full board (404): the largest square size that keeps the whole page,
  // from the header down to the footer, inside the window.
  function heightLimit() {
    var page = wrap.closest('.container') || document.body;
    var c = canvas.getBoundingClientRect();
    var above = c.top + window.scrollY;
    var below = page.getBoundingClientRect().bottom - c.bottom;
    var room = window.innerHeight - above - below;
    return Math.floor(room / PITCH / game.view);
  }

  function resize() {
    if (game.fit) canvas.style.width = '';
    var width = canvas.getBoundingClientRect().width;
    if (!width) return;
    cols = Math.floor(width / PITCH);
    // Desktop homepage: squares as big as fit, so the eight files span the
    // whole text column (from the photo's left edge to "Portfolio").
    var wide = game.wide && window.matchMedia && window.matchMedia(game.wide).matches;
    tail = wide ? game.wideTail : (game.tail || 0);
    if (game.fit) SQ = Math.max(4, Math.min(MAX_SQ, Math.floor(cols / 8), heightLimit()));
    else if (wide) {
      var r0 = canvas.getBoundingClientRect();
      SQ = Math.floor(Math.round((wrap.getBoundingClientRect().right - r0.left - mod(-r0.left, PITCH)) / PITCH) / 8);
    } else SQ = MAX_SQ;
    rows = game.view * SQ + tail;
    canvas.style.height = rows * PITCH + 'px';
    // Full board (404): the canvas is exactly the board, left-aligned with the text.
    if (game.fit) {
      cols = 8 * SQ;
      canvas.style.width = cols * PITCH + 'px';
    }
    var rect = canvas.getBoundingClientRect();
    cssW = rect.width;
    cssH = rect.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    if (game.align === 'right') {
      // Homepage: the board ends at the right edge of the text column, with
      // faint squares carrying on to the left.
      // The dots sit on the same 5px grid as the page's background dots and
      // the cursor light (both fixed to the window), so they line up exactly.
      gx = mod(-rect.left, PITCH);
      // Rows: set once from the page layout, not on every scroll (moving the
      // dots while scrolling made the board jitter on phones). On desktop the
      // homepage doesn't scroll, so it stays lined up.
      gy = mod(-(rect.top + window.scrollY), PITCH);
      cols = Math.floor((cssW - gx) / PITCH);
      var wrapRight = wrap.getBoundingClientRect().right;
      bx = Math.round((wrapRight - rect.left - gx) / PITCH) - 8 * SQ; // (cropped on the left if the window is too narrow)
    } else {
      gx = (cssW - cols * PITCH) / 2;
      bx = Math.floor((cols - 8 * SQ) / 2);
    }
    field.width = cols;
    field.height = rows;
    // Homepage: the board is cut off after four ranks, so the dots fade out
    // over the bottom half-rank and the extra tail rows instead of stopping
    // at a hard edge.
    fade = [];
    var F = game.view < 8 ? Math.round(SQ / 2) + tail : 0;
    for (var y = 0; y < rows; y++) {
      fade.push(F && y >= rows - F ? smooth((rows - y - 0.5) / F) : 1);
    }
    // Homepage: the faint squares left of the board fade out to nothing at
    // the left edge.
    edge = [];
    var bEnd = bx + 8 * SQ;
    for (var x = 0; x < cols; x++) {
      var e = 1;
      if (game.align === 'right') {
        if (x < bx) e = smooth(x / bx);
        else if (x >= bEnd) e = smooth((cols - 1 - x) / Math.max(1, cols - 1 - bEnd));
      }
      edge.push(e);
    }
    buildMask(rect);
    draw(performance.now());
  }

  // The dots are dimmer in dark mode, where full brightness is too loud.
  var intensity = 1;
  function readColor() {
    color = getComputedStyle(canvas).color || '#000';
    intensity = document.documentElement.dataset.theme === 'dark' ? 0.62 : 1;
  }

  function loop(now) {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (now - lastFrame < 33) return; // ~30 fps is plenty for this
    lastFrame = now;
    step(now);
    draw(now);
  }
  function start() {
    if (running || reduce) return;
    running = true;
    // Don't fire a burst of moves for time spent off-screen.
    var now = performance.now();
    if (nextAt < now) nextAt = now + 400;
    raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  readColor();
  reset(performance.now(), reduce);
  resize();

  new MutationObserver(function () {
    readColor();
    if (!running) draw(performance.now());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
  else window.addEventListener('resize', resize);
  // The full board also depends on the window's height.
  if (game.fit && window.ResizeObserver) window.addEventListener('resize', resize);

  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      entries[0].isIntersecting ? start() : stop();
    }).observe(wrap);
  } else {
    start();
  }

  wrap.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    pointer = { x: (e.clientX - rect.left - gx) / PITCH, y: (e.clientY - rect.top - gy) / PITCH };
  });
  wrap.addEventListener('pointerleave', function () { pointer = null; });

  // Text widths change once the web font loads; re-measure then.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
})();
