/* ---- dust ---------------------------------------------------------------
   A link on this page does not underline and it does not fade. Dust lying in
   the field is drawn into the shape of the thing being pointed at, holds as
   that shape, and falls back into the field when the pointer leaves. The
   particles are the same matter as the starfield behind them, which is why
   the form arrives out of the background instead of sitting on top of it as
   a widget.

   The shapes are drawn from what each section is about, not from an icon set:
   a crossbar array, four rotors on an X, a two-stage stack, a device with a
   waveform in it, a lattice in projection. The footer links gather into their
   own word instead.

   It costs nothing at rest: the loop runs only while something is forming or
   falling apart, and stops dead when the shape has settled. */

(function dust() {
  const canvas = document.getElementById('dust');
  if (!canvas) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  /* room, not pointer type, decides where the shape can sit: a wide window has
     a column to the right of a heading, a phone does not. The pointer only
     decides whether the shape is summoned or arrives with the section. */
  const wide = window.innerWidth >= 900;
  const COUNT = wide ? 1000 : 480;
  const WORD_COUNT = wide ? 760 : 400;

  /* ---- the shapes, each a point set in a unit box ---------------------- */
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
    /* a crossbar: six columns of drivers, five rows, a node at every crossing */
    aimc() {
      const out = [];
      const cols = 6, rows = 5;
      for (let i = 0; i < cols; i++) {
        const x = 0.08 + (0.84 * i) / (cols - 1);
        out.push(...line(x, 0.12, x, 0.88, 16));
        for (let j = 0; j < rows; j++) {
          const y = 0.12 + (0.76 * j) / (rows - 1);
          out.push(...ring(x, y, 0.014, 6));
        }
      }
      for (let j = 0; j < rows; j++) out.push(...line(0.08, 0.12 + (0.76 * j) / (rows - 1), 0.92, 0.12 + (0.76 * j) / (rows - 1), 22));
      return out;
    },
    /* four rotors on an X, seen from above */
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
    /* a two-stage stack: two hulls, an interstage, a bell, a pair of fins */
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
    /* a device outline with a speech-shaped trace running through it */
    robot() {
      const out = [];
      const r = 0.1;
      const x0 = 0.14, x1 = 0.86, y0 = 0.16, y1 = 0.84;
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
    /* a lattice in projection: eight corners, twelve edges, a few interior
       points, which is what a reconstructed surface looks like before it has
       been given a skin */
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
        const u = Math.random(), v = Math.random();
        const p = pts[0], q = pts[7];
        out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]);
      }
      return out;
    },
  };

  /* ---- a word, sampled off a canvas, for the footer links -------------- */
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
  let W = 0, H = 0, dpr = 1, raf = 0, t0 = 0, last = 0;
  let active = null, points = null, mode = null, box = null, count = 0, startedAt = 0, dying = false;

  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function boxFor(el, w, h, kind) {
    const r = el.getBoundingClientRect();
    if (kind === 'word') {
      let x = r.right + 18;
      if (x + w > W - 20) x = W - 20 - w;
      return { x, y: r.top + r.height / 2 - h / 2, w, h, behind: false };
    }
    if (wide) {
      /* in the open right-hand column, clear of the text measure, so the dust
         never has to share space with a line of type */
      let x = Math.max(r.right + 46, W * 0.575);
      if (x + w > W - 26) x = W - 26 - w;
      return { x, y: r.top + r.height / 2 - h / 2, w, h, behind: false };
    }
    const bw = Math.min(250, W - 88);
    return { x: (W - bw) / 2, y: r.top + r.height / 2 - (bw * 0.46) / 2, w: bw, h: bw * 0.46, behind: true };
  }

  /* the first positions are scattered through the field around the shape, so
     the dust converges inward from the page rather than fading up in place */
  function seed(b, n) {
    P.length = 0;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = (0.55 + Math.random() * 1.7) * Math.max(b.w, b.h);
      P.push({
        x: cx + Math.cos(a) * rad,
        y: cy + Math.sin(a) * rad * 0.8,
        vx: Math.cos(a) * 0.6,
        vy: Math.sin(a) * 0.6,
        tx: 0, ty: 0,
        k: 0.035 + Math.random() * 0.045,
        s: Math.random() < 0.12 ? 2.4 : 1.15 + Math.random() * 0.85,
        warm: Math.random() < 0.09,
        d: Math.random() * 0.26,
        ph: Math.random() * Math.PI * 2,
        a: 0,
      });
    }
  }

  function targets(b) {
    const n = points.length;
    for (let i = 0; i < P.length; i++) {
      const p = points[i % n];
      P[i].tx = b.x + p[0] * b.w;
      P[i].ty = b.y + p[1] * b.h;
    }
  }

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(48, now - last) : 16;
    last = now;
    const t = (now - startedAt) / 1000;
    ctx.clearRect(0, 0, W, H);
    if (!active || !points) return;

    /* the shape stays locked to its heading while the page scrolls */
    if (active && !dying) {
      const r = active.getBoundingClientRect();
      if (r.bottom < -80 || r.top > H + 80) { disperse(); }
      else { box = boxFor(active, box.w, box.h, mode); targets(box); }
    }

    const ease = dying ? 0.028 : 1;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const jx = Math.sin(t * 1.7 + p.ph) * 0.22;
      const jy = Math.cos(t * 1.3 + p.ph) * 0.22;
      const dx = p.tx + jx - p.x;
      const dy = p.ty + jy - p.y;
      p.vx = (p.vx + dx * p.k * ease) * 0.87;
      p.vy = (p.vy + dy * p.k * ease) * 0.87;
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);

      const want = dying ? 0 : 1;
      const ramp = Math.min(1, Math.max(0, (t - p.d) / 0.5));
      p.a += (want * (0.5 + 0.5 * ramp) - p.a) * 0.12;

      if (p.a > 0.01) {
        ctx.fillStyle = p.warm
          ? `rgba(255,226,196,${(p.a * 0.8).toFixed(3)})`
          : `rgba(233,236,242,${p.a.toFixed(3)})`;
        const s = box && box.behind ? p.s * 0.9 : p.s;
        ctx.fillRect(p.x, p.y, s, s);
      }
    }

    if (dying && t > 0.9) {
      ctx.clearRect(0, 0, W, H);
      P.length = 0; active = null; points = null; mode = null; dying = false; last = 0;
      return;
    }
    /* the shape is held with a slow jitter, so the loop keeps running while
       it is on screen; it stops the moment the dust has fallen away */
    raf = requestAnimationFrame(frame);
  }

  function run(el, pts, n, kind) {
    if (!pts || !pts.length) return;
    active = el;
    points = pts;
    mode = kind;
    count = n;
    box = boxFor(el, kind === 'word' ? 150 : 306, kind === 'word' ? 24 : 152, kind);
    seed(box, n);
    targets(box);
    startedAt = performance.now();
    dying = false;
    last = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function disperse() {
    if (!active || dying) return;
    dying = true;
    startedAt = performance.now();
    for (const p of P) {
      const a = Math.atan2(p.y - (box.y + box.h / 2), p.x - (box.x + box.w / 2)) + (Math.random() - 0.5) * 0.8;
      const r = Math.max(W, H) * (0.5 + Math.random() * 0.6);
      p.tx = box.x + box.w / 2 + Math.cos(a) * r;
      p.ty = box.y + box.h / 2 + Math.sin(a) * r;
      p.k = 0.006 + Math.random() * 0.006;
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function bindLink(el, pts, n, kind) {
    /* a finger produces pointerenter too, so touch is filtered out here rather
       than by a media query: any real pointer may summon the shape */
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      run(el, pts, n, kind);
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      disperse();
    });
    /* a second press gathers it again: the shape is a repeatable act, not a
       one-off reveal */
    el.addEventListener('click', () => { run(el, pts, n, kind); });
  }

  /* project titles: the shape of the thing the section is about */
  const PROJECTS = { aimc: 'aimc', hv: 'evtol', kryos: 'stage', hestia: 'robot', slam: 'slam' };
  Object.entries(PROJECTS).forEach(([id, motif]) => {
    const section = document.getElementById(id);
    if (!section) return;
    const link = section.querySelector('.title-link');
    if (!link) return;
    bindLink(link, MOTIF[motif](), COUNT, 'motif');
  });

  /* footer links: the dust gathers into the word itself */
  document.querySelectorAll('footer a').forEach((a) => {
    const label = (a.textContent || '').trim();
    if (!label || label.length > 14) return;
    const pts = wordPoints(label, 150, 24, 11);
    if (pts.length) bindLink(a, pts, WORD_COUNT, 'word');
  });

  /* a phone has no hover, so the shape forms as the heading arrives instead */
  if (!wide && 'IntersectionObserver' in window) {
    const seen = new WeakSet();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting || seen.has(e.target)) return;
        seen.add(e.target);
        const id = e.target.closest('section')?.id;
        const motif = PROJECTS[id];
        if (!motif) return;
        run(e.target, MOTIF[motif](), COUNT, 'motif');
        setTimeout(() => disperse(), 2600);
      });
    }, { threshold: 0.85 });
    document.querySelectorAll('section .title-link').forEach((el) => io.observe(el));
  }

  fit();
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      fit();
      if (active && !dying) { box = boxFor(active, box.w, box.h, mode); seed(box, count); targets(box); startedAt = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
    }, 180);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else if (active && !dying) { startedAt = performance.now(); last = 0; if (!raf) raf = requestAnimationFrame(frame); }
  });
})();
