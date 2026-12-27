/* ---- dust ---------------------------------------------------------------
   One attractor, two positions.

   The field is always there and always falling toward a well. By default the
   well sits at the mark of whatever the pointer last touched, so the dust is
   gravitating into that shape on its own. Hold and move and the well moves to
   the finger: the shape comes with it and the loose field bends in behind it.
   Release and the well returns to the mark, and the shape re-forms.

   Nothing is re-targeted, ever. The well is a spring, so its position is
   continuous; each particle's target is the well plus its own offset in the
   mark, so the shape travels rather than jumps; and a tap that changes the
   mark cross-fades the offsets over half a second, so a particle carries the
   velocity it already had into the new formation instead of restarting.

   Cost: one pool allocated at load, marks built once, draw batched by alpha.
   The loop stops when the field is still and the well has settled. */

(function dust() {
  const canvas = document.getElementById('dust');
  if (!canvas) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  const wide = window.innerWidth >= 900;
  const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 560;
  /* the field is budgeted, not fixed: a phone draws and integrates a third of
     what a laptop does, because that is all a phone can carry at sixty */
  const LOOSE = wide ? 300 : 96;           /* particles that are only field */
  const FORM = wide ? 780 : (coarse || small ? 240 : 420);
  const MAX = LOOSE + FORM;
  const PULL = wide ? 0.055 : 0.05;        /* formation stiffness */
  const WELL_K = 0.16;                     /* how fast the well travels */
  const MORPH = 480;                       /* ms for one mark to become another */

  const ring = (cx, cy, r, n, squash = 1) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash]);
    }
    return out;
  };
  const line = (x1, y1, x2, y2, n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
    }
    return out;
  };

  const MOTIF = {
    aimc() {
      /* rows and columns crossing, with a device sitting at every crossing:
         the crossings are the densest part, because that is where the work is */
      const out = [];
      const cols = 4, rows = 3, x0 = 0.06, x1 = 0.94, y0 = 0.14, y1 = 0.86;
      const xs = [], ys = [];
      for (let i = 0; i < cols; i++) xs.push(x0 + ((x1 - x0) * i) / (cols - 1));
      for (let j = 0; j < rows; j++) ys.push(y0 + ((y1 - y0) * j) / (rows - 1));
      xs.forEach((x) => out.push(...line(x, y0, x, y1, 18)));
      ys.forEach((y) => out.push(...line(x0, y, x1, y, 34)));
      xs.forEach((x) => ys.forEach((y) => out.push(...ring(x, y, 0.02, 5))));
      return out;
    },
    evtol() {
      const out = [];
      const c = [[0.24, 0.26], [0.76, 0.26], [0.24, 0.74], [0.76, 0.74]];
      c.forEach(([cx, cy]) => {
        out.push(...ring(cx, cy, 0.13, 30, 0.92));
        out.push(...line(0.5, 0.5, cx, cy, 14));
      });
      out.push(...ring(0.5, 0.5, 0.055, 18));
      return out;
    },
    stage() {
      const out = [];
      out.push(...line(0.42, 0.06, 0.42, 0.52, 20));
      out.push(...line(0.58, 0.06, 0.58, 0.52, 20));
      out.push(...line(0.42, 0.06, 0.58, 0.06, 8));
      out.push(...line(0.44, 0.52, 0.44, 0.72, 12));
      out.push(...line(0.56, 0.52, 0.56, 0.72, 12));
      out.push(...line(0.36, 0.94, 0.44, 0.72, 10));
      out.push(...line(0.64, 0.94, 0.56, 0.72, 10));
      out.push(...line(0.36, 0.94, 0.64, 0.94, 12));
      out.push(...line(0.44, 0.06, 0.5, 0.015, 6));
      out.push(...line(0.56, 0.06, 0.5, 0.015, 6));
      return out;
    },
    robot() {
      const out = [];
      const r = 0.1, x0 = 0.14, x1 = 0.86, y0 = 0.16, y1 = 0.84;
      out.push(...line(x0 + r, y0, x1 - r, y0, 18));
      out.push(...line(x1 - r, y0, x1, y0 + r, 5));
      out.push(...line(x1, y0 + r, x1, y1 - r, 16));
      out.push(...line(x1, y1 - r, x1 - r, y1, 5));
      out.push(...line(x1 - r, y1, x0 + r, y1, 18));
      out.push(...line(x0 + r, y1, x0, y1 - r, 5));
      out.push(...line(x0, y1 - r, x0, y0 + r, 16));
      out.push(...line(x0, y0 + r, x0 + r, y0, 5));
      const amp = [0.16, 0.4, 0.24, 0.62, 0.34, 0.78, 0.44, 0.2, 0.5, 0.3, 0.14];
      for (let i = 0; i < amp.length; i++) {
        const x = 0.26 + (0.48 * i) / (amp.length - 1);
        out.push(...line(x, 0.5 - amp[i] / 2, x, 0.5 + amp[i] / 2, 7));
      }
      return out;
    },
    slam() {
      const out = [];
      const k = 0.28, cx = 0.5, cy = 0.5;
      const pts = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        pts.push([cx + (sx + sz * 0.45) * k * 0.62, cy + (sy + sz * 0.3) * k * 0.62]);
      }
      const edges = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      edges.forEach(([a, b]) => out.push(...line(pts[a][0], pts[a][1], pts[b][0], pts[b][1], 11)));
      for (let i = 0; i < 26; i++) {
        const u = Math.random();
        out.push([pts[0][0] + (pts[7][0] - pts[0][0]) * u, pts[0][1] + (pts[7][1] - pts[0][1]) * u]);
      }
      return out;
    },
    envelope() {
      const out = [];
      out.push(...line(0.08, 0.2, 0.92, 0.2, 16));
      out.push(...line(0.08, 0.8, 0.92, 0.8, 16));
      out.push(...line(0.08, 0.2, 0.08, 0.8, 10));
      out.push(...line(0.92, 0.2, 0.92, 0.8, 10));
      out.push(...line(0.08, 0.2, 0.5, 0.58, 14));
      out.push(...line(0.92, 0.2, 0.5, 0.58, 14));
      return out;
    },
    chain() {
      const out = [];
      out.push(...ring(0.33, 0.5, 0.22, 26));
      out.push(...ring(0.67, 0.5, 0.22, 26));
      return out;
    },
    branch() {
      const out = [];
      out.push(...ring(0.26, 0.26, 0.075, 12));
      out.push(...ring(0.26, 0.74, 0.075, 12));
      out.push(...ring(0.76, 0.5, 0.075, 12));
      out.push(...line(0.26, 0.34, 0.26, 0.66, 8));
      out.push(...line(0.33, 0.28, 0.69, 0.47, 10));
      out.push(...line(0.33, 0.72, 0.69, 0.53, 10));
      return out;
    },
  };

  const SHAPE = {};
  Object.keys(MOTIF).forEach((k) => { SHAPE[k] = MOTIF[k](); });

  function wordPoints(text, boxW, boxH, size) {
    const S = 3;
    const off = document.createElement('canvas');
    off.width = Math.round(boxW * S);
    off.height = Math.round(boxH * S);
    const g = off.getContext('2d');
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `500 ${Math.round(size * S)}px "GT America", "KMR Melange Grotesk", system-ui, sans-serif`;
    g.letterSpacing = `${(size * 0.09).toFixed(2)}px`;
    g.fillText(text.toUpperCase(), off.width / 2, off.height / 2);
    const d = g.getImageData(0, 0, off.width, off.height).data;
    const out = [];
    for (let y = 0; y < off.height; y += 2) {
      for (let x = 0; x < off.width; x += 2) {
        if (d[(y * off.width + x) * 4 + 3] > 130) out.push([x / off.width, y / off.height]);
      }
    }
    return out;
  }

  /* ---- the field ------------------------------------------------------- */
  const P = [];
  for (let i = 0; i < MAX; i++) {
    P.push({ x: 0, y: 0, vx: 0, vy: 0, ox: 0, oy: 0, px: 0, py: 0, k: 0.05, s: 1.4, warm: false, ph: 0, a: 0, form: false });
  }

  let W = 0, H = 0, dpr = 1, raf = 0, last = 0;
  let prevRect = null;
  const well = { x: 0, y: 0, vx: 0, vy: 0, gx: 0, gy: 0, has: false };
  /* one turn of sine, sampled once: the jitter is a wobble, not a measurement */
  const SIN = new Float32Array(64);
  for (let i = 0; i < 64; i++) SIN[i] = Math.sin((i / 64) * Math.PI * 2);
  let cur = null;              /* the element the well belongs to */
  let box = null;              /* where the mark sits */
  let morphFrom = 0, morphing = false;
  let lastPts = null, lastN = 0, lastKind = 'word';
  let held = false;
  let ptr = { x: 0, y: 0, on: false };
  /* the mark's geometry, carried in document space so a frame never has to ask
     the layout engine where anything is */
  let curTop = 0, curBottom = 0, boxDocX = 0, boxDocY = 0, geoAt = 0;
  let calm = 0;
  let lastPaint = -1e9;

  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    /* drawn in device pixels, so a dust grain is a crisp square at any density */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    scatter();
  }

  function scatter() {
    for (let i = 0; i < MAX; i++) {
      const p = P[i];
      p.x = Math.random() * W;
      p.y = Math.random() * H;
      p.vx = 0; p.vy = 0; p.a = 0;
      p.form = false;
      p.k = 0.032 + Math.random() * 0.026;
      p.s = Math.random() < 0.12 ? 2.2 : 1.1 + Math.random() * 0.7;
      p.warm = Math.random() < 0.08;
      p.ph = Math.random() * Math.PI * 2;
    }
    well.has = false;
  }

  function boxFor(el, w, h, kind) {
    const r = el.getBoundingClientRect();
    if (kind === 'word') {
      let tr = r;
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        const rr = range.getBoundingClientRect();
        if (rr.width) tr = rr;
      } catch {}
      const bw = Math.min(Math.max(tr.width + 46, 96), W - 40);
      return { x: tr.left + tr.width / 2 - bw / 2, y: r.top + r.height / 2 - h / 2, w: bw, h };
    }
    if (kind === 'mark') {
      let right = r.right;
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        const tr = range.getBoundingClientRect();
        if (tr.width) right = tr.right;
      } catch {}
      let x = right + 22;
      if (x + w > W - 20) x = W - 20 - w;
      return { x, y: r.top + r.height / 2 - h / 2, w, h };
    }
    if (wide) {
      let x = Math.max(r.right + 46, W * 0.575);
      if (x + w > W - 26) x = W - 26 - w;
      return { x, y: r.top + r.height / 2 - h / 2, w, h };
    }
    if (coarse) {
      /* on a phone the glyph takes the top right corner of its section, in the
         air above the heading, where it never lands on a title or a paragraph */
      const bw = 150, bh = 74;
      const sec = el.closest('section[id]');
      const top = sec ? sec.getBoundingClientRect().top : r.top;
      return { x: W - bw - 12, y: top + 22, w: bw, h: bh };
    }
    const bw = Math.min(250, W - 88);
    return { x: (W - bw) / 2, y: r.top + r.height / 2 - (bw * 0.46) / 2, w: bw, h: bw * 0.46 };
  }

  /* put a mark's offsets on the particles: the ones nearest the mark take the
     shape, the rest stay loose and only feel the well */
  function applyOffsets(pts, n, b, animate) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (!pts) {
      const R = Math.min(b.w, b.h) * 0.52;
      for (let i = LOOSE; i < LOOSE + n; i++) {
        const p = P[i], a = i * 2.399963, rr = R * Math.sqrt(((i - LOOSE) + 0.5) / n) * 1.02;
        const ox = Math.cos(a) * rr, oy = Math.sin(a) * rr * 0.72;
        if (animate) { p.px = p.ox; p.py = p.oy; } else { p.ox = ox; p.oy = oy; }
        p.tox = ox; p.toy = oy;
      }
      if (animate) morphStart = performance.now(), morphing = true;
      return;
    }
    const pool = P.slice(LOOSE);
    const np = pts.length;
    /* a stable assignment: sort the pool by angle around the mark once, then
       walk it in order, so the same particle tends to keep the same place in
       the shape and the cross-fade has something to cross-fade */
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      p.px = p.ox; p.py = p.oy;
      if (i < n) {
        p.form = true;
        /* the shape is sampled evenly, not from the top: a glyph has more points
           than a phone has particles, and taking the first n of them would draw
           the first third of the drawing and nothing else */
        const q = np <= n ? i % np : Math.floor((i * np) / n);
        p.ox = (pts[q][0] - 0.5) * b.w;
        p.oy = (pts[q][1] - 0.5) * b.h;
      } else {
        p.form = false;
        p.ox = 0; p.oy = 0;
      }
      if (!animate) { p.px = p.ox; p.py = p.oy; }
    }
    morphFrom = animate ? performance.now() : 0;
    morphing = animate;
  }

  /* read the mark's geometry once and keep it in document space: the rect is a
     viewport fact that changes every frame the page scrolls, but the element's
     place in the document does not, so the scroll offset is all a frame needs */
  function measure() {
    if (!cur || !box) return;
    const r = cur.getBoundingClientRect();
    curTop = r.top + window.scrollY;
    curBottom = r.bottom + window.scrollY;
    const nb = boxFor(cur, box.w, box.h, cur.dataset.dustKind || (box.w > 200 ? 'motif' : 'word'));
    box.x = nb.x; box.y = nb.y;
    boxDocX = nb.x; boxDocY = nb.y + window.scrollY;
  }

  function setMark(el, pts, n, kind, animate) {
    if (pts) { lastPts = pts; lastN = Math.min(n, FORM); lastKind = kind; }
    else { n = lastN || FORM; kind = lastKind || kind; }
    cur = el;
    box = boxFor(el, kind === 'motif' ? 306 : 150, kind === 'motif' ? 152 : 26, kind);
    geoAt = 0;
    measure();
    applyOffsets(pts, Math.min(n, FORM), box, !!animate);
    if (!well.has) {
      well.x = well.gx = box.x + box.w / 2;
      well.y = well.gy = box.y + box.h / 2;
      well.has = true;
    }
    kick();
  }

  function kick() {
    calm = 0;
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }

  function frame(now) {
    raf = 0;
    /* a finger on the glass is the one time the field has to keep up with the
       hand, so a gesture and a shape change run at display rate. At rest the
       field is a slow drift and the eye reads the same motion at 25 frames,
       which is where a phone can afford it. */
    const live_gesture = held || morphing;
    if (coarse && !live_gesture && now - lastPaint < 40) { raf = requestAnimationFrame(frame); return; }
    lastPaint = now;
    const dt = last ? Math.min(48, now - last) : 16;
    last = now;
    const t = now / 1000;
    if (prevRect) ctx.clearRect(prevRect[0], prevRect[1], prevRect[2] - prevRect[0], prevRect[3] - prevRect[1]);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;

    if (morphing) {
      if (now - morphFrom > MORPH) morphing = false;
    }
    const m = morphing ? Math.min(1, (now - morphFrom) / MORPH) : 1;
    const me = 1 - Math.pow(1 - m, 3);

    /* the mark stays with its heading while the page scrolls, without asking
       for a layout: translate the document-space geometry by the scroll offset,
       and re-read it twice a second to absorb a reveal or an image that lands */
    if (cur) {
      const sy = window.scrollY;
      if (curBottom - sy < -160 || curTop - sy > H + 160) { cur = null; }
      else {
        if (now > geoAt) { geoAt = now + 500; measure(); }
        box.x = boxDocX; box.y = boxDocY - sy;
      }
    }

    /* the well: one spring, two goals. Held, it follows the finger; released,
       it returns to the mark. Either way it travels, so the handoff is a path
       through space and not a jump. */
    if (held && ptr.on) { well.gx = ptr.x; well.gy = ptr.y; }
    else if (cur && box) { well.gx = box.x + box.w / 2; well.gy = box.y + box.h / 2; }
    else if (ptr.on) { well.gx = ptr.x; well.gy = ptr.y; }
    if (!well.has) { well.x = well.gx; well.y = well.gy; well.has = true; }
    well.vx = (well.vx + (well.gx - well.x) * WELL_K) * 0.8;
    well.vy = (well.vy + (well.gy - well.y) * WELL_K) * 0.8;
    well.x += well.vx * (dt / 16);
    well.y += well.vy * (dt / 16);

    let live = 0, motion = 0;

    for (let i = 0; i < MAX; i++) {
      const p = P[i];
      if (p.form) {
        /* target = the well plus this particle's place in the mark */
        const ox = p.px + (p.ox - p.px) * me;
        const oy = p.py + (p.oy - p.py) * me;
        const jx = SIN[((t * 20.7 + p.ph * 10.19) | 0) & 63] * 0.22;
        const tx = well.x + ox + jx;
        const ty = well.y + oy;
        p.vx = (p.vx + (tx - p.x) * p.k * 1.6) * 0.9;
        p.vy = (p.vy + (ty - p.y) * p.k * 1.6) * 0.9;
      } else {
        /* loose field: falls toward the well, harder close in, and the pull
           dies off entirely at the edge of its reach */
        const dx = well.x - p.x, dy = well.y - p.y;
        const d2 = dx * dx + dy * dy;
        const reach = wide ? 520 : 360;
        if (d2 < reach * reach) {
          const d = Math.sqrt(d2) || 1;
          const f = 1 - d / reach;
          const g = PULL * 3.4 * f * f;
          p.vx += (dx / d) * g + (-dy / d) * g * 0.3;
          p.vy += (dy / d) * g + (dx / d) * g * 0.3;
        }
        p.vx *= 0.975;
        p.vy *= 0.975;
      }

      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);
      if (p.form) { p.vx *= 0.965; p.vy *= 0.965; }

      const speed = Math.abs(p.vx) + Math.abs(p.vy);
      motion = Math.max(motion, speed);
      const want = p.form ? 0.92 : Math.min(0.34, speed * 0.9);
      p.a += (want - p.a) * (p.form ? 0.1 : 0.07);
      if (p.a >= 0.02) live++;
    }

    /* eight alpha bands, drawn without allocating: two sweeps over the pool */
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? 'rgb(255 226 196)' : 'rgb(233 236 242)';
      for (let b = 0; b < 8; b++) {
        ctx.globalAlpha = ((b + 1) / 8) * (pass ? 0.85 : 1);
        for (let i = 0; i < MAX; i++) {
          const p = P[i];
          if (p.a < 0.02 || (p.warm ? 1 : 0) !== pass) continue;
          const bi = p.a >= 0.9375 ? 7 : (p.a * 8) | 0;
          if (bi !== b) continue;
          const sz = Math.max(1, Math.round((p.form ? 1.6 : p.s) * dpr));
          const px = Math.round(p.x * dpr), py = Math.round(p.y * dpr);
          ctx.fillRect(px, py, sz, sz);
          if (px < bx0) bx0 = px;
          if (py < by0) by0 = py;
          if (px + sz > bx1) bx1 = px + sz;
          if (py + sz > by1) by1 = py + sz;
        }
      }
    }
    ctx.globalAlpha = 1;

    /* stop paying for frames once the field has settled and the well is home */
    prevRect = bx1 > bx0 ? [bx0 - 26, by0 - 26, bx1 + 26, by1 + 26] : null;
    if (live > 0 || motion > 0.06 || morphing || held) { calm = 0; raf = requestAnimationFrame(frame); }
    else { calm++; if (calm < 6) raf = requestAnimationFrame(frame); else { last = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); prevRect = null; } }
  }

  /* ---- input ----------------------------------------------------------- */
  window.addEventListener('pointermove', (e) => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
    if (held) kick();
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen' || e.button === 0) {
      held = true;
      ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true;
      kick();
    }
  }, { passive: true });
  const release = () => { if (held) { held = false; kick(); } };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  window.addEventListener('blur', release);

  /* touch has no hover, so the page hands the dust its own cue: as a section
     reaches the middle of the screen it becomes the mark, and the field gathers
     into that section's glyph. One state change per section, not a scroll-linked
     animation: the well springs there on its own and the page is not driving it. */
  if (coarse && 'IntersectionObserver' in window) {
    let seen = null;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const link = en.target.querySelector('.title-link');
        if (!link || seen === link) return;
        const r = link.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H) return;
        seen = link;
        if (link.__dustStep) link.__dustStep(true);
      });
    }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
    document.querySelectorAll('section[id]').forEach((sec) => io.observe(sec));
  }

  function bind(el, list, n, kind) {
    el.dataset.dustKind = kind;
    let idx = -1, lastEnter = 0;
    const step = (animate) => {
      idx = (idx + 1) % list.length;
      setMark(el, list[idx], n, kind, animate);
    };
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastEnter < 240) return;
      lastEnter = now;
      step(idx >= 0);
    });
    el.addEventListener('focus', () => { if (idx < 0) step(false); });
    el.__dustStep = step;
    /* a tap moves the well to the next mark; the particle keeps its momentum
       and the offsets cross-fade, so the shape turns rather than restarts */
    el.addEventListener('click', () => step(true));
  }

  const PROJECTS = { aimc: 'aimc', hv: 'evtol', kryos: 'stage', hestia: 'robot', slam: 'slam' };
  Object.entries(PROJECTS).forEach(([id, motif]) => {
    const section = document.getElementById(id);
    const link = section && section.querySelector('.title-link');
    if (!link) return;
    const marks = [SHAPE[motif]];
    const label = (link.textContent || '').trim();
    if (label) {
      const w = wordPoints(label, 320, 44, 24);
      if (w.length) marks.push(w);
    }
    bind(link, marks, FORM, 'motif');
  });

  const GLYPH = { mailto: 'envelope', linkedin: 'chain', github: 'branch' };
  document.querySelectorAll('footer a').forEach((a) => {
    const label = (a.textContent || '').trim();
    if (!label || label.length > 14) return;
    const href = (a.getAttribute('href') || '').toLowerCase();
    const key = Object.keys(GLYPH).find((k) => href.includes(k));
    const marks = [null];
    if (key) marks.push(SHAPE[GLYPH[key]]);
    bind(a, marks, Math.min(FORM, 460), 'word');
  });

  if (location.search.includes('dustdebug')) window.__dust = { P, well, get cur() { return cur; }, get box() { return box; }, log: [], mark: (sel) => { const el = document.querySelector(sel); if (el && el.__dustStep) { el.__dustStep(true); return 1; } return 0; } };

  fit();
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { fit(); if (cur && lastPts) setMark(cur, lastPts, lastN, lastKind, false); }, 180);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else { last = 0; kick(); }
  });
})();
