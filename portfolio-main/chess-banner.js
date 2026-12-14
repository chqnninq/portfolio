// Chess dot-matrix banner on the homepage (the .chess-banner block).
//
// A small chessboard is drawn into an offscreen canvas at one pixel per dot:
// checkered squares, chess-piece silhouettes, a slow diagonal light sweep and a
// glow under the pointer. Each frame, that tiny image is read back and redrawn
// as a grid of square dots in the page's text colour, sized by brightness.
// Pieces make moves by their own rules every second or so: knights jump in an
// L, bishops slide diagonally, pawns step forward and promote on the far file.
// A captured piece fades out and a new one of the same kind appears elsewhere.
//
// It pauses while scrolled out of view, and shows a single still frame for
// people who have turned on reduced motion.
(function () {
  var wrap = document.querySelector('.chess-banner');
  if (!wrap) return;
  var canvas = wrap.querySelector('canvas');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  var PITCH = 4;          // CSS px from one dot to the next
  var SQ = 15;            // dots per board square
  var RANKS = 3;          // board rows (the banner is RANKS * SQ * PITCH px tall)
  var MOVE_EVERY = 1400;  // ms between moves (randomised a little)
  var MOVE_TIME = 650;    // ms a move takes
  var FADE_TIME = 500;    // ms for a piece to appear or disappear
  var SWEEP_TIME = 9000;  // ms for the light to cross the board

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var field = document.createElement('canvas');
  var fctx = field.getContext('2d', { willReadFrequently: true });

  var cssW = 0, cssH = 0, dpr = 1, gx = 0;
  var cols = 0, rows = RANKS * SQ, files = 0, ox = 0, edge = [];
  var color = '#000';
  var pieces = [];
  var pointer = null;
  var running = false, raf = 0, lastFrame = 0, nextMove = 0;

  // ---- Piece silhouettes, rendered once from the Unicode chess glyphs ----
  var GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  var sprites = {};
  function sprite(type) {
    if (sprites[type]) return sprites[type];
    var S = 96;
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.font = '80px "Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    var ch = GLYPH[type] + '\uFE0E'; // \uFE0E asks for the text glyph, not an emoji
    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.fillText(ch, S / 2, 80);
    g.strokeText(ch, S / 2, 80); // fills in the glyph's inner lines so it reads as a solid shape
    // Turn whatever was drawn (even a colour emoji) into a white silhouette.
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S, S);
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

  // ---- Board state and moves ----
  function inside(f, r) { return f >= 0 && f < files && r >= 0 && r < RANKS; }
  function at(f, r) {
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i];
      if (!p.dying && p.f === f && p.r === r) return p;
    }
    return null;
  }

  var KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  var ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  function moves(p) {
    var out = [];
    function slide(d, max) {
      for (var k = 1; k <= max; k++) {
        var f = p.f + d[0] * k, r = p.r + d[1] * k;
        if (!inside(f, r)) break;
        var q = at(f, r);
        if (q) { if (q.side !== p.side) out.push([f, r]); break; }
        out.push([f, r]);
      }
    }
    var i;
    if (p.type === 'N') for (i = 0; i < 8; i++) slide(KNIGHT[i], 1);
    if (p.type === 'K') for (i = 0; i < 4; i++) { slide(ORTH[i], 1); slide(DIAG[i], 1); }
    if (p.type === 'R' || p.type === 'Q') for (i = 0; i < 4; i++) slide(ORTH[i], 4);
    if (p.type === 'B' || p.type === 'Q') for (i = 0; i < 4; i++) slide(DIAG[i], 4);
    if (p.type === 'P') {
      // Pawns advance along the long side of the board: left-to-right for one
      // side, right-to-left for the other.
      var f = p.f + (p.side === 0 ? 1 : -1);
      if (inside(f, p.r) && !at(f, p.r)) out.push([f, p.r]);
      [-1, 1].forEach(function (dr) {
        var q = inside(f, p.r + dr) && at(f, p.r + dr);
        if (q && q.side !== p.side) out.push([f, p.r + dr]);
      });
    }
    return out;
  }

  function spawn(type, side, born) {
    var empty = [];
    for (var f = 0; f < files; f++) for (var r = 0; r < RANKS; r++) if (!at(f, r)) empty.push([f, r]);
    if (!empty.length) return;
    var s = empty[(Math.random() * empty.length) | 0];
    pieces.push({ type: type, side: side, f: s[0], r: s[1], pf: s[0], pr: s[1], t0: -1e9, born: born });
  }

  function setup() {
    pieces = [];
    var lineup = [['K', 0], ['K', 1], ['N', 0], ['N', 1], ['B', 0], ['R', 1],
                  ['Q', 0], ['B', 1], ['P', 0], ['P', 1], ['P', 0], ['P', 1]];
    var n = Math.min(lineup.length, Math.floor(files * RANKS * 0.4));
    for (var i = 0; i < n; i++) spawn(lineup[i][0], lineup[i][1], -1e9);
  }

  function makeMove(now) {
    var idle = pieces.filter(function (p) { return !p.dying && now - p.t0 > MOVE_TIME; });
    for (var i = idle.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0, t = idle[i];
      idle[i] = idle[j];
      idle[j] = t;
    }
    for (i = 0; i < idle.length; i++) {
      var p = idle[i], m = moves(p);
      if (!m.length) continue;
      var to = m[(Math.random() * m.length) | 0];
      var victim = at(to[0], to[1]);
      if (victim) victim.dying = now + MOVE_TIME * 0.6; // fades as the attacker lands
      p.pf = p.f; p.pr = p.r;
      p.f = to[0]; p.r = to[1];
      p.t0 = now;
      if (p.type === 'P' && (p.f === 0 || p.f === files - 1)) p.promote = true;
      return;
    }
  }

  function update(now) {
    for (var i = pieces.length - 1; i >= 0; i--) {
      var p = pieces[i];
      if (p.promote && now - p.t0 >= MOVE_TIME) { p.type = 'Q'; p.promote = false; }
      if (p.dying && now > p.dying + FADE_TIME) {
        pieces.splice(i, 1);
        spawn(p.type, p.side, now);
      }
    }
  }

  // ---- Drawing ----
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function paintField(now) {
    var f, r;
    fctx.globalCompositeOperation = 'source-over';
    fctx.globalAlpha = 1;
    fctx.fillStyle = '#000';
    fctx.fillRect(0, 0, cols, rows);

    // Squares (the board runs past the piece area to the edges, where it fades).
    for (f = -1; ox + f * SQ < cols; f++) {
      for (r = 0; r < RANKS; r++) {
        fctx.fillStyle = (((f + r) % 2) + 2) % 2 === 0 ? '#2b2b2b' : '#101010';
        fctx.fillRect(ox + f * SQ, r * SQ, SQ, SQ);
      }
    }

    fctx.globalCompositeOperation = 'lighter';

    // Diagonal light sweep.
    var ph = reduce ? 0.62 : (now % SWEEP_TIME) / SWEEP_TIME;
    var cx = -0.3 * cols + ph * 1.6 * cols, cy = rows / 2;
    var dx = 1, dy = 0.55, len = Math.sqrt(dx * dx + dy * dy), W = 32;
    dx /= len; dy /= len;
    var g = fctx.createLinearGradient(cx - dx * W, cy - dy * W, cx + dx * W, cy + dy * W);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, cols, rows);

    // Glow under the pointer.
    if (pointer) {
      var rg = fctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 20);
      rg.addColorStop(0, 'rgba(255,255,255,0.32)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      fctx.fillStyle = rg;
      fctx.fillRect(0, 0, cols, rows);
    }

    // Pieces: one side bright, the other dimmer.
    fctx.globalCompositeOperation = 'source-over';
    var scale = (SQ * 0.8) / sprite('K').sh;
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i];
      var t = Math.min(1, Math.max(0, (now - p.t0) / MOVE_TIME)), e = ease(t);
      var pf = p.pf + (p.f - p.pf) * e, pr = p.pr + (p.r - p.pr) * e;
      var lift = Math.sin(Math.PI * t);
      var a = (p.side === 0 ? 1 : 0.55) * Math.min(1, Math.max(0, (now - p.born) / FADE_TIME));
      if (p.dying) a *= 1 - Math.min(1, Math.max(0, (now - p.dying) / FADE_TIME));
      a = Math.min(1, a + 0.25 * lift * (a > 0 ? 1 : 0));
      if (a <= 0) continue;
      var s = sprite(p.type), k = scale * (1 + 0.1 * lift);
      var w = s.sw * k, h = s.sh * k;
      var x = ox + (pf + 0.5) * SQ - w / 2;
      var y = (pr + 1) * SQ - SQ * 0.1 - h - lift * SQ * 0.15;
      fctx.globalAlpha = a;
      fctx.drawImage(s.c, s.sx, s.sy, s.sw, s.sh, x, y, w, h);
    }
    fctx.globalAlpha = 1;
  }

  function draw(now) {
    if (!cols) return;
    update(now);
    paintField(now);
    var d = fctx.getImageData(0, 0, cols, rows).data;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = color;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var v = (d[(y * cols + x) * 4] / 255) * edge[x];
        if (v < 0.02) continue;
        var s = Math.max(0.6, PITCH * 0.84 * Math.pow(v, 0.7));
        ctx.globalAlpha = 0.22 + 0.78 * v;
        ctx.fillRect(gx + x * PITCH + (PITCH - s) / 2, y * PITCH + (PITCH - s) / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---- Sizing, theme, visibility, pointer ----
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = rect.width;
    cssH = rect.height;
    if (!cssW || !cssH) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var nc = Math.floor(cssW / PITCH);
    gx = (cssW - nc * PITCH) / 2;
    if (nc !== cols) {
      cols = nc;
      field.width = cols;
      field.height = rows;
      files = Math.max(3, Math.floor(cols / SQ));
      ox = (cols - files * SQ) / 2;
      edge = [];
      for (var x = 0; x < cols; x++) edge.push(smooth(0, 0.14, x / cols) * smooth(0, 0.14, 1 - x / cols));
      setup();
    }
    draw(performance.now());
  }

  function readColor() { color = getComputedStyle(canvas).color || '#000'; }

  function loop(now) {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (now - lastFrame < 33) return; // ~30 fps is plenty for this
    lastFrame = now;
    if (now > nextMove) {
      makeMove(now);
      nextMove = now + MOVE_EVERY * (0.7 + 0.6 * Math.random());
    }
    draw(now);
  }
  function start() { if (running || reduce) return; running = true; raf = requestAnimationFrame(loop); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  readColor();
  resize();

  new MutationObserver(function () {
    readColor();
    if (!running) draw(performance.now());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
  else window.addEventListener('resize', resize);

  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      entries[0].isIntersecting ? start() : stop();
    }).observe(wrap);
  } else {
    start();
  }

  canvas.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    pointer = { x: (e.clientX - rect.left - gx) / PITCH, y: (e.clientY - rect.top) / PITCH };
  });
  canvas.addEventListener('pointerleave', function () { pointer = null; });
})();
