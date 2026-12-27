/* Sections drawn at the level the system was engineered.
   SLAM swarm: a spinnable voxel map with the lidar fan, the controller and the mesh. */

/* Engraved plates. A technical drawing printed from a plate has tonal depth
   inside its masses: the light falls across a filled shape, the bottom of it
   sits in its own shadow, and a fine line texture runs through the large
   fields. A flat fill reads as a vector schematic; this is what makes it read
   as a plate. Small marks are left crisp, which is also what the engraver did:
   hatching belongs to the masses, never to the lettering. */
(() => {
  const P = CanvasRenderingContext2D.prototype;
  const fillRect = P.fillRect;
  const flat = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/;
  const ramps = new Map();
  const hatches = new WeakMap();

  function hatchFor(ctx) {
    let pat = hatches.get(ctx);
    if (pat) return pat;
    const tile = document.createElement('canvas');
    tile.width = 6; tile.height = 6;
    const t = tile.getContext('2d');
    t.strokeStyle = 'rgba(233,236,242,0.16)';
    t.lineWidth = 0.7;
    t.beginPath();
    t.moveTo(-1, 7); t.lineTo(7, -1);
    t.stroke();
    pat = ctx.createPattern(tile, 'repeat');
    hatches.set(ctx, pat);
    return pat;
  }

  P.fillRect = function (x, y, w, h) {
    this.__lastFill = [x, y, w, h];
    if (w >= 26 && h >= 14) {
      const m = flat.exec(this.fillStyle);
      if (m) {
        const a = m[4] === undefined ? 1 : parseFloat(m[4]);
        if (a > 0.05 && a < 0.995) {
          const r = +m[1], g = +m[2], b = +m[3];
          const key = Math.round(x) + ',' + Math.round(y) + ',' + Math.round(w) + ',' + Math.round(h) + ',' + r + ',' + g + ',' + b + ',' + a;
          let ramp = ramps.get(key);
          if (!ramp) {
            ramp = this.createLinearGradient(x, y, x, y + h);
            const up = (v, k) => Math.max(0, Math.min(255, Math.round(v * k)));
            ramp.addColorStop(0, `rgba(${up(r, 1.28)},${up(g, 1.28)},${up(b, 1.26)},${a})`);
            ramp.addColorStop(0.38, `rgba(${r},${g},${b},${a})`);
            ramp.addColorStop(1, `rgba(${up(r, 0.74)},${up(g, 0.74)},${up(b, 0.76)},${a})`);
            if (ramps.size > 1400) ramps.clear();
            ramps.set(key, ramp);
          }
          const prev = this.fillStyle;
          this.fillStyle = ramp;
          fillRect.call(this, x, y, w, h);
          if (w >= 70 && h >= 34 && a >= 0.1) {
            this.fillStyle = hatchFor(this);
            this.globalAlpha = 0.16;
            fillRect.call(this, x, y, w, h);
            this.globalAlpha = 1;
          }
          this.fillStyle = prev;
          return;
        }
      }
    }
    return fillRect.apply(this, arguments);
  };
})();

/* A figure that animates on its own is drawn at thirty frames a second on a touch
   device. Every one of these scenes runs for many seconds and the motion in them is
   slow, so the step is invisible, and it leaves a phone half the drawing work for the
   same picture. On a fine pointer nothing changes. */
const COARSE = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
const FIGURE_STEP = COARSE ? 32 : 0;

/* Nothing animates off screen. A drawing that is not in view gives its frame
   budget back, so every drawing that is in view keeps a full 60 fps instead of
   sharing one budget across the whole page. */
function whenVisible(el, start, stop) {
  if (!('IntersectionObserver' in window)) { start(); return; }
  let on = false;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && !on) { on = true; start(); }
      else if (!e.isIntersecting && on) { on = false; stop(); }
    }
  }, { rootMargin: '240px' });
  io.observe(el);
}

const SLAM = {
  voxels: {
    t: 'The map',
    b: 'A 3-D voxel occupancy grid, 0.5 m to an edge, a hit count per voxel, occupied at two hits. The grid is what gets fused between drones, gossiped over the radio and exported as a mesh. It is also why the surface is coarse: a voxel needs two hits before it counts, so every face arrives quantised to half a metre.',
    arch: 'Constraint: the grid stores hits only. It never marks space as free, so there is no carving and no log-odds, and a wall top seen only from below is a lower bound on its height.',
  },
  lidar: {
    t: 'The sensor',
    b: 'Seventy-two azimuths by twelve elevations, from 70 degrees below the horizon to 18 above, fourteen metres of range. The downward beams see terrain, the upward beams see structure, and adjacent downward beams that land on the same smooth surface are interpolated so the ground is covered between rings.',
    arch: 'Constraint: the matcher does not read the occupied voxels directly. It reads a cell-resolution top surface built from the same hit points, so the map that is fused and the map that is matched are two different objects.',
  },
  controller: {
    t: 'Flight',
    b: 'A cascade controller on the flight dynamics holds altitude, follows terrain at 2.5 m of clearance and climbs over anything it can clear. The world is a 50 by 35 m height field with 0 to 9 m of terrain, a 7 m ridge with a saddle, and obstacles at 4.5, 6, 8 and 9 m that a drone can overfly.',
    arch: 'Constraint: an 18 to 20 m wall or pillar sits above the 16 m flight ceiling, so it blocks. Nothing in the swarm routes around it; the map records it and the operator sees it.',
  },
  mesh: {
    t: 'The mesh',
    b: 'Telemetry crosses a simulated radio with path loss, terrain line of sight, packet loss, latency and jitter. The map is gossiped as deltas: at 0.5 m voxels the map changes by about 1600 voxels per tick per drone, which runs the link at 62 percent airtime with 19 percent frame loss.',
    arch: 'Trade-off: capping the delta at 1000 voxels brings airtime to 42 percent and delivery to 0.83, and costs pose error, which moves from 0.56 m to 1.16 m because the cap drops updates instead of compressing them.',
  },
  export: {
    t: 'The output',
    b: 'Axis-aligned cubes on the voxel lattice, exposed faces only, written as OBJ and PLY: 37,338 vertices and 39,278 quads for the OBJ, 28,253 points for the PLY. The swarm and its mesh are implementation; the fused picture and the file are the deliverable.',
    arch: 'Constraint: geometry on a voxel lattice is a vector file, not a surface reconstruction. It has no normals worth shading and no smoothing to give.',
  },
  accuracy: {
    t: 'What it costs',
    b: 'Across four seeds at 0.5 m voxels, pose error runs 0.56 to 1.52 m and the median absolute elevation error on the aligned area runs 0.32 to 1.01 m. The elevation map this replaced scored 0.10 to 0.22 m on the same measure.',
    arch: 'Stated plainly in the repository: at metres, this is a reconstruction you can look at, not a deliverable where centimetres matter.',
  },
};

function spinSlam(canvas, out) {
  const ctx = canvas.getContext('2d');
  const MONO = (px) => `500 ${px}px "GT America", system-ui, sans-serif`;
  let W = 1200, H = 672, dpr = 1, compact = false;
  let yaw = -0.58, pitch = 0.90, drag = null, moved = 0, anchors = [], queued = false;

  const R = mulberry(20260419);
  const ground = (x, y) => {
    let h = 1.15 * Math.sin(x * 0.17) + 0.85 * Math.cos(y * 0.23) + 0.6 * Math.sin((x + y) * 0.11);
    h += 2.6 * Math.exp(-Math.pow((x + 7) / 7.5, 2)) + 1.9 * Math.exp(-Math.pow((y - 5) / 6.5, 2));
    h += 4.4 * Math.exp(-Math.pow(x / 3.1, 2)) * (1 - 0.62 * Math.exp(-Math.pow(y / 4.5, 2)));
    return Math.max(0.1, h);
  };
  // [x0, x1, y0, y1, height above the local ground]
  const SOLID = [
    [-2.6, 2.2, -17, -6.5, 19],
    [10.2, 13.4, -5, 10, 18],
    [5.6, 8.2, -15.5, -13.2, 20],
    [-9.5, -6.5, 4.5, 7.5, 9],
    [1.5, 4.5, 6.0, 9.0, 6],
    [-16, -13, -9, -6, 4.5],
    [15, 18, -12, -9, 8],
  ];
  const inSolid = (x, y, z) => SOLID.some(([x0, x1, y0, y1, h]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z <= ground(x, y) + h);

  /* scanned ground: cubes on the terrain, in patches, as a scan returns them */
  const scan = [];
  for (let i = 0; i < 420; i++) {
    const cx = -25 + R() * 50, cy = -17.5 + R() * 35;
    if (SOLID.some(([x0, x1, y0, y1]) => cx > x0 - 1.5 && cx < x1 + 1.5 && cy > y0 - 1.5 && cy < y1 + 1.5)) continue;
    scan.push([Math.round(cx / 0.5) * 0.5, Math.round(cy / 0.5) * 0.5, ground(cx, cy) - 0.5, 0.22 + R() * 0.18]);
  }

  /* terrain contours, precomputed as level sets */
  const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const contours = LEVELS.map(() => []);
  for (let i = 0; i < 100; i++) for (let j = 0; j < 70; j++) {
    const x0 = -25 + i * 0.5, y0 = -17.5 + j * 0.5, x1 = x0 + 0.5, y1 = y0 + 0.5;
    const c = [ground(x0, y0), ground(x1, y0), ground(x1, y1), ground(x0, y1)];
    const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    LEVELS.forEach((L, li) => {
      for (let k = 0; k < 4; k++) {
        const a = c[k], b = c[(k + 1) % 4];
        if ((a < L && b >= L) || (b < L && a >= L)) {
          const f = (L - a) / (b - a);
          const pa = pts[k], pb = pts[(k + 1) % 4];
          contours[li].push([pa[0] + (pb[0] - pa[0]) * f, pa[1] + (pb[1] - pa[1]) * f]);
        }
      }
    });
  }

  /* flight paths */
  const PATHS = [
    { cx: -3, cy: -1, rx: 14, ry: 10, z: 12.5, ph: 0.4, tag: 'A' },
    { cx: 2, cy: 2, rx: 9, ry: 7, z: 15.0, ph: 2.1, tag: 'B' },
    { cx: -8, cy: 5, rx: 17, ry: 8, z: 10.5, ph: 4.0, tag: 'C' },
  ];
  const droneAt = (p, ph) => {
    const a = p.ph + ph;
    const x = p.cx + Math.cos(a) * p.rx, y = p.cy + Math.sin(a) * p.ry;
    return [x, y, Math.max(p.z, ground(x, y) + 6)];
  };
  const drones = PATHS.map((p) => droneAt(p, 0));

  let cam = { f: 600, cx: 0, cy: 0, dist: 78, cp: 1, sp: 1, cyaw: 1, syaw: 0 };
  const proj = (x, y, z) => {
    const xr = x * cam.cyaw - y * cam.syaw;
    const yr = x * cam.syaw + y * cam.cyaw;
    const yc = yr * cam.cp - z * cam.sp;
    const zc = yr * cam.sp + z * cam.cp;
    const d = cam.dist + yc;
    if (d < 4) return null;
    return [cam.cx + cam.f * xr / d, cam.cy - cam.f * zc / d, d];
  };
  const area = (q) => {
    let s = 0;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  };

  function paint() {
    queued = false;
    cam.cyaw = Math.cos(yaw); cam.syaw = Math.sin(yaw);
    cam.cp = Math.cos(pitch); cam.sp = Math.sin(pitch);
    cam.dist = compact ? 82 : 76;

    /* frame the ground footprint; structures rise inside it */
    let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
    for (const [x, y] of [[-25, -17.5], [25, -17.5], [25, 17.5], [-25, 17.5]]) {
      const xr = x * cam.cyaw - y * cam.syaw, yr = x * cam.syaw + y * cam.cyaw;
      const d = cam.dist + yr * cam.cp;
      umin = Math.min(umin, xr / d); umax = Math.max(umax, xr / d);
      vmin = Math.min(vmin, yr * cam.sp / d); vmax = Math.max(vmax, yr * cam.sp / d);
    }
    vmax += (compact ? 0.42 : 0.13) * (vmax - vmin);
    cam.f = Math.min(W * (compact ? 0.95 : 0.93) / (umax - umin), H * (compact ? 0.80 : 0.90) / (vmax - vmin));
    cam.cx = W / 2 - cam.f * (umax + umin) / 2;
    cam.cy = H / 2 + cam.f * (vmax + vmin) / 2 + H * (compact ? 0.02 : 0.035);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04060b';
    ctx.fillRect(0, 0, W, H);
    const P = (p) => proj(p[0], p[1], p[2]);
    const items = [];
    const quad = (pts, fill, stroke, width) => {
      if (pts.some((p) => !p)) return;
      const d = pts.reduce((s, p) => s + p[2], 0) / pts.length;
      items.push({ d, f: () => {
        ctx.beginPath();
        pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) {
          // a filled box takes a dark edge so the fill step does the separating; an unfilled quad is
          // line work and keeps its stroke at full strength
          const rim = fill && /^rgba\(\s*2[0-9][0-9]/.test(String(stroke));
          ctx.strokeStyle = rim ? 'rgba(0,0,0,0.5)' : stroke;
          ctx.lineWidth = width || 0.6; ctx.stroke();
        }
      } });
    };
    const seg = (a, b, stroke, width, dash) => {
      if (!a || !b) return;
      const d = (a[2] + b[2]) / 2;
      items.push({ d, f: () => {
        ctx.save();
        if (dash) ctx.setLineDash(dash);
        ctx.strokeStyle = stroke; ctx.lineWidth = width || 0.8;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.restore();
      } });
    };

    /* base slab under the height field: the boundary reads as a section cut */
    quad([P([-25, -17.5, -0.45]), P([25, -17.5, -0.45]), P([25, 17.5, -0.45]), P([-25, 17.5, -0.45])], 'rgba(15,20,29,0.96)', hair(0.20), 0.9);

    /* terrain: hypsometric tint, then contours you can read */
    const nx = compact ? 10 : 16, ny = compact ? 8 : 12;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x0 = -25 + i * 50 / nx, x1 = -25 + (i + 1) * 50 / nx;
      const y0 = -17.5 + j * 35 / ny, y1 = -17.5 + (j + 1) * 35 / ny;
      const hm = (ground(x0, y0) + ground(x1, y1) + ground(x1, y0) + ground(x0, y1)) / 4;
      const q = [P([x0, y0, ground(x0, y0)]), P([x1, y0, ground(x1, y0)]), P([x1, y1, ground(x1, y1)]), P([x0, y1, ground(x0, y1)])];
      const t = Math.min(1, hm / 8);
      quad(q, `rgba(${96 + 40 * t | 0},${126 + 44 * t | 0},${168 + 40 * t | 0},${0.10 + 0.20 * t})`, hair(0.07), 0.5);
    }
    contours.forEach((segs, li) => {
      const strong = li % 3 === 0;
      const al = strong ? 0.50 : 0.26;
      const wdt = strong ? 1.0 : 0.65;
      for (let k = 0; k + 1 < segs.length; k += 2) {
        seg(P([segs[k][0], segs[k][1], LEVELS[li]]), P([segs[k + 1][0], segs[k + 1][1], LEVELS[li]]), hair(al), wdt);
      }
    });

    /* the flight ceiling */
    (() => {
      const z = 16;
      const c = [[-25, -17.5], [25, -17.5], [25, 17.5], [-25, 17.5]].map(([x, y]) => P([x, y, z]));
      if (c.some((p) => !p)) return;
      items.push({ d: 1e6, f: () => {
        ctx.save(); ctx.setLineDash([3, 6]);
        ctx.strokeStyle = hair(0.14); ctx.lineWidth = 0.8;
        ctx.beginPath();
        c.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.stroke(); ctx.restore();
      } });
    })();

    /* solids: occupied cells, stacked in Z */
    const CELL = 0.5;
    for (const [x0, x1, y0, y1, h] of SOLID) {
      const gA = ground(x0, y0), gB = ground(x1, y1);
      const top = (gA + gB) / 2 + h;
      // top face: slices across x, lattice along y
      for (let x = x0; x < x1 - 1e-6; x += CELL) {
        const xe = Math.min(x1, x + CELL);
        const t = Math.round((x - x0) / CELL) % 2 ? 0.30 : 0.24;
        quad([P([x, y0, top]), P([xe, y0, top]), P([xe, y1, top]), P([x, y1, top])], `rgba(186,206,234,${t})`, 'rgba(6,9,14,0.55)', 0.5);
      }
      for (let y = y0; y <= y1 + 1e-6; y += CELL) {
        seg(P([x0, y, top]), P([x1, y, top]), 'rgba(8,11,17,0.35)', 0.4);
      }
      // side faces, drawn only when they face the camera
      const faces = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
      for (const [ax, ay, bx, by] of faces) {
        const ga = ground(ax, ay), gb = ground(bx, by);
        const probe = [P([ax, ay, top]), P([bx, by, top]), P([bx, by, ga]), P([ax, ay, ga])];
        if (probe.some((p) => !p) || area(probe) <= 0) continue;
        const zBase = Math.min(ga, gb);
        for (let z = zBase; z < top - 1e-6; z += CELL) {
          const zt = Math.min(top, z + CELL);
          const row = Math.round((z - zBase) / CELL) % 2 ? 0.26 : 0.20;
          quad([P([ax, ay, z]), P([bx, by, z]), P([bx, by, zt]), P([ax, ay, zt])], `rgba(168,190,222,${row})`, 'rgba(6,9,14,0.5)', 0.5);
        }
        const len = Math.hypot(bx - ax, by - ay);
        for (let s = CELL; s < len; s += CELL) {
          const fx = ax + (bx - ax) * s / len, fy = ay + (by - ay) * s / len;
          seg(P([fx, fy, zBase]), P([fx, fy, top]), 'rgba(8,11,17,0.30)', 0.4);
        }
      }
    }

    /* scanned ground cubes */
    for (const [x, y, z, a] of scan) {
      const c = [];
      for (const [dx, dy, dz] of [[0, 0, 0], [0.5, 0, 0], [0.5, 0.5, 0], [0, 0.5, 0], [0, 0, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0.5], [0, 0.5, 0.5]]) {
        const p = P([x + dx, y + dy, z + dz]);
        if (!p) { c.length = 0; break; }
        c.push(p);
      }
      if (c.length < 8) continue;
      const d = (c[0][2] + c[6][2]) / 2;
      items.push({ d, f: () => {
        for (const [a1, b1, c1, d1, m] of [[4, 5, 6, 7, 1], [1, 2, 6, 5, 0.66], [2, 3, 7, 6, 0.5]]) {
          ctx.beginPath();
          ctx.moveTo(c[a1][0], c[a1][1]);
          ctx.lineTo(c[b1][0], c[b1][1]);
          ctx.lineTo(c[c1][0], c[c1][1]);
          ctx.lineTo(c[d1][0], c[d1][1]);
          ctx.closePath();
          ctx.fillStyle = `rgba(196,216,244,${a * m * 1.5})`;
          ctx.fill();
        }
      } });
    }

    /* flight paths */
    for (const p of PATHS) {
      for (let k = 0; k < 72; k++) {
        const a0 = k / 72 * Math.PI * 2, a1 = (k + 1) / 72 * Math.PI * 2;
        seg(P(droneAt(p, a0)), P(droneAt(p, a1)), 'rgba(150,190,240,0.16)', 0.7, k % 2 ? [3, 5] : null);
      }
    }

    /* drones and their scans */
    drones.forEach((D, i) => {
      const [x, y, z] = D;
      const gz = ground(x, y);
      seg(P([x, y, gz]), P([x, y, z]), 'rgba(150,180,220,0.22)', 0.7, [2, 3]);
      const sp = P([x, y, gz]);
      if (sp) items.push({ d: sp[2] - 0.01, f: () => {
        ctx.strokeStyle = 'rgba(150,180,220,0.30)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 6, 2.8, 0, 0, 7); ctx.stroke();
      } });
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const rx = x + sx * 1.2, ry = y + sy * 1.2;
        seg(P([x, y, z + 0.06]), P([rx, ry, z + 0.06]), hair(0.62), 1.5);
        const rim = [];
        for (let k = 0; k < 16; k++) {
          const an = k / 16 * Math.PI * 2;
          const p = P([rx + Math.cos(an) * 0.66, ry + Math.sin(an) * 0.66, z + 0.12]);
          if (!p) { rim.length = 0; break; }
          rim.push(p);
        }
        if (rim.length) {
          const d = rim[0][2] - 0.5;
          items.push({ d, f: () => {
            ctx.beginPath();
            rim.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
            ctx.closePath();
            ctx.fillStyle = 'rgba(206,226,252,0.16)'; ctx.fill();
            ctx.strokeStyle = hair(0.62); ctx.lineWidth = 1; ctx.stroke();
          } });
        }
      }
      const bp = [[x - 0.6, y - 0.6], [x + 0.6, y - 0.6], [x + 0.6, y + 0.6], [x - 0.6, y + 0.6]].map(([px, py]) => P([px, py, z + 0.14]));
      if (bp.every(Boolean)) {
        const d = (bp[0][2] + bp[2][2]) / 2 - 0.4;
        items.push({ d, f: () => {
          ctx.beginPath();
          bp.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.closePath();
          ctx.fillStyle = 'rgba(240,246,255,0.97)'; ctx.fill();
        } });
      }
      // coverage: the footprint the sweep reaches on the terrain, then a sample of rays
      (() => {
        const ring = [];
        for (let k = 0; k < 24; k++) {
          const an = k / 24 * Math.PI * 2;
          const px = x + Math.cos(an) * 13, py = y + Math.sin(an) * 13;
          const q = P([px, py, ground(px, py) + 0.05]);
          if (!q) return;
          ring.push(q);
        }
        items.push({ d: ring[0][2] + 3, f: () => {
          ctx.save(); ctx.setLineDash([2, 4]);
          ctx.strokeStyle = 'rgba(120,190,255,0.16)'; ctx.lineWidth = 0.8;
          ctx.beginPath();
          ring.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
          ctx.closePath(); ctx.stroke(); ctx.restore();
        } });
      })();
      // lidar: six azimuths by four elevations, with the returns drawn as points
      const r = mulberry(700 + i);
      for (let a = 0; a < 6; a++) for (let e = 0; e < 4; e++) {
        const az = (a / 6) * Math.PI * 2 + i * 0.7, el = (-70 + e * 29) * Math.PI / 180;
        let hit = null;
        for (let s = 0.8; s <= 14; s += 0.6) {
          const px = x + Math.cos(az) * Math.cos(el) * s, py = y + Math.sin(az) * Math.cos(el) * s, pz = z + Math.sin(el) * s;
          if (pz <= ground(px, py) || inSolid(px, py, pz)) { hit = [px, py, pz]; break; }
        }
        if (!hit) hit = [x + Math.cos(az) * Math.cos(el) * 14, y + Math.sin(az) * Math.cos(el) * 14, z + Math.sin(el) * 14];
        const A = P([x, y, z - 0.1]), B = P(hit);
        seg(A, B, `rgba(96,190,255,${0.10 + 0.14 * r()})`, 0.8);
        if (B) items.push({ d: B[2] - 0.6, f: () => {
          ctx.fillStyle = 'rgba(150,220,255,0.95)';
          ctx.beginPath(); ctx.arc(B[0], B[1], 1.5, 0, 7); ctx.fill();
        } });
      }
      seg(P([x, y, z]), P([21, 14, 2.2]), 'rgba(255,190,110,0.42)', 1, [2, 4]);
    });

    /* ground station */
    (() => {
      const a = P([21, 14, 0]), b = P([21, 14, 2.2]);
      if (a && b) items.push({ d: a[2] - 1, f: () => {
        ctx.strokeStyle = hair(0.55); ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.fillStyle = 'rgba(255,196,120,1)';
        ctx.beginPath(); ctx.arc(b[0], b[1], 2.6, 0, 7); ctx.fill();
      } });
    })();

    items.sort((p, q) => q.d - p.d);
    for (const it of items) it.f();

    /* annotation: two balanced margin columns, slot order following the anchors
       so no two leaders on a side cross, and each label takes the nearer margin */
    anchors = [];
    const list = [
      { id: 'voxels', p: [SOLID[0][0], -11, ground(SOLID[0][0], -11) + 15], t: compact ? '0.5 m VOXEL' : '0.5 m VOXEL · 2 HITS' },
      { id: 'lidar', p: [drones[0][0], drones[0][1], drones[0][2] + 1.2], t: compact ? 'LIDAR 72 × 12 · 14 m' : 'LIDAR · 72 AZ × 12 EL · 14 m' },
      { id: 'accuracy', p: [-19, 13, ground(-19, 13) + 1.2], t: 'POSE σ 0.56–1.52 m' },
      { id: 'controller', p: [drones[1][0], drones[1][1], drones[1][2] - 2.4], t: compact ? 'CASCADE · 2.5 m' : 'CASCADE · 2.5 m CLEARANCE' },
      { id: 'mesh', p: [21, 14, 2.6], t: 'MESH · 19 % LOSS' },
      { id: 'export', p: [SOLID[2][0], SOLID[2][3], ground(6, -14) + 21], t: 'OBJ / PLY' },
    ].filter((m) => !compact || ['voxels', 'lidar', 'controller', 'mesh'].includes(m.id))
      .map((m) => ({ ...m, s: P(m.p) }))
      .filter((m) => m.s)
      .sort((a, b) => a.s[0] - b.s[0]);
    const leftC = [], rightC = [];
    list.forEach((m) => (m.s[0] < W / 2 ? leftC : rightC).push(m));
    const target = Math.ceil(list.length / 2);
    const from = leftC.length > rightC.length ? leftC : rightC;
    const to = from === leftC ? rightC : leftC;
    while (from.length > target && from.length - to.length > 1) {
      let bestI = 0, bestCost = 1e9;
      from.forEach((m, i) => {
        const cost = Math.abs(m.s[0] - W / 2);
        if (cost < bestCost) { bestCost = cost; bestI = i; }
      });
      to.push(from.splice(bestI, 1)[0]);
    }
    const columns = [leftC, rightC];
    ctx.font = MONO(compact ? 9 : 10);
    columns.forEach((col, ci) => {
      const side = ci === 0 ? 'left' : 'right';
      const x = side === 'left' ? (compact ? 10 : 16) : W - (compact ? 10 : 16);
      const n = col.length;
      col.sort((a, b) => a.s[1] - b.s[1]).forEach((m, i) => {
        const y = Math.round(H * ((compact ? 0.15 : 0.5) + (i - (n - 1) / 2) * (compact ? 0.085 : 0.115)));
        const tx = side === 'left' ? x + 6 : x - 6;
        ctx.strokeStyle = hair(0.36); ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(m.s[0], m.s[1]); ctx.lineTo(tx, y - 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 1); ctx.stroke();
        ctx.fillStyle = hair(0.9);
        ctx.beginPath(); ctx.arc(m.s[0], m.s[1], 1.8, 0, 7); ctx.fill();
        ctx.textAlign = side === 'left' ? 'left' : 'right';
        ctx.fillStyle = hair(0.82);
        ctx.fillText(m.t, tx, y);
        anchors.push({ id: m.id, x: m.s[0], y: m.s[1] });
      });
    });

    const cl = P([-25, 17.5, 16]);
    if (cl) {
      ctx.font = MONO(9); ctx.textAlign = 'left'; ctx.fillStyle = hair(0.42);
      ctx.fillText('16 m CEILING', Math.max(6, cl[0] + 4), cl[1] - 6);
    }
    // scale bar
    const y = H - 18;
    ctx.strokeStyle = hair(0.42); ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W - 100, y); ctx.lineTo(W - 24, y);
    ctx.moveTo(W - 100, y - 3); ctx.lineTo(W - 100, y + 3);
    ctx.moveTo(W - 24, y - 3); ctx.lineTo(W - 24, y + 3);
    ctx.stroke();
    ctx.font = MONO(9); ctx.fillStyle = hair(0.42); ctx.textAlign = 'center';
    ctx.fillText('10 m', W - 62, y - 7);
    // axis triad
    const o = [compact ? W - 36 : W - 46, compact ? 44 : 38];
    for (const [b, nm] of [[[4, 0, 0], 'X'], [[0, 4, 0], 'Y'], [[0, 0, 4], 'Z']]) {
      const p0 = proj(0, 0, 0), p1 = proj(b[0], b[1], b[2]);
      if (!p0 || !p1) continue;
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
      const len = Math.hypot(dx, dy) || 1;
      ctx.strokeStyle = hair(0.42); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(o[0] + dx / len * 15, o[1] + dy / len * 15); ctx.stroke();
      ctx.font = MONO(8.5); ctx.fillStyle = hair(0.5); ctx.textAlign = 'center';
      ctx.fillText(nm, o[0] + dx / len * 24, o[1] + dy / len * 24 + 3);
    }
  }

  function requestPaint() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }

  function fit() {
    const r = canvas.getBoundingClientRect();
    if (!Math.round(r.width)) return false;
    compact = r.width < 640;
    W = compact ? 400 : 1200;
    H = compact ? 560 : 672;
    dpr = Math.min(2, Math.max(1, Math.round((window.devicePixelRatio || 1) * 10) / 10));
    canvas.style.aspectRatio = W + ' / ' + H;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    return true;
  }

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    moved = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.0075;
    pitch = Math.min(1.24, Math.max(0.22, pitch + dy * 0.005));
    requestPaint();
  });
  const end = (e) => {
    if (!drag) return;
    drag = null;
    if (moved < 8) {
      const r = canvas.getBoundingClientRect();
      const k = W / r.width;
      const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
      let best = null, bd = 1e9;
      for (const a of anchors) {
        const d = Math.hypot(a.x - x, a.y - y);
        if (d < bd) { bd = d; best = a; }
      }
      if (best && bd < 80) out.show(SLAM[best.id]);
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', () => { drag = null; });

  let tmr = 0;
  addEventListener('resize', () => {
    clearTimeout(tmr);
    tmr = setTimeout(() => { if (fit()) requestPaint(); }, 120);
  });

  if (fit()) paint();
  document.fonts?.ready.then(() => { if (fit()) requestPaint(); });
  let tries = 0;
  (function retry() {
    if (canvas.getBoundingClientRect().width || tries++ > 40) return;
    requestAnimationFrame(() => { if (fit()) requestPaint(); retry(); });
  })();
}

const slamEl = document.getElementById('slam-canvas');
const slamRead = document.getElementById('slam-read');
if (slamEl && slamRead) {
  const slamOut = readout(slamRead);
  spinSlam(slamEl, slamOut);
  slamOut.idle();
}

/* --------------------------------------------------- Kryos: stage sequence */
const SEQ = {
  booster: {
    t: 'First stage',
    b: 'The largest propellant mass leaves first, because it is the mass that costs the most to carry. A first stage is built around thrust rather than efficiency: dense propellant, high flow, and a structure sized by the loads of holding the whole stack up at ignition.',
    arch: 'Trade-off: the stage that does most of the work is also the one thrown away lowest, where throwing it away is cheapest.',
  },
  core: {
    t: 'Second stage',
    b: 'Once the vehicle is above the densest part of the atmosphere the engine can be tuned for altitude and the propellant can be lighter. Each staging is a step change in the vehicle rather than a smooth ramp: mass leaves, thrust drops, efficiency rises.',
    arch: 'Constraint: staging pays only if the mass removed exceeds the mass of the structure, engines and separation hardware that leave with it.',
  },
  cryo: {
    t: 'The cryogenic stage',
    b: 'The last stage is where cryogenic propellant earns its keep. Specific impulse is highest for the coldest, lightest propellants, and the upper stage is the one that has to make the final velocity with the least propellant left. It is also the stage that coasts: a long wait before the burn that circularises or departs, which means the propellant has to be kept, not just carried.',
    arch: 'Trade-off: liquid hydrogen is bulky, so tanks and structure grow, and a cryogen that sits for hours boils off unless it is insulated, vented and managed. Restart needs the engine chilled again from a tank that has been sitting in vacuum.',
  },
  sequence: {
    t: 'The sequence',
    b: 'Chilldown brings the plumbing and the engine down to temperature with the propellant itself, before anything is ignited. Pressurisation holds the tanks at the pressure the feed needs, topping replaces what boiled away during the wait, ignition starts the engine and release hands the vehicle to thrust.',
    arch: 'Constraint: every phase before release exists to make the first second of thrust predictable, and each one costs propellant that is not available to the flight.',
  },
};

/* Time is weighted towards the part of the sequence that moves: the four
   ground phases are compressed into the first fifth, and the burn and the two
   separations hold the rest, so any frame a visitor lands on carries shape. */
const SEQ_PHASES = [
  ['CHILLDOWN', 0.00, 0.04],
  ['PRESSURISATION', 0.04, 0.08],
  ['TOPPING', 0.08, 0.12],
  ['IGNITION', 0.12, 0.18],
  ['RELEASE', 0.18, 1.00],
];
const SEQ_SEP = [0.46, 0.72];

/* Representative shapes only: direction and relative magnitude, no numbers. */
const SEQ_TRACE = {
  // mass falls as each stage burns and drops a step when that stage goes
  prop: (t) => (t < 0.18 ? 1 - 0.03 * (t / 0.18)
    : t < 0.46 ? 0.97 - ((t - 0.18) / 0.28) * 0.31
      : t < 0.46 + 0.001 ? 0.60
        : t < 0.72 ? 0.60 - ((t - 0.46) / 0.26) * 0.26
          : t < 0.96 ? 0.30 - ((t - 0.72) / 0.24) * 0.18 : 0.12),
  thrust: (t) => (t < 0.18 ? 0
    : t < 0.21 ? ((t - 0.18) / 0.03) * 0.94
      : t < 0.46 ? 0.94
        : t < 0.52 ? 0.94 - ((t - 0.46) / 0.06) * 0.44
          : t < 0.72 ? 0.50
            : t < 0.78 ? 0.50 - ((t - 0.72) / 0.06) * 0.22
              : t < 0.96 ? 0.28 : 0),
  isp: (t) => (t < 0.18 ? 0 : t < 0.46 ? 0.34 : t < 0.72 ? 0.60 : t < 0.96 ? 0.86 : 0),
  boil: (t) => (t < 0.18 ? 0.84 - (t / 0.18) * 0.30
    : t < 0.46 ? 0.50 - ((t - 0.18) / 0.28) * 0.22
      : t < 0.72 ? 0.24 - ((t - 0.46) / 0.26) * 0.14
        : 0.08 - ((t - 0.72) / 0.28) * 0.05),
};

function seqScene(W, H, mobile) {
  if (mobile) {
    return {
      cx: 150, padY: 430, stage: [[34, 0, 116], [26, 0, 88], [18, 0, 68]],
      phase: { x: 232, y0: 96, step: 38 }, count: { x: 232, y: 330 },
      trace: { x0: 30, x1: 368, y0: 470, step: 26, labelX: 30, traceX: 150 },
    };
  }
  return {
    cx: 560, padY: 566, stage: [[96, 0, 156], [72, 0, 108], [52, 0, 84]],
    phase: { x: 44, y0: 132, step: 66 }, count: { x: 400, y: 92 },
    trace: { x0: 790, x1: 1160, y0: 150, step: 92, labelX: 790, traceX: 790 },
  };
}

function drawSequence(ctx, W, H, t, mobile) {
  const L = seqScene(W, H, mobile);
  const mono = (px, wt) => `${wt || 500} ${px}px "GT America", system-ui, sans-serif`;
  const label = (txt, x, y, a, align, px) => {
    ctx.font = mono(px || 9);
    ctx.fillStyle = hair(a == null ? 0.5 : a);
    ctx.textAlign = align || 'left';
    ctx.fillText(txt, x, y);
    ctx.textAlign = 'left';
  };
  const active = SEQ_PHASES.findIndex((p) => t >= p[1] && t < p[2]);
  const sep1 = SEQ_SEP[0], sep2 = SEQ_SEP[1];

  /* phases */
  ctx.strokeStyle = hair(0.10); ctx.lineWidth = 1; ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(L.phase.x + 3, L.phase.y0 - 8);
  ctx.lineTo(L.phase.x + 3, L.phase.y0 + L.phase.step * 4 + 6);
  ctx.stroke();
  SEQ_PHASES.forEach((p, i) => {
    const y = L.phase.y0 + i * L.phase.step;
    const on = i === active;
    ctx.beginPath();
    ctx.arc(L.phase.x + 3, y - 4, on ? 2.6 : 1.8, 0, Math.PI * 2);
    ctx.fillStyle = hair(on ? 0.85 : 0.22);
    ctx.fill();
    label(p[0], L.phase.x + 16, y, on ? 0.8 : 0.26, 'left', mobile ? 8 : 9);
  });

  /* countdown */
  const c3 = t >= 0.10, c2 = t >= 0.125, c1 = t >= 0.15, go = t >= 0.18;
  [['3', c3], ['2', c2], ['1', c1]].forEach(([n, on], i) => {
    label(n, L.count.x + i * (mobile ? 16 : 26), L.count.y, on ? 0.72 : 0.14, 'left', mobile ? 12 : 18);
  });
  label('RELEASE', L.count.x + (mobile ? 52 : 82), L.count.y, go ? 0.7 : 0.14, 'left', mobile ? 8 : 10);

  /* vehicle */
  const stages = L.stage;
  const drain = [
    Math.max(0, 1 - Math.max(0, Math.min(1, (t - 0.18) / (sep1 - 0.18)))),
    Math.max(0, 1 - Math.max(0, Math.min(1, (t - sep1) / (sep2 - sep1)))),
    Math.max(0, 1 - Math.max(0, Math.min(1, (t - sep2) / 0.24))),
  ];
  const gone = [t >= sep1, t >= sep2, false];
  let top = L.padY;

  ctx.strokeStyle = hair(0.28); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(L.cx - (mobile ? 92 : 190), L.padY); ctx.lineTo(L.cx + (mobile ? 92 : 190), L.padY); ctx.stroke();

  stages.forEach(([hw, , h], i) => {
    const y1 = top, y0 = top - h;
    const off = gone[i] ? Math.min(1, (t - (i === 0 ? sep1 : sep2)) / 0.06) : 0;
    const dx = -off * (mobile ? 70 : 150), dy = off * (mobile ? 14 : 22);
    // a spent stage drifts clear and fades before it can read as falling
    // through the pad line
    ctx.globalAlpha = Math.max(0, 1 - off * 1.45);
    const isCryo = i === 2;
    ctx.beginPath();
    ctx.rect(L.cx - hw / 2 + dx, y0 + dy, hw, h);
    ctx.strokeStyle = hair(isCryo ? 0.62 : 0.5); ctx.lineWidth = isCryo ? 1.2 : 1;
    ctx.stroke();
    if (isCryo) {
      ctx.save();
      ctx.beginPath(); ctx.rect(L.cx - hw / 2 + dx, y0 + dy, hw, h); ctx.clip();
      ctx.strokeStyle = hair(0.16); ctx.lineWidth = 0.8;
      for (let k = -h; k < hw + h; k += 6) {
        ctx.beginPath(); ctx.moveTo(L.cx - hw / 2 + dx + k, y0 + dy); ctx.lineTo(L.cx - hw / 2 + dx + k + h, y0 + dy + h); ctx.stroke();
      }
      ctx.restore();
    }
    /* propellant level */
    if (!gone[i]) {
      const lvl = drain[i];
      const fx = L.cx + hw / 2 + (mobile ? 10 : 16);
      const bw = mobile ? 4 : 6;
      ctx.strokeStyle = hair(0.14); ctx.lineWidth = 0.8;
      ctx.strokeRect(fx, y0, bw, h);
      ctx.fillStyle = hair(0.34);
      ctx.fillRect(fx, y1 - h * lvl, bw, h * lvl);
    }
    ctx.globalAlpha = 1;
    top = y0;
  });

  /* nose */
  const noseH = mobile ? 26 : 40;
  ctx.beginPath();
  ctx.moveTo(L.cx - stages[2][0] / 2, top);
  ctx.lineTo(L.cx + stages[2][0] / 2, top);
  ctx.lineTo(L.cx, top - noseH);
  ctx.closePath();
  ctx.strokeStyle = hair(0.5); ctx.lineWidth = 1; ctx.stroke();

  /* cryo callout */
  const cy0 = L.padY - stages[0][2] - stages[1][2] - stages[2][2] / 2;
  ctx.strokeStyle = hair(0.3); ctx.lineWidth = 0.8;
  ctx.beginPath();
  if (mobile) {
    ctx.moveTo(L.cx + stages[2][0] / 2 + 2, cy0 - 18);
    ctx.lineTo(206, cy0 - 40);
    ctx.stroke();
    label('CRYOGENIC STAGE', 206, cy0 - 44, 0.6, 'right', 7);
  } else {
    ctx.moveTo(L.cx - stages[2][0] / 2 - 4, cy0);
    ctx.lineTo(L.cx - 210, cy0);
    ctx.stroke();
    label('CRYOGENIC STAGE', L.cx - 214, cy0 - 6, 0.6, 'right', 9);
  }

  /* traces */
  const T = L.trace;
  const traces = [['PROPELLANT MASS', SEQ_TRACE.prop], ['THRUST', SEQ_TRACE.thrust], ['SPECIFIC IMPULSE', SEQ_TRACE.isp], ['BOIL-OFF', SEQ_TRACE.boil]];
  traces.forEach(([name, fn], i) => {
    const yb = T.y0 + i * T.step;
    const x0 = mobile ? T.traceX : T.x0, x1 = mobile ? T.x1 : T.x1;
    const hh = mobile ? 12 : 54;
    label(name, T.labelX, yb - hh - (mobile ? 3 : 9), 0.4, 'left', mobile ? 6 : 8);
    ctx.strokeStyle = hair(0.10); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x0, yb + (mobile ? 4 : 0)); ctx.lineTo(x1, yb + (mobile ? 4 : 0)); ctx.stroke();
    ctx.beginPath();
    const steps = 90;
    for (let k = 0; k <= steps; k++) {
      const tt = (k / steps) * t;
      const px = x0 + ((k / steps) * (x1 - x0));
      const py = yb + (mobile ? 4 : 0) - fn(tt) * hh;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(178,206,242,0.82)'; ctx.lineWidth = 1.2; ctx.setLineDash([]);
    ctx.stroke();
  });
  label('REPRESENTATIVE OF THE SEQUENCE · NOT MEASURED ON THIS TANK', mobile ? T.labelX : T.x0, mobile ? H - 12 : H - 28, 0.34, 'left', mobile ? 6 : 8);

  return [
    { id: 'booster', x: L.cx, y: L.padY - stages[0][2] / 2 },
    { id: 'core', x: L.cx, y: L.padY - stages[0][2] - stages[1][2] / 2 },
    { id: 'cryo', x: L.cx, y: cy0 },
    { id: 'sequence', x: L.phase.x + 60, y: L.phase.y0 + L.phase.step * 2 },
  ];
}

const seqEl = document.getElementById('seq-canvas');
const seqRead = document.getElementById('seq-read');
if (seqEl && seqRead) {
  const seqOut = readout(seqRead);
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CYCLE = 19000;
  let anchors = [];
  let raf = 0;
  const paint = (t, mobile) => {
    const W = mobile ? 400 : 1200, H = mobile ? 620 : 672;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = seqEl.getBoundingClientRect();
    if (!rect.width) return;
    seqEl.width = Math.round(rect.width * dpr);
    seqEl.height = Math.round(rect.width * (H / W) * dpr);
    seqEl.style.height = Math.round(rect.width * (H / W)) + 'px';
    const ctx = seqEl.getContext('2d');
    ctx.setTransform(dpr * (rect.width / W), 0, 0, dpr * (rect.width / W), 0, 0);
    ctx.clearRect(0, 0, W, H);
    anchors = drawSequence(ctx, W, H, t, mobile);
  };
  /* the frame a still capture lands on: just past the first separation, where
     the propellant step, the thrust dip and the impulse step are all visible */
  const STILL = 0.55;
  paint(STILL, window.innerWidth <= 640);
  addEventListener('resize', () => { if (reduce) paint(STILL, window.innerWidth <= 640); });
  let running = false, lastK = -1e9;
  const loop = (now) => {
    if (now - lastK < FIGURE_STEP) { if (running) raf = requestAnimationFrame(loop); return; }
    lastK = now;
    const mobile = window.innerWidth <= 640;
    const t = reduce ? STILL : ((now % CYCLE) / CYCLE);
    paint(t, mobile);
    if (running) raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (running || reduce) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  if (reduce) whenVisible(seqEl, () => paint(STILL, window.innerWidth <= 640), () => {});
  else whenVisible(seqEl, start, stop);
  const regionOf = () => anchors.map((a) => ({ id: a.id, x: a.x - 18, y: a.y - 18, w: 36, h: 36 }));
  const pick = (ev) => {
    const rect = seqEl.getBoundingClientRect();
    const W = window.innerWidth <= 640 ? 400 : 1200;
    const H = window.innerWidth <= 640 ? 620 : 672;
    const px = (ev.clientX - rect.left) * (W / rect.width);
    const py = (ev.clientY - rect.top) * (H / rect.height);
    const hit = regionOf().find((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    if (hit) seqOut.show(SEQ[hit.id]);
  };
  seqEl.addEventListener('click', pick);
  seqOut.idle();
}

/* ================= HESTIA — three-axis companion machine ================= */

const HESTIA = {
  bay: {
    t: 'The compute bay',
    b: 'The chassis carries the whole stack: an NVIDIA Jetson Orin with 64 GB of unified memory, and an ESP32 that owns the built-in Bluetooth and Wi-Fi. The operating system and every service on the machine were written from scratch in Rust and Go.',
    arch: 'Constraint: unified memory is shared between the model weights and everything else the machine runs, so the size of the model is whatever is left after the pipeline has taken its share.',
  },
  boundary: {
    t: 'The boundary',
    b: 'All inference is computed on the device. That is the requirement the design is built around, not a preference: the speech of the people the machine sits with does not leave the room, which is what makes it deployable in a care setting.',
    arch: 'Trade-off: with no network to borrow, latency cannot be bought with more compute somewhere else. Every millisecond in the pipeline has to come out of the runtime.',
  },
  asr: {
    t: 'The ear',
    b: 'Speech recognition runs streaming, emitting partial hypotheses while the person is still talking, so the language model can begin before the sentence is finished.',
    arch: 'Constraint: partial hypotheses are wrong more often than final ones, so the rest of the pipeline has to be built to revise rather than to commit.',
  },
  lm: {
    t: 'The language model',
    b: 'Open-source models under a hundred billion parameters — Qwen 3, Kyutai, VoxCPM among them — run with quantized weights, CPU offloading and captured CUDA graphs, so the decode loop does not pay launch overhead on every token.',
    arch: 'Trade-off: quantization buys memory and speed at the cost of accuracy, and the offload boundary is set by what the unified memory can hold at the latency the conversation allows.',
  },
  tts: {
    t: 'The voice',
    b: 'Synthesis streams: audio is emitted while the sentence is still being generated, at a rate above one second of speech per second of compute, so the voice never runs dry mid-sentence.',
    arch: 'Constraint: streaming synthesis trades a little prosody for the delay it removes, which is the right trade for a machine that is meant to be talked over.',
  },
  ttfa: {
    t: 'Time to first audio',
    b: 'The interval between the end of the person\'s speech and the first frame of the machine\'s voice is the number that decides whether the exchange feels like conversation at all. It is the quantity the pipeline was optimised against.',
    arch: 'Constraint: it is measured across the whole chain, so any one stage that waits for completion sets the floor for all of them.',
  },
  bridge: {
    t: 'The seam',
    b: 'Between the model and the hardware sit gRPC, HTTPS and OpenAPI services, MCP servers, and HTTP endpoints written in Go, moving audio and state across the device in real time.',
    arch: 'Trade-off: a protocol boundary per hop keeps the services independent and adds a copy and a serialisation to every frame that crosses it.',
  },
};

/* ---- the pipeline plate ---- */

function pipeBlocks(W, H, mob) {
  const names = ['MIC', 'ASR', 'LM', 'TTS', 'SPEAKER'];
  if (mob) {
    const y0 = 74, gap = 78, bw = W * 0.5, bh = 50;
    return names.map((n, i) => ({ n, x: W * 0.14, y: y0 + i * gap, w: bw, h: bh }));
  }
  const bw = W * 0.135, bh = 62, gap = (W * 0.72 - bw * 5) / 4, y = H * 0.30;
  return names.map((n, i) => ({ n, x: W * 0.14 + i * (bw + gap), y, w: bw, h: bh }));
}

function drawPath(ctx, W, H) {
  const mono = (px) => `500 ${px}px "GT America", system-ui, sans-serif`;
  const label = (txt, x, y, a = 0.8, align = 'left', px = 10) => {
    ctx.fillStyle = hair(a); ctx.font = mono(px); ctx.textAlign = align;
    ctx.fillText(txt, x, y);
  };
  ctx.fillStyle = '#04060b'; ctx.fillRect(0, 0, W, H);
  const B = pipeBlocks(W, H, false);

  B.forEach((b, i) => {
    ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = i === 2 ? 'rgba(150,172,205,0.16)' : 'rgba(150,172,205,0.07)';
    ctx.fill();
    ctx.strokeStyle = hair(i === 2 ? 0.55 : 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = hair(0.75); ctx.font = mono(10); ctx.textAlign = 'center';
    ctx.fillText(b.n, b.x + b.w / 2, b.y + b.h / 2 + 4);
    if (i < B.length - 1) {
      const x0 = b.x + b.w, x1 = B[i + 1].x, my = b.y + b.h / 2;
      ctx.strokeStyle = hair(0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0 + 4, my); ctx.lineTo(x1 - 8, my); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1 - 8, my); ctx.lineTo(x1 - 15, my - 4); ctx.lineTo(x1 - 15, my + 4);
      ctx.closePath(); ctx.fillStyle = hair(0.35); ctx.fill();
    }
  });

  // TTFA track under the chain
  const ty = H * 0.70;
  const x0 = B[0].x + B[0].w / 2, x1 = B[4].x + B[4].w / 2;
  ctx.strokeStyle = hair(0.5); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, ty); ctx.lineTo(x1, ty); ctx.stroke();
  [x0, x1].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, ty - 7); ctx.lineTo(x, ty + 7); ctx.stroke(); });
  label('END OF SPEECH', x0, ty + 26, 0.55, 'center', 9);
  label('FIRST AUDIO', x1, ty + 26, 0.55, 'center', 9);
  label('TTFA', x0 + (x1 - x0) * 0.27, ty - 12, 0.72, 'center', 10);

  // the seam under the language model: the ESP32 and the service protocols
  const b = B[2];
  const bx0 = b.x + b.w / 2;
  ctx.strokeStyle = hair(0.30); ctx.lineWidth = 1; ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.moveTo(bx0, b.y + b.h + 2); ctx.lineTo(bx0, ty + 22); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = hair(0.62); ctx.font = mono(9); ctx.textAlign = 'center';
  ctx.fillText('ESP32 · BLE / WI-FI', bx0, ty + 36);
  ctx.fillStyle = hair(0.42); ctx.font = mono(9);
  ctx.fillText('gRPC · HTTPS · OPENAPI · MCP', bx0, ty + 52);
  const eb = { x: bx0, y: ty + 44 };

  // boundary
  ctx.setLineDash([7, 7]); ctx.strokeStyle = hair(0.26); ctx.lineWidth = 1;
  ctx.strokeRect(W * 0.07, H * 0.10, W * 0.86, H * 0.80);
  ctx.setLineDash([]);
  label('DEVICE BOUNDARY · NO EGRESS', W * 0.07 + 10, H * 0.10 - 10, 0.45, 'left', 9);

  return [
    { id: 'asr', x: B[1].x + B[1].w / 2, y: B[1].y + B[1].h / 2 },
    { id: 'lm', x: B[2].x + B[2].w / 2, y: B[2].y + B[2].h / 2 },
    { id: 'tts', x: B[3].x + B[3].w / 2, y: B[3].y + B[3].h / 2 },
    { id: 'ttfa', x: (x0 + x1) / 2, y: ty },
    { id: 'bridge', x: eb.x, y: eb.y },
    { id: 'boundary', x: W * 0.07 + W * 0.86, y: H * 0.10 + H * 0.80 },
  ];
}

function drawPathM(ctx, W, H) {
  const mono = (px) => `500 ${px}px "GT America", system-ui, sans-serif`;
  const label = (txt, x, y, a = 0.8, align = 'left', px = 10) => {
    ctx.fillStyle = hair(a); ctx.font = mono(px); ctx.textAlign = align;
    ctx.fillText(txt, x, y);
  };
  ctx.fillStyle = '#04060b'; ctx.fillRect(0, 0, W, H);
  const B = pipeBlocks(W, H, true);
  B.forEach((b, i) => {
    ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = i === 2 ? 'rgba(150,172,205,0.16)' : 'rgba(150,172,205,0.07)';
    ctx.fill();
    ctx.strokeStyle = hair(i === 2 ? 0.55 : 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = hair(0.75); ctx.font = mono(10); ctx.textAlign = 'left';
    ctx.fillText(b.n, b.x + 14, b.y + b.h / 2 + 4);
    if (i < B.length - 1) {
      const cx = b.x + b.w / 2;
      ctx.strokeStyle = hair(0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, b.y + b.h + 3); ctx.lineTo(cx, b.y + b.h + 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, b.y + b.h + 22); ctx.lineTo(cx - 4, b.y + b.h + 15); ctx.lineTo(cx + 4, b.y + b.h + 15);
      ctx.closePath(); ctx.fillStyle = hair(0.35); ctx.fill();
    }
  });
  // TTFA beside the stack
  const ty = B[0].y + 6, tb = B[4].y + B[4].h - 6;
  const tx = W * 0.80;
  ctx.strokeStyle = hair(0.5); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, tb); ctx.stroke();
  [ty, tb].forEach((y) => { ctx.beginPath(); ctx.moveTo(tx - 6, y); ctx.lineTo(tx + 6, y); ctx.stroke(); });
  ctx.save(); ctx.translate(tx + 22, (ty + tb) / 2); ctx.rotate(-Math.PI / 2);
  label('TTFA', 0, 0, 0.7, 'center', 10); ctx.restore();

  ctx.setLineDash([7, 7]); ctx.strokeStyle = hair(0.26); ctx.lineWidth = 1;
  ctx.strokeRect(W * 0.06, 22, W * 0.88, H - 52);
  ctx.setLineDash([]);
  label('NO EGRESS', W * 0.06 + 10, 16, 0.45, 'left', 9);

  return [
    { id: 'asr', x: B[1].x + B[1].w / 2, y: B[1].y + B[1].h / 2 },
    { id: 'lm', x: B[2].x + B[2].w / 2, y: B[2].y + B[2].h / 2 },
    { id: 'tts', x: B[3].x + B[3].w / 2, y: B[3].y + B[3].h / 2 },
    { id: 'ttfa', x: tx, y: (ty + tb) / 2 },
    { id: 'bridge', x: B[2].x + B[2].w - 14, y: B[2].y + B[2].h / 2 },
    { id: 'boundary', x: W * 0.06 + W * 0.88, y: H - 30 },
  ];
}

/* ---- the full-duplex timing plate ---- */

const DUPLEX = {
  client: {
    t: 'The client lane',
    b: 'The microphone stream leaves the client in chunks, and a chunk is sent before the utterance that contains it has finished. Nothing waits for a sentence boundary, so the model is not handed a finished question, it is handed the part of the question that has arrived.',
    arch: 'Trade-off: shorter chunks cut the delay and cost more per second of audio, because every chunk carries its own framing and its own forward pass.',
  },
  model: {
    t: 'The model lane',
    b: 'The model speaks in chunks of its own, overlapping the client in time rather than following it. Audio is emitted while the microphone is still open, which is what makes the two lanes coexist instead of taking turns.',
    arch: 'Constraint: an open microphone during playback puts the model\'s own voice in the client\'s stream, so the design has to separate what it said from what it heard.',
  },
  overlap: {
    t: 'The overlap',
    b: 'Full duplex is this stretch of the axis: both envelopes non-zero at the same instant. A turn-based pipeline cannot draw it, because its two lanes are disjoint by construction and the axis would have nothing to overlap.',
    arch: 'Trade-off: overlap removes the round trip a turn-based exchange pays at every turn, and it puts two streams in flight at once, which is a harder scheduling problem than alternating.',
  },
  latency: {
    t: 'The gap',
    b: 'The interval between a client chunk going in and the model\'s first audio coming out is the latency the exchange feels. It is not the length of the utterance: it is one chunk, one forward pass, and whatever the output path adds before the first frame is playable.',
    arch: 'Constraint: the gap is set by the slowest stage on that path, so a faster model behind a slower first-chunk path is still the slower conversation.',
  },
  chunk: {
    t: 'Chunk boundaries',
    b: 'The axis is divided at the rate the streams are cut, not at sentence boundaries. Each mark is one frame handed across, in both directions, and the count on the axis is what the runtime has to keep up with.',
    arch: 'Constraint: chunking trades latency for context, since a chunk carries less of the utterance than the whole of it and the model works with what has arrived.',
  },
  bargein: {
    t: 'Barge-in',
    b: 'When the client starts speaking over the model, the model\'s output stops mid-utterance instead of finishing it. The trace ends against a vertical edge, because the audio does: speech that is being talked over is worth less than the speech interrupting it.',
    arch: 'Trade-off: cutting the model off keeps the exchange responsive and throws away output that had already been computed.',
  },
  resume: {
    t: 'The resume',
    b: 'The model comes back once it has the new speech, on the same clock and in the same lane. The interruption costs the response that was cut, not the exchange.',
    arch: 'Constraint: the resume begins a new response, so the conversation state has to survive the cut without the audio that was never finished.',
  },
};

const DUPLEX_CLIENT = [
  [0.030, 0.098, 0.92], [0.108, 0.170, 0.55], [0.178, 0.246, 0.85],
  [0.256, 0.300, 0.42], [0.306, 0.336, 0.70],
  [0.578, 0.640, 0.95], [0.650, 0.706, 0.60], [0.712, 0.760, 0.80],
  [0.768, 0.812, 0.45], [0.820, 0.858, 0.66],
];
const DUPLEX_MODEL = [
  [0.460, 0.520, 0.88], [0.528, 0.700, 0.80],
  [0.782, 0.840, 0.78], [0.848, 0.898, 0.58], [0.906, 0.948, 0.70],
];
const DUPLEX_AT = { chunkIn: 0.336, firstAudio: 0.460, barge: 0.578, cut: 0.640, resume: 0.782 };

function syllable(u, a, b, peak) {
  const t = (u - a) / (b - a);
  if (t <= 0 || t >= 1) return 0;
  return peak * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 1.15);
}

function envelopeOf(segs, u) {
  let m = 0;
  for (let i = 0; i < segs.length; i++) {
    const v = syllable(u, segs[i][0], segs[i][1], segs[i][2]);
    if (v > m) m = v;
  }
  return m;
}

function duplexModelEnv(u) {
  if (u >= DUPLEX_AT.cut && u < DUPLEX_AT.resume) return 0;
  return envelopeOf(DUPLEX_MODEL, u);
}

function duplexLane(ctx, x0, x1, cy, amp, env, alpha) {
  ctx.strokeStyle = hair(0.13); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();
  const N = 520;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = x0 + (x1 - x0) * u, y = cy - env(u) * amp;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const u = i / N, x = x0 + (x1 - x0) * u, y = cy + env(u) * amp;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(150,172,205,0.07)'; ctx.fill();
  ctx.strokeStyle = hair(alpha); ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = hair(alpha * 0.85); ctx.lineWidth = 1;
  for (let x = x0; x <= x1; x += 2.3) {
    const u = (x - x0) / (x1 - x0);
    const e = env(u);
    if (e < 0.02) continue;
    const h = e * amp * (0.52 + 0.48 * Math.abs(Math.sin(u * 511.3) * Math.cos(u * 173.1)));
    ctx.beginPath(); ctx.moveTo(x, cy - h); ctx.lineTo(x, cy + h); ctx.stroke();
  }
}

function duplexBody(ctx, W, H, mob) {
  const mono = (px) => `500 ${px}px "GT America", system-ui, sans-serif`;
  const label = (txt, x, y, a = 0.8, align = 'left', px = 10) => {
    ctx.fillStyle = hair(a); ctx.font = mono(px); ctx.textAlign = align;
    ctx.fillText(txt, x, y);
  };
  ctx.fillStyle = '#04060b'; ctx.fillRect(0, 0, W, H);

  const L = mob
    ? { x0: 62, x1: W - 44, cyC: 118, cyM: 238, amp: 33, axis: 318, note: 366, lp: 8.5, cp: 8 }
    : { x0: 172, x1: W - 64, cyC: 112, cyM: 256, amp: 44, axis: 338, note: 392, lp: 10, cp: 9 };
  const tx = (u) => L.x0 + (L.x1 - L.x0) * u;

  // lane labels, set in the left margin
  label('CLIENT', L.x0 - 12, L.cyC - (mob ? 0 : 2), 0.82, 'right', mob ? 9 : 10);
  label(mob ? 'MIC' : 'MICROPHONE · CHUNKS', L.x0 - 12, L.cyC + (mob ? 13 : 13), 0.40, 'right', mob ? 7.5 : 8.5);
  label('MODEL', L.x0 - 12, L.cyM - (mob ? 0 : 2), 0.82, 'right', mob ? 9 : 10);
  label(mob ? 'OUT' : 'OUTPUT · CHUNKS', L.x0 - 12, L.cyM + 13, 0.40, 'right', mob ? 7.5 : 8.5);

  // chunk boundaries: the axis the streams are cut on
  const top = L.cyC - L.amp - 14, bot = L.cyM + L.amp + 14;
  for (let u = 0; u <= 1.0001; u += 0.055) {
    const x = tx(u);
    ctx.strokeStyle = hair(0.07); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    ctx.strokeStyle = hair(0.26);
    ctx.beginPath(); ctx.moveTo(x, L.axis - 4); ctx.lineTo(x, L.axis + 4); ctx.stroke();
  }

  // the overlap: both envelopes live at once
  const oxa = tx(DUPLEX_AT.barge), oxb = tx(DUPLEX_AT.cut);
  ctx.fillStyle = 'rgba(233,236,242,0.030)';
  ctx.fillRect(oxa, top, oxb - oxa, bot - top);
  ctx.strokeStyle = hair(0.05); ctx.lineWidth = 1;
  for (let x = oxa; x < oxb; x += 6) {
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
  }
  ctx.strokeStyle = hair(0.16);
  [oxa, oxb].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke(); });
  label(mob ? 'OVERLAP' : 'OVERLAP · BOTH STREAMS LIVE', (oxa + oxb) / 2, top - 9, 0.60, 'center', mob ? 8 : 9);

  // the two lanes
  duplexLane(ctx, L.x0, L.x1, L.cyC, L.amp, (u) => envelopeOf(DUPLEX_CLIENT, u), 0.52);
  duplexLane(ctx, L.x0, L.x1, L.cyM, L.amp, duplexModelEnv, 0.62);

  // the gap: a client chunk in, the model's first audio out
  const gxa = tx(DUPLEX_AT.chunkIn), gxb = tx(DUPLEX_AT.firstAudio);
  const gy = (L.cyC + L.amp + (L.cyM - L.amp)) / 2;
  ctx.setLineDash([3, 4]); ctx.strokeStyle = hair(0.20); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(gxa, L.cyC + L.amp + 2); ctx.lineTo(gxa, gy - 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gxb, gy + 9); ctx.lineTo(gxb, L.cyM - L.amp - 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = hair(0.52); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(gxa, gy); ctx.lineTo(gxb, gy); ctx.stroke();
  [[gxa, 1], [gxb, -1]].forEach(([x, dir]) => {
    ctx.beginPath(); ctx.moveTo(x, gy - 7); ctx.lineTo(x, gy + 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, gy); ctx.lineTo(x + 6 * dir, gy - 3.4); ctx.lineTo(x + 6 * dir, gy + 3.4);
    ctx.closePath(); ctx.fillStyle = hair(0.52); ctx.fill();
  });
  label('LATENCY', (gxa + gxb) / 2, gy - 11, 0.72, 'center', mob ? 8 : 9.5);
  if (!mob) label('CHUNK IN', gxa, gy + 20, 0.40, 'center', 8);

  // barge-in: the model's output stops dead at the instant the client is heard
  const bx = tx(DUPLEX_AT.barge);
  const cx2 = tx(DUPLEX_AT.cut);
  const cutAmp = duplexModelEnv(DUPLEX_AT.cut - 0.0008) * L.amp;
  ctx.strokeStyle = hair(0.72); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx2, L.cyM - cutAmp); ctx.lineTo(cx2, L.cyM + cutAmp); ctx.stroke();
  ctx.setLineDash([4, 4]); ctx.strokeStyle = hair(0.30); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx2, top); ctx.lineTo(cx2, L.cyM - cutAmp - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx2, L.cyM + cutAmp + 2); ctx.lineTo(cx2, bot); ctx.stroke();
  ctx.setLineDash([]);
  const by = L.cyM - L.amp - (mob ? 12 : 16);
  label(mob ? 'BARGE-IN' : 'BARGE-IN · OUTPUT CUT MID-UTTERANCE', cx2, by, 0.66, 'center', mob ? 8 : 9);

  // resume
  const rx = tx(DUPLEX_AT.resume);
  ctx.strokeStyle = hair(0.28); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(rx, L.cyM + L.amp + 4); ctx.lineTo(rx, L.cyM + L.amp + 13); ctx.stroke();
  label('RESUME', rx + (mob ? 3 : 5), L.cyM + L.amp + (mob ? 24 : 26), 0.55, 'left', mob ? 8 : 9);

  // time axis
  ctx.strokeStyle = hair(0.34); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(L.x0, L.axis); ctx.lineTo(L.x1 + 14, L.axis); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(L.x1 + 14, L.axis); ctx.lineTo(L.x1 + 8, L.axis - 3.4); ctx.lineTo(L.x1 + 8, L.axis + 3.4);
  ctx.closePath(); ctx.fillStyle = hair(0.34); ctx.fill();
  label('TIME', L.x1 + 18, L.axis + 4, 0.42, 'left', mob ? 8 : 8.5);
  if (!mob) {
    const ckx = tx(0.86);
    ctx.strokeStyle = hair(0.26); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ckx, L.axis + 5); ctx.lineTo(ckx, L.axis + 13); ctx.stroke();
    label('CHUNK BOUNDARY', ckx, L.axis + 24, 0.40, 'center', 8.5);
  }

  label('ILLUSTRATIVE TIMING · NOT MEASURED FROM A RUNNING SYSTEM', mob ? 12 : 24, L.note, 0.44, 'left', mob ? 7.5 : 9);

  return [
    { id: 'client', x: tx(0.16), y: L.cyC },
    { id: 'model', x: tx(0.50), y: L.cyM },
    { id: 'overlap', x: (oxa + oxb) / 2, y: (L.cyC + L.cyM) / 2 },
    { id: 'latency', x: (gxa + gxb) / 2, y: gy },
    { id: 'chunk', x: tx(0.132), y: L.axis },
    { id: 'bargein', x: tx(0.60), y: L.cyM - 8 },
    { id: 'resume', x: tx(0.80), y: L.cyM },
  ];
}

function drawDuplex(ctx, W, H) { return duplexBody(ctx, W, H, false); }
function drawDuplexM(ctx, W, H) { return duplexBody(ctx, W, H, true); }

const hestiaRead = document.getElementById('hestia-read');
if (hestiaRead) readout(hestiaRead).show(HESTIA.bay);

const chainEl = document.getElementById('chain-canvas');
const chainRead = document.getElementById('chain-read');
if (chainEl && chainRead) {
  const chainOut = readout(chainRead);
  let chainAnchors = [];
  plate(
    chainEl,
    {
      desk: { W: 1200, H: 420, draw: (c, w, h) => { chainAnchors = drawPath(c, w, h); }, regions: () => chainAnchors.map((a) => ({ id: a.id, x: a.x - 18, y: a.y - 18, w: 36, h: 36 })) },
      mob: { W: 400, H: 520, draw: (c, w, h) => { chainAnchors = drawPathM(c, w, h); }, regions: () => chainAnchors.map((a) => ({ id: a.id, x: a.x - 18, y: a.y - 18, w: 36, h: 36 })) },
    },
    (id) => chainOut.show(HESTIA[id]),
  );
  chainOut.idle();
}

const pathEl = document.getElementById('path-canvas');
const pathRead = document.getElementById('path-read');
if (pathEl && pathRead) {
  const pathOut = readout(pathRead);
  let pathAnchors = [];
  plate(
    pathEl,
    {
      desk: { W: 1200, H: 420, draw: (c, w, h) => { pathAnchors = drawDuplex(c, w, h); }, regions: () => pathAnchors.map((a) => ({ id: a.id, x: a.x - 20, y: a.y - 20, w: 40, h: 40 })) },
      mob: { W: 400, H: 400, draw: (c, w, h) => { pathAnchors = drawDuplexM(c, w, h); }, regions: () => pathAnchors.map((a) => ({ id: a.id, x: a.x - 20, y: a.y - 20, w: 40, h: 40 })) },
    },
    (id) => pathOut.show(DUPLEX[id]),
  );
  pathOut.idle();
}

/* ================= SKOPOS — the survey aircraft, spun in place ================= */

const SKOPOS = {
  airframe: {
    t: 'The aircraft',
    b: 'One vehicle, one camera, no ranging sensor. The simulation carries it as a point mass with attitude dynamics and a cascade controller, so the airframe in this drawing is a representation of the survey platform, not modelled geometry from the repository.',
    arch: 'Constraint: with no ranging sensor aboard, every metre of the reconstruction has to come out of the imagery and the pose estimate, which is what makes the pose estimate the thing the whole pipeline depends on.',
  },
  camera: {
    t: 'The camera',
    b: 'A camera model with field of view, resolution, ground sample distance against altitude and tilt, ground footprint and frame overlap. On the low nadir pass the ground resolves at 6.8 mm per pixel; on the 40 m pass it is 11.4 mm.',
    arch: 'Constraint: resolution is bought with altitude and paid for in coverage. The high pass is cheaper to fly and resolves less, and the mission carries both because the mesh needs the wide frame and the fine one.',
  },
  mission: {
    t: 'The five passes',
    b: 'Two nadir passes at 25 m and 40 m, and three oblique passes at 35 degrees from three headings. Frame overlap runs 0.70 to 0.75, and each pass contributes between 26 and 42 frames.',
    arch: 'Trade-off: the obliques give the columns their vertical faces, which the nadir frames cannot see, and they are the passes whose geometry is worst conditioned for the pose estimator.',
  },
  mesh: {
    t: 'The mesh',
    b: 'The export is a column mesh with vertical faces rather than a lattice of cubes: 168,272 vertices and 42,068 faces, 14,417 of them vertical, written in 0.4 s as a 4.83 MB file.',
    arch: 'Constraint: vertical faces are what make the file an architectural deliverable, and they exist only where the oblique passes saw the wall.',
  },
  pose: {
    t: 'Where the pose fails',
    b: 'The fusion stack is a Kalman filter over a 20 Hz inertial stream, GNSS at 1 Hz with 1.5 m accuracy, a barometer, and visual odometry from Harris corners matched by NCC ratio test and solved by eight-point RANSAC on Sampson distance.',
    arch: 'Measured, and negative: adding the visual odometry makes the estimate worse, 15.01 m mean and 48.66 m max against 1.31 m and 3.20 m without it on seed 0, because a nadir view of near-planar ground is degenerate for the eight-point algorithm, the translation sign needs the GNSS to disambiguate it, and the scale comes from the estimate it was meant to correct. The mission does not complete.',
  },
};

/* ================= SKOPOS — the survey flight over the reconstructed site ================= */

let SITE_CACHE = null;
function siteData() {
  if (SITE_CACHE) return SITE_CACHE;
  const rows = MESH.split('\n');
  const nx = rows[0].length, ny = rows.length;
  const IDX = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
  const zmin = 0.19, zmax = 36.84;
  const Z = (i, j) => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return null;
    const ch = rows[j][i];
    if (ch === ' ') return null;
    return zmin + IDX.indexOf(ch) / 63 * (zmax - zmin);
  };
  SITE_CACHE = { nx, ny, Z, step: 0.5, w: (nx - 1) * 0.5, h: (ny - 1) * 0.5 };
  return SITE_CACHE;
}

/* The five passes the section states: two nadir, three oblique at 35 degrees.
   Heights are compressed into the drawing so the aircraft clears the surface;
   the plate says so. Coverage is measured against the mesh itself. */
const SKOPOS_PASSES = [
  { label: 'NADIR 25 M', kind: 'nadir', from: [0, 13, 56], to: [35, 13, 56], half: 7, dur: 4.4 },
  { label: 'NADIR 40 M', kind: 'nadir', from: [35, 30, 68], to: [0, 30, 68], half: 9, dur: 4.4 },
  { label: 'OBLIQUE 35°', kind: 'oblique', from: [7, 0, 60], to: [7, 50, 60], half: 7, dur: 3.9 },
  { label: 'OBLIQUE 35°', kind: 'oblique', from: [17.5, 50, 60], to: [17.5, 0, 60], half: 7, dur: 3.9 },
  { label: 'OBLIQUE 35°', kind: 'oblique', from: [28, 0, 60], to: [28, 50, 60], half: 7, dur: 3.9 },
];
const SKOPOS_TOTAL = SKOPOS_PASSES.reduce((s, p) => s + p.dur, 0);

function skoposPassAt(mission) {
  let t = mission * SKOPOS_TOTAL;
  for (let k = 0; k < SKOPOS_PASSES.length; k++) {
    const p = SKOPOS_PASSES[k];
    if (t <= p.dur || k === SKOPOS_PASSES.length - 1) {
      const q = Math.max(0, Math.min(1, t / p.dur));
      return { k, p, q };
    }
    t -= p.dur;
  }
  return { k: 0, p: SKOPOS_PASSES[0], q: 0 };
}

function skoposCover(mission, mask) {
  const SITE = siteData();
  mask.fill(0);
  const upto = skoposPassAt(mission).k;
  const cur = skoposPassAt(mission);
  for (let k = 0; k <= upto; k++) {
    const p = SKOPOS_PASSES[k];
    const q = k < upto ? 1 : cur.q;
    if (q <= 0) continue;
    const dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const bit = p.kind === 'nadir' ? 1 : 3;
    for (let j = 0; j < SITE.ny; j += 2) {
      const y = j * SITE.step;
      for (let i = 0; i < SITE.nx; i += 2) {
        const x = i * SITE.step;
        const perp = Math.abs((x - p.from[0]) * -uy + (y - p.from[1]) * ux);
        if (perp > p.half) continue;
        const s = ((x - p.from[0]) * ux + (y - p.from[1]) * uy) / len;
        if (s < 0 || s > q) continue;
        if (SITE.Z(i, j) == null) continue;
        mask[j * SITE.nx + i] |= bit;
      }
    }
  }
}

/* the airframe, in local metres, span about a metre before it is scaled into the site */
function skoposAirframe(propPhase) {
  const F = [];
  const push = (pts, col, alpha) => F.push({ p: pts, c: col, a: alpha === undefined ? 1 : alpha });
  const quad = (a, b, c, d, col, alpha) => push([a, b, c, d], col, alpha);

  const box = (cx, cy, cz, sx, sy, sz, col, alpha) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col, alpha);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, alpha);
    quad([x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], col, alpha);
    quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], col, alpha);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, alpha);
    quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], col, alpha);
  };
  const beam = (p1, p2, w, t, col, alpha) => {
    const dx = p2[0] - p1[0], dz = p2[2] - p1[2];
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * w / 2, nz = (dx / len) * w / 2;
    const a = [p1[0] + nx, p1[1], p1[2] + nz], b = [p2[0] + nx, p2[1], p2[2] + nz];
    const c = [p2[0] - nx, p2[1], p2[2] - nz], d = [p1[0] - nx, p1[1], p1[2] - nz];
    const up = (q, h) => [q[0], q[1] + h, q[2]];
    quad(up(a, t / 2), up(b, t / 2), up(c, t / 2), up(d, t / 2), col, alpha);
    quad(up(a, -t / 2), up(b, -t / 2), up(c, -t / 2), up(d, -t / 2), col, alpha);
    quad(up(a, t / 2), up(b, t / 2), up(b, -t / 2), up(a, -t / 2), col, alpha);
    quad(up(d, t / 2), up(c, t / 2), up(c, -t / 2), up(d, -t / 2), col, alpha);
  };
  const prism = (cx, cy, cz, r, h, n, col, alpha) => {
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ring.push([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]);
    }
    for (let i = 0; i < n; i++) {
      const p1 = ring[i], p2 = ring[(i + 1) % n];
      quad(p1, p2, [p2[0], p2[1] + h, p2[2]], [p1[0], p1[1] + h, p1[2]], col, alpha);
    }
    push(ring.map((q) => [q[0], q[1] + h, q[2]]), col, alpha);
  };

  const carbon = [0.145, 0.155, 0.175];
  const matte = [0.115, 0.125, 0.145];
  const shell = [0.20, 0.215, 0.245];
  const metal = [0.30, 0.315, 0.345];
  const glass = [0.42, 0.56, 0.68];

  // hull: a slab with a raised canopy and a nose taper
  box(0, 0.02, 0, 0.30, 0.085, 0.20, shell);
  box(0.02, 0.075, 0, 0.20, 0.055, 0.15, matte);
  box(-0.16, 0.02, 0, 0.05, 0.06, 0.13, matte);
  box(0.14, 0.005, 0, 0.07, 0.03, 0.16, carbon);

  // four arms and their motor stacks
  const ends = [[0.34, 0.34], [-0.34, 0.34], [0.34, -0.34], [-0.34, -0.34]];
  ends.forEach(([ex, ez]) => {
    beam([0, 0.005, 0], [ex, 0.02, ez], 0.038, 0.026, carbon);
    beam([ex * 0.55, 0.012, ez * 0.55], [ex, -0.02, ez], 0.016, 0.012, metal);
    prism(ex, 0.025, ez, 0.040, 0.052, 10, metal);
    prism(ex, 0.077, ez, 0.036, 0.010, 10, matte);
    prism(ex, 0.087, ez, 0.012, 0.016, 8, metal);
    // two blades, spinning
    for (let b = 0; b < 2; b++) {
      const ang = propPhase + b * Math.PI + (ex > 0 ? 0.4 : 0) + (ez > 0 ? 0.9 : 0);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const r0 = 0.018, r1 = 0.155, wd = 0.030;
      const nx2 = -sa * wd / 2, nz2 = ca * wd / 2;
      quad(
        [ex + ca * r0 + nx2, 0.100, ez + sa * r0 + nz2],
        [ex + ca * r1 + nx2 * 0.5, 0.103, ez + sa * r1 + nz2 * 0.5],
        [ex + ca * r1 - nx2 * 0.5, 0.103, ez + sa * r1 - nz2 * 0.5],
        [ex + ca * r0 - nx2, 0.100, ez + sa * r0 - nz2],
        [0.62, 0.68, 0.76], 0.30
      );
    }
  });

  // gimbal: yoke, camera body, lens and glass
  box(0.02, -0.075, 0, 0.10, 0.045, 0.10, matte);
  box(0.02, -0.125, 0.035, 0.095, 0.062, 0.085, [0.165, 0.175, 0.20]);
  prism(0.02, -0.145, 0.082, 0.030, 0.022, 12, glass, 0.95);
  box(0.02, -0.145, 0.098, 0.048, 0.048, 0.006, [0.35, 0.45, 0.55], 0.55);

  // landing gear: two skids on four struts
  [[-0.10], [0.10]].forEach(([sx]) => {
    beam([sx, -0.075, -0.16], [sx, -0.20, -0.16], 0.016, 0.016, carbon);
    beam([sx, -0.075, 0.16], [sx, -0.20, 0.16], 0.016, 0.016, carbon);
    beam([sx, -0.205, -0.19], [sx, -0.205, 0.19], 0.022, 0.020, carbon);
  });

  return F;
}

function flySkopos(canvas, out) {
  const ctx = canvas.getContext('2d');
  const MONO = (px) => `500 ${px}px "GT America", system-ui, sans-serif`;
  const L = (() => { const v = [-0.42, 0.80, 0.42], m = Math.hypot(...v); return v.map((x) => x / m); })();
  /* the shade of a cell is quantised to a small palette built once, so the draw
     loop never builds a colour string */
  const BUCK = new Array(24);
  for (let hb = 0; hb < 6; hb++) {
    for (let lb = 0; lb < 4; lb++) {
      const hz2 = hb / 5, lit2 = lb / 3;
      BUCK[hb * 4 + lb] = `rgba(${Math.round(20 + 118 * hz2 + 54 * lit2)},${Math.round(27 + 122 * hz2 + 56 * lit2)},${Math.round(38 + 130 * hz2 + 58 * lit2)},0.94)`;
    }
  }
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const mask = new Uint8Array(100 * 70);
  const STILL = 0.62;
  let W = 1200, H = 660, yaw = 0.38, pitch = 0.52, drag = null, last = 0;
  let mission = STILL, propPhase = 0;
  /* two layers under the moving parts: the mesh (see drawMesh) and the legend
     furniture, which only changes when the pass that is flying changes */
  const mesh = document.createElement('canvas');
  const mctx = mesh.getContext('2d');
  const base = document.createElement('canvas');
  const bctx = base.getContext('2d');
  const maskPrev = new Uint8Array(mask.length);
  let meshKey = '', baseKey = '', dpr = 1;

  const rot = (p) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy - p[1] * sy;
    const y1 = p[0] * sy + p[1] * cy;
    return [x1, y1 * cp - p[2] * sp, y1 * sp + p[2] * cp];
  };

  /* drawn at device resolution, capped at 1.5: at 2.0 a throttled phone loses
     frames, and 1.5 already removes the upscale that made the cells soft */
  function size() {
    const r = canvas.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return false;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    W = w; H = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  /* The frame should be the drawing, not the rectangle it was cut from. On a phone
     the site's rectangle left a third of the plate empty on the right, so a narrow
     viewport fits the surface itself (sampled at its real heights) plus the pass
     endpoints the aircraft flies between. Cached per camera pose. */
  let fitKey = '', fitBox = null;
  function fitBounds(SITE) {
    const key = W + 'x' + H + '|' + yaw.toFixed(4) + '|' + pitch.toFixed(4);
    if (key === fitKey) return fitBox;
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    const add = (q) => {
      if (q[0] < mnx) mnx = q[0]; if (q[0] > mxx) mxx = q[0];
      if (q[1] < mny) mny = q[1]; if (q[1] > mxy) mxy = q[1];
    };
    for (let j = 0; j < SITE.ny; j += 3) {
      for (let i = 0; i < SITE.nx; i += 3) {
        const z = SITE.Z(i, j);
        if (z == null) continue;
        add(rot([i * SITE.step, j * SITE.step, z]));
      }
    }
    /* the aircraft flies above the surface; the top padding is its headroom, so the
       frame itself is the scanned surface */
    fitKey = key; fitBox = { mnx, mxx, mny, mxy };
    return fitBox;
  }

  function paint(now) {
    if (!size()) return;
    const SITE = siteData();
    const mobile = W < 700;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#04060b'; ctx.fillRect(0, 0, W, H);

    // camera: fit the drawing and the aircraft envelope into the frame
    let mnx, mxx, mny, mxy;
    if (mobile) {
      ({ mnx, mxx, mny, mxy } = fitBounds(SITE));
    } else {
      const corners = [];
      [[0, 0], [SITE.w, 0], [0, SITE.h], [SITE.w, SITE.h]].forEach(([x, y]) => [0, 37].forEach((z) => corners.push(rot([x, y, z]))));
      mnx = 1e9; mxx = -1e9; mny = 1e9; mxy = -1e9;
      corners.forEach((q) => { mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); });
    }
    const padT = mobile ? 54 : 62, padB = mobile ? 110 : 96, padX = mobile ? 12 : 30;
    const S = Math.min((W - padX * 2) / (mxx - mnx), (H - padT - padB) / (mxy - mny));
    const ox = (W - (mxx - mnx) * S) / 2 - mnx * S;
    const oy = padT + (H - padT - padB - (mxy - mny) * S) / 2 - mny * S;
    const P = (x, y, z) => { const q = rot([x, y, z]); return [q[0] * S + ox, q[1] * S + oy, q[2]]; };

    const st = skoposPassAt(mission);
    skoposCover(mission, mask);

    /* The mesh is the whole cost of this drawing. A phone was repainting the same
       thousands of cells every frame and settling at ten; so the cells go into a
       layer of their own, painted once. The camera changing (a drag, a resize) is
       the only thing that costs a full repaint; as a pass flies, the layer only
       gains the cells that pass has just covered. Per frame that leaves a blit
       and the aircraft on top of it. */
    let changed = false;
    for (let k = 0; k < mask.length; k++) if (mask[k] !== maskPrev[k]) { changed = true; break; }
    /* the legend is composited into the mesh layer, not blitted over it each frame:
       one blit per frame is what keeps this at the phone's frame budget */
    if (paintBase(st.k, mobile)) meshKey = '';
    const camKey = W + 'x' + H + '@' + dpr + '|' + yaw.toFixed(4) + '|' + pitch.toFixed(4);
    if (camKey !== meshKey) {
      mesh.width = Math.round(W * dpr); mesh.height = Math.round(H * dpr);
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.clearRect(0, 0, W, H);
      mctx.fillStyle = '#04060b'; mctx.fillRect(0, 0, W, H);
      drawMesh(mctx, null, P, SITE);
      mctx.drawImage(base, 0, 0, W, H);
      meshKey = camKey;
      maskPrev.set(mask);
    } else if (changed) {
      drawMesh(mctx, maskPrev, P, SITE);
      maskPrev.set(mask);
    }
    ctx.drawImage(mesh, 0, 0, W, H);

    // the pass tracks, and the one that is flying now
    SKOPOS_PASSES.forEach((p, k) => {
      const A = P(p.from[0], p.from[1], 0), B = P(p.to[0], p.to[1], 0);
      const active = k === st.k;
      const done = k < st.k;
      ctx.setLineDash(p.kind === 'nadir' ? [] : [6, 5]);
      ctx.strokeStyle = active ? 'rgba(190,220,255,0.92)' : done ? 'rgba(150,182,222,0.42)' : 'rgba(150,182,222,0.20)';
      ctx.lineWidth = active ? 1.8 : 1;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      ctx.setLineDash([]);
      [A, B].forEach((Q) => {
        const dx = B[0] - A[0], dy = B[1] - A[1], m2 = Math.hypot(dx, dy) || 1;
        const tx2 = (-dy / m2) * 5, ty2 = (dx / m2) * 5;
        ctx.beginPath(); ctx.moveTo(Q[0] - tx2, Q[1] - ty2); ctx.lineTo(Q[0] + tx2, Q[1] + ty2); ctx.stroke();
      });
      if (active) {
        const u = st.q;
        const px = p.from[0] + (p.to[0] - p.from[0]) * u;
        const py = p.from[1] + (p.to[1] - p.from[1]) * u;
        const G = P(px, py, 0);
        ctx.strokeStyle = 'rgba(190,220,255,0.28)'; ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(G[0], G[1]); ctx.lineTo(P(px, py, p.from[2])[0], P(px, py, p.from[2])[1]); ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // the aircraft, and the shadow it throws on the surface below it
    const p = st.p;
    const ax = p.from[0] + (p.to[0] - p.from[0]) * st.q;
    const ay = p.from[1] + (p.to[1] - p.from[1]) * st.q;
    const az = p.from[2] + Math.sin(mission * 26) * 0.5;
    const heading = Math.atan2(p.to[1] - p.from[1], p.to[0] - p.from[0]);
    const bodyYaw = heading;
    const bodyPitch = p.kind === 'oblique' ? -0.42 : 0;
    const SCALE = mobile ? 17.0 : 15.5;
    const gi = Math.max(0, Math.min(SITE.nx - 1, Math.round(ax / SITE.step)));
    const gj = Math.max(0, Math.min(SITE.ny - 1, Math.round(ay / SITE.step)));
    const gz = SITE.Z(gi, gj) || 0;
    const GP = P(ax, ay, gz);
    const sg = ctx.createRadialGradient(GP[0], GP[1], 1, GP[0], GP[1], Math.max(8, S * 2.6));
    sg.addColorStop(0, 'rgba(4,6,12,0.46)');
    sg.addColorStop(1, 'rgba(4,6,12,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(GP[0], GP[1], Math.max(8, S * 2.6), Math.max(4, S * 1.1), 0, 0, 7);
    ctx.fill();
    // local frame: x forward, y up, z lateral. Forward maps along the pass heading,
    // up maps to site height, so the airframe sits on the surface the way it flies.
    const xf = (v) => {
      const cy = Math.cos(bodyYaw), sy = Math.sin(bodyYaw);
      const cp = Math.cos(bodyPitch), sp = Math.sin(bodyPitch);
      const fwd = v[0] * cp - v[1] * sp;
      const up = v[0] * sp + v[1] * cp;
      const xs = fwd * cy - v[2] * sy;
      const ys = fwd * sy + v[2] * cy;
      return [ax + xs * SCALE, ay + ys * SCALE, az + up * SCALE];
    };
    const faces = skoposAirframe(propPhase).map((f) => {
      const pr = f.p.map((v) => P(...xf(v)));
      const z = pr.reduce((s, q) => s + q[2], 0) / pr.length;
      const u = [f.p[1][0] - f.p[0][0], f.p[1][1] - f.p[0][1], f.p[1][2] - f.p[0][2]];
      const v = [f.p[2][0] - f.p[0][0], f.p[2][1] - f.p[0][1], f.p[2][2] - f.p[0][2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const m = Math.hypot(...n) || 1;
      const d = Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / m);
      const up = n[1] / m;
      const k = (0.22 + 1.05 * d) * (up > 0.45 ? 1.34 : 1);
      return { pr, z, k, c: f.c, a: f.a };
    }).sort((a, b) => b.z - a.z);
    faces.forEach((f) => {
      const [r, g, b] = f.c;
      ctx.beginPath();
      f.pr.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.closePath();
      ctx.fillStyle = `rgba(${Math.round(Math.min(255, r * f.k * 255))},${Math.round(Math.min(255, g * f.k * 255))},${Math.round(Math.min(255, b * f.k * 255))},${f.a})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(198,214,236,${0.06 * f.a})`;
      ctx.lineWidth = 0.6; ctx.stroke();
    });

    // annotation
    const airP = P(ax, ay, az);
    ctx.font = MONO(mobile ? 8.5 : 9.5);
    ctx.fillStyle = 'rgba(233,236,242,0.62)';
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(233,236,242,0.24)'; ctx.lineWidth = 1;
    /* the label sits in the furniture register at the top left on a phone, beside
       the aircraft on a desk. Either way the leader runs to the aircraft itself:
       a stub that points at nothing labels nothing. */
    const LABEL = 'AIRFRAME · REPRESENTATIVE';
    const tw = ctx.measureText(LABEL).width;
    let alx, aly;
    if (mobile) {
      alx = 14; aly = 22;
    } else {
      const rightX = airP[0] + 44;
      alx = rightX + tw < W - 24 ? rightX : Math.max(24, airP[0] - 44 - tw);
      aly = Math.max(20, Math.min(H - 150, airP[1] - 42));
    }
    const toRight = alx > airP[0];
    const ex = toRight ? alx - 6 : alx + tw + 6;
    const tipX = airP[0] + (toRight ? 9 : -9);
    const tipY = airP[1] - 8;
    const elbowX = toRight ? Math.max(tipX + 10, ex - 20) : Math.min(tipX - 10, ex + 20);
    ctx.beginPath();
    ctx.moveTo(ex, aly - 3);
    ctx.lineTo(elbowX, aly - 3);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillText(LABEL, alx, aly);

  }

  /* the legend is furniture, not motion: it repaints when the flying pass changes,
     and reports whether it did */
  function paintBase(activeK, mobile) {
    const key = W + 'x' + H + '@' + dpr + '|' + activeK;
    if (key === baseKey) return false;
    base.width = Math.round(W * dpr); base.height = Math.round(H * dpr);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, W, H);
    bctx.font = MONO(mobile ? 8.5 : 9.5);
    bctx.textAlign = 'left';
    const lx = mobile ? 14 : 26;
    let ly = H - (mobile ? 88 : 100);
    bctx.fillStyle = 'rgba(233,236,242,0.42)';
    bctx.fillText('FIVE PASSES', lx, ly - 14);
    SKOPOS_PASSES.forEach((p, k) => {
      const active = k === activeK;
      bctx.strokeStyle = active ? 'rgba(190,220,255,0.9)' : 'rgba(150,182,222,0.26)';
      bctx.lineWidth = active ? 1.8 : 1;
      bctx.setLineDash(p.kind === 'nadir' ? [] : [5, 4]);
      bctx.beginPath(); bctx.moveTo(lx, ly); bctx.lineTo(lx + 20, ly); bctx.stroke();
      bctx.setLineDash([]);
      bctx.fillStyle = active ? 'rgba(233,236,242,0.85)' : 'rgba(233,236,242,0.40)';
      bctx.fillText(`${k + 1} · ${p.label}`, lx + 27, ly + 3);
      ly += mobile ? 14 : 16;
    });
    bctx.fillStyle = 'rgba(233,236,242,0.30)';
    bctx.fillText('PASS HEIGHTS COMPRESSED TO FIT THE SITE', lx, H - (mobile ? 10 : 12));
    baseKey = key;
    return true;
  }

  let running = false, lastPaint = -1e9;
  /* one pass over a set of cells: the footprint (a full repaint only), the shaded
     cells in depth order, then the cell edges as two batched strokes rather than
     one path per cell. prev is null for a full repaint, or the mask as it was
     before this frame, in which case only the cells that just gained coverage
     are drawn. */
  function drawMesh(g, prev, P, SITE) {
    if (!prev) {
      const foot = [[0, 0], [SITE.w, 0], [SITE.w, SITE.h], [0, SITE.h]].map(([x, y]) => P(x, y, 0));
      g.beginPath();
      foot.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.strokeStyle = 'rgba(233,236,242,0.10)'; g.lineWidth = 0.8; g.stroke();
    }
    const quads = [];
    const edgeBright = [], edgeDim = [];
    const step = 2;
    for (let j = 0; j + step < SITE.ny; j += step) {
      for (let i = 0; i + step < SITE.nx; i += step) {
        const m = mask[j * SITE.nx + i];
        if (!m) continue;
        if (prev && (prev[j * SITE.nx + i] & m) === m) continue;
        const z00 = SITE.Z(i, j), z10 = SITE.Z(i + step, j), z11 = SITE.Z(i + step, j + step), z01 = SITE.Z(i, j + step);
        if (z00 == null || z10 == null || z11 == null || z01 == null) continue;
        const x0 = i * SITE.step, y0 = j * SITE.step;
        const x1 = x0 + step * SITE.step, y1 = y0 + step * SITE.step;
        const n = [(z00 - z10 + z01 - z11) * 0.5, (z00 - z01 + z10 - z11) * 0.5, step * SITE.step];
        const nn = Math.hypot(...n) || 1;
        const lit = Math.max(0.18, Math.abs((n[0] / nn) * L[0] + (n[1] / nn) * L[1] + (n[2] / nn) * L[2]));
        const hz = (z00 + z10 + z11 + z01) / 4 / 36.84;
        const c = P((x0 + x1) / 2, (y0 + y1) / 2, (z00 + z10 + z11 + z01) / 4);
        const pts = [P(x0, y0, z00), P(x1, y0, z10), P(x1, y1, z11), P(x0, y1, z01)];
        quads.push({
          z: c[2],
          pts,
          fill: BUCK[Math.min(5, Math.round(hz * 5)) * 4 + Math.min(3, Math.round(lit * 3))],
          edge: 0,
        });
        (m & 2 ? edgeBright : edgeDim).push(pts);
        if (m & 2) {
          const zr = SITE.Z(i + step, j), zd = SITE.Z(i, j + step);
          if (zr != null && Math.abs(zr - z00) > 1.4) {
            const zl = Math.min(zr, z00);
            quads.push({ z: P(x1, y0, zl)[2], pts: [P(x1, y0, z00), P(x1, y0, zr), P(x1, y1, zr), P(x1, y1, z00)], fill: 'rgba(44,52,66,0.92)', edge: 1 });
          }
          if (zd != null && Math.abs(zd - z00) > 1.4) {
            quads.push({ z: P(x0, y1, Math.min(zd, z00))[2], pts: [P(x0, y1, z00), P(x1, y1, z00), P(x1, y1, zd), P(x0, y1, zd)], fill: 'rgba(38,46,60,0.92)', edge: 1 });
          }
        }
      }
    }
    quads.sort((a, b) => b.z - a.z);
    quads.forEach((q) => {
      g.beginPath();
      q.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.fillStyle = q.fill; g.fill();
      if (q.edge === 1) {
        g.closePath();
        g.strokeStyle = 'rgba(198,214,236,0.14)'; g.lineWidth = 0.6; g.stroke();
      }
    });
    g.lineWidth = 0.6;
    g.strokeStyle = 'rgba(198,214,236,0.07)';
    g.beginPath();
    edgeDim.forEach((pts) => { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); });
    g.stroke();
    g.strokeStyle = 'rgba(198,214,236,0.16)';
    g.beginPath();
    edgeBright.forEach((pts) => { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); });
    g.stroke();
  }

  function loop(now) {
    if (now - lastPaint < FIGURE_STEP) { if (running) requestAnimationFrame(loop); return; }
    const dt = last ? Math.min(50, now - last) : 16;
    last = now; lastPaint = now;
    mission = (mission + dt / 26000) % 1;
    propPhase += dt * 0.028;
    paint(now);
    if (running) requestAnimationFrame(loop);
  }

  if (reduce) {
    requestAnimationFrame(() => paint(0));
    window.addEventListener('resize', () => paint(0));
    whenVisible(canvas, () => paint(0), () => {});
  } else {
    whenVisible(canvas, () => {
      if (running) return;
      running = true;
      paint(0);
      requestAnimationFrame(loop);
    }, () => { running = false; });
  }

  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag.x) * 0.007;
    pitch = Math.max(0.10, Math.min(0.80, pitch + (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY };
    if (reduce) paint(0);
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; });
}

const skoposEl = document.getElementById('skopos-canvas');
const skoposRead = document.getElementById('skopos-read');
if (skoposEl && skoposRead) {
  const skoposOut = readout(skoposRead);
  flySkopos(skoposEl, skoposOut);
  skoposOut.idle();
}

/* ================= AIMC — the device, in section, with the pair ================= */

const AIMCX = {
  device: {
    t: 'One device',
    b: 'A metal-oxide-metal stack whose conductance is the stored weight. Programming moves oxygen vacancies through the oxide until they form a filament between the electrodes; erasing breaks it. Reading is a small bias that leaves the filament where it is, so read and write are the same physical quantity at different amplitudes.',
    arch: 'Constraint: conductance is set by a filament whose exact shape is not controlled, which is where programming noise and drift come from. The model carries both rather than pretending the write is exact.',
  },
  pair: {
    t: 'Two devices, one weight',
    b: 'Every weight is a pair. One device is programmed up, the other down, and the column reads the difference of their currents. Positive and negative weights therefore need no negative conductance and no second supply, and the subtraction happens in the wires rather than in a converter.',
    arch: 'Trade-off: the pair doubles the device count and the write time, and buys the whole signed weight range plus common-mode rejection, since a drift that moves both devices equally cancels in the difference.',
  },
  array: {
    t: 'The array',
    b: 'Rows are driven at one end and columns end in a virtual ground, which is the circuit the repository solves: exact sparse nodal analysis with the column line\'s own resistance in it. Inputs arrive as voltages on the rows and the multiply-accumulate lands as a current on each column.',
    arch: 'Constraint: the column line is resistive and every device on it sees a slightly different bias, so IR drop is a modelled error term, not a footnote. The solver exists because that term grows with array size.',
  },
  convert: {
    t: 'The periphery',
    b: 'Where a converter appears, the repository says so: a converter per column in the classification case, and none at all in the cryogenic decision-tree chain, where the comparison is done in the analog domain and the tree never needs a sampled value.',
    arch: 'Trade-off: removing the converter removes the dominant energy cost of a conventional accelerator and gives up the ability to look at the number, which is why the no-converter claim only holds for the decision-tree workload.',
  },
};

function animateAimc(canvas, out) {
  const ctx = canvas.getContext('2d');
  const mono = (px) => `500 ${px}px "GT America", system-ui, sans-serif`;
  /* the lettering goes to whichever layer is being painted: the still scene or
     the live overlay */
  let tgt = ctx;
  const lab = (txt, x, y, a = 0.8, align = 'left', px = 10) => {
    tgt.fillStyle = hair(a); tgt.font = mono(px); tgt.textAlign = align;
    tgt.fillText(txt, x, y);
  };
  let W = 1200, H = 672, anchors = [], t0 = 0, dpr = 1;
  const scene = document.createElement('canvas');
  const sctx = scene.getContext('2d');
  let sceneKey = '', geo = null;

  function size() {
    const r = canvas.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return false;
    dpr = Math.min(1.5, Math.max(1, Math.round((window.devicePixelRatio || 1) * 10) / 10));
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    W = w; H = h;
    return true;
  }

  /* the still scene, at the canvas's own resolution, painted only when the
     frame changes */
  function paintScene() {
    const key = W + 'x' + H + '@' + dpr;
    if (key === sceneKey) return;
    scene.width = canvas.width; scene.height = canvas.height;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    geo = drawStatic(sctx, layout());
    sceneKey = key;
  }

  /* The chip is a still drawing with three things moving on it: the two
     filaments, the current on the leads, and the row the crossbar is reading.
     It used to be redrawn whole, every frame, at one pixel per point. So it is
     drawn in two layers instead: the scene once, then the moving parts over it.
     That is what lets the scene sit at device resolution without costing the
     animation its frame. */
  function metrics() {
    const mob = W < 700;
    const w = mob ? W * 0.22 : W * 0.125;
    const top = mob ? H * 0.09 : H * 0.095;
    const cxA = mob ? W * 0.28 : W * 0.215;
    const cxB = mob ? W * 0.72 : W * 0.375;
    return { mob, w, top, cxA, cxB };
  }

  /* the parts of a stack that never move: substrate, oxide, electrodes, leads */
  function stackBase(g, cx, w, top, small) {
    const hTop = H * (small ? 0.10 : 0.15), hOx = H * (small ? 0.24 : 0.46), hBot = H * (small ? 0.10 : 0.15), hSub = H * 0.028;
    const x0 = cx - w / 2, x1 = cx + w / 2;
    g.fillStyle = 'rgba(120,132,150,0.12)';
    g.fillRect(x0 - 10, top + hTop + hOx + hBot, w + 20, hSub);
    g.strokeStyle = hair(0.24); g.lineWidth = 1;
    g.strokeRect(x0 - 10, top + hTop + hOx + hBot, w + 20, hSub);
    g.fillStyle = 'rgba(70,86,110,0.20)';
    g.fillRect(x0, top + hTop, w, hOx);
    g.strokeStyle = hair(0.34); g.strokeRect(x0, top + hTop, w, hOx);
    g.fillStyle = 'rgba(168,182,204,0.34)';
    g.fillRect(x0, top, w, hTop);
    g.strokeStyle = hair(0.55); g.strokeRect(x0, top, w, hTop);
    g.fillStyle = 'rgba(168,182,204,0.34)';
    g.fillRect(x0, top + hTop + hOx, w, hBot);
    g.strokeRect(x0, top + hTop + hOx, w, hBot);
    const yTop = top + hTop / 2, yBot = top + hTop + hOx + hBot / 2;
    g.strokeStyle = hair(0.30); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x0 - 62, yTop); g.lineTo(x0, yTop); g.stroke();
    g.beginPath(); g.moveTo(x1, yBot); g.lineTo(x1 + 62, yBot); g.stroke();
    return { x0, x1, top, yTop, yBot, oxTop: top + hTop, oxBot: top + hTop + hOx, cx };
  }

  /* what moves inside one stack: the current on the leads and the filament */
  function stackLive(g, G, s) {
    const { x0, x1, yTop, yBot, oxTop, oxBot, cx } = G;
    g.setLineDash([5, 9]);
    g.lineDashOffset = -s * 60;
    g.strokeStyle = 'rgba(150,200,245,0.75)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x0 - 62, yTop); g.lineTo(x0, yTop); g.stroke();
    g.beginPath(); g.moveTo(x1, yBot); g.lineTo(x1 + 62, yBot); g.stroke();
    g.setLineDash([]); g.lineDashOffset = 0;
    const n = 11;
    const fill = 0.15 + 0.85 * s;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const y = oxBot - f * (oxBot - oxTop) * fill;
      const r = 2.6 + 1.4 * Math.sin(f * Math.PI);
      g.beginPath(); g.arc(cx, y, r, 0, 7);
      g.fillStyle = `rgba(196,222,255,${0.30 + 0.55 * s})`; g.fill();
    }
    if (fill < 0.98) {
      const gapY = oxBot - fill * (oxBot - oxTop);
      g.strokeStyle = hair(0.22); g.setLineDash([2, 4]); g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx, gapY); g.lineTo(cx, oxTop + 2); g.stroke();
      g.setLineDash([]);
    }
  }

  /* the geometry both layers need to agree on */
  function layout() {
    const M = metrics();
    const { mob, w, top, cxA, cxB } = M;
    const ax0 = mob ? W * 0.17 : W * 0.585, ax1 = mob ? W * 0.90 : W * 0.945;
    const ay0 = mob ? H * 0.66 : H * 0.175, ay1 = mob ? H * 0.86 : H * 0.78;
    const cols = 6, rows = 4;
    const cw = (ax1 - ax0) / cols, ch = (ay1 - ay0) / rows;
    const nx = mob ? W * 0.50 : W * 0.535;
    /* the node sits under the bottom lead, whose centre is half an electrode
       below the oxide: hTop + hOx + hBot / 2, then the gap the original used */
    const ny = mob ? top + H * (0.10 + 0.24 + 0.05) + H * 0.075 : top + H * (0.15 + 0.46 + 0.075) + H * 0.062;
    return { ...M, ax0, ax1, ay0, ay1, cols, rows, cw, ch, nx, ny, lastColX: ax0 + (cols - 1) * cw + cw / 2, firstRowY: ay0 + ch / 2 };
  }

  function drawStatic(g, K) {
    tgt = g;
    const { mob, w, top, cxA, cxB, nx, ny, ax0, ax1, ay0, ay1, cols, rows, cw, ch, lastColX, firstRowY } = K;
    g.fillStyle = '#04060b'; g.fillRect(0, 0, W, H);
    const A = stackBase(g, cxA, w, top, mob);
    const B = stackBase(g, cxB, w, top, mob);

    const gy = mob ? A.top + H * 0.05 + 3 : A.top - 12;
    lab('G+', cxA, gy, mob ? 0.60 : 0.72, 'center', 11);
    lab('G−', cxB, gy, mob ? 0.60 : 0.72, 'center', 11);
    if (!mob) {
      lab('TOP ELECTRODE', A.x0 - 74, A.yTop + 3, 0.42, 'right', 9);
      lab('OXIDE', A.x0 - 74, (A.oxTop + A.oxBot) / 2 + 3, 0.42, 'right', 9);
      lab('BOTTOM ELECTRODE', A.x0 - 74, A.yBot + 3, 0.42, 'right', 9);
      lab('FILAMENT', B.x1 + 74, A.oxBot - 10, 0.55, 'left', 9);
    } else {
      lab('OXIDE', A.x0 - 10, (A.oxTop + A.oxBot) / 2 + 3, 0.42, 'right', 8);
      lab('FILAMENT', B.x1 + 10, A.oxBot - 6, 0.50, 'left', 8);
    }

    // subtraction node
    g.strokeStyle = hair(0.32); g.lineWidth = 1;
    g.beginPath(); g.moveTo(A.x1 + 62, A.yBot); g.lineTo(nx - 24, ny - 12); g.stroke();
    g.beginPath(); g.moveTo(B.x1 + 62, B.yBot); g.lineTo(nx - 24, ny + 12); g.stroke();
    g.beginPath(); g.arc(nx, ny, 22, 0, 7);
    g.fillStyle = 'rgba(150,172,205,0.10)'; g.fill();
    g.strokeStyle = hair(0.55); g.lineWidth = 1.3; g.stroke();
    lab('−', nx, ny + 6, 0.85, 'center', 18);
    lab('G+ − G−', nx, ny + (mob ? 38 : 42), 0.72, 'center', 11);

    // crossbar rails, then the taps under every column
    for (let r = 0; r < rows; r++) {
      const y = ay0 + r * ch + ch / 2;
      g.strokeStyle = hair(0.22); g.lineWidth = 1;
      g.beginPath(); g.moveTo(ax0 - 28, y); g.lineTo(lastColX, y); g.stroke();
    }
    for (let c = 0; c < cols; c++) {
      const x = ax0 + c * cw + cw / 2;
      g.strokeStyle = hair(0.22); g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, firstRowY); g.lineTo(x, ay1); g.stroke();
    }
    for (let c = 0; c < cols; c++) {
      const x = ax0 + c * cw + cw / 2;
      g.strokeStyle = hair(0.26); g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, ay1); g.lineTo(x, ay1 + (mob ? 12 : 16)); g.stroke();
      const t0y = ay1 + (mob ? 12 : 16);
      g.beginPath();
      g.moveTo(x - 6, t0y); g.lineTo(x + 6, t0y); g.lineTo(x, t0y + 11);
      g.closePath();
      g.fillStyle = 'rgba(150,172,205,0.22)'; g.fill();
      g.strokeStyle = hair(0.40); g.stroke();
    }
    const noteY = ay1 + (mob ? 32 : 46);
    const noteX = (ax0 + lastColX) / 2;
    if (mob) {
      lab('ONE WEIGHT · TWO DEVICES · G+ − G−', noteX, noteY, 0.50, 'center', 8);
      lab('ROOM-TEMPERATURE MVM FRONT END · ONE CONVERTER PER COLUMN', noteX, noteY + 12, 0.44, 'center', 8);
      lab('CRYOGENIC DECISION-TREE CHAIN · NO CONVERTER IN THE PATH', noteX, noteY + 24, 0.30, 'center', 8);
    } else {
      lab('ROOM-TEMPERATURE MVM FRONT END · ONE CONVERTER PER COLUMN', noteX, noteY, 0.46, 'center', 8);
      lab('CRYOGENIC DECISION-TREE CHAIN · NO CONVERTER IN THE PATH', noteX, noteY + 15, 0.32, 'center', 8);
    }
    lab('ROW DRIVERS', ax0 - 28, firstRowY - 12, 0.45, 'left', 9);

    anchors = [
      { id: 'device', x: cxA, y: (A.oxTop + A.oxBot) / 2 },
      { id: 'pair', x: nx, y: ny },
      { id: 'array', x: (ax0 + ax1) / 2, y: (ay0 + ay1) / 2 },
      { id: 'convert', x: (ax0 + ax1) / 2, y: ay1 + 24 },
    ];
    tgt = ctx;
    return { A, B };
  }

  function drawLive(g, st, K, G) {
    tgt = g;
    const { mob, cxA, cxB, ax0, ay0, cols, rows, cw, ch, lastColX, firstRowY } = K;
    const sA = 0.5 + 0.5 * Math.sin(st * 2.0);
    const sB = 0.5 + 0.5 * Math.sin(st * 2.0 + Math.PI);
    stackLive(g, G.A, sA);
    stackLive(g, G.B, sB);

    const sweep = Math.floor(st * 1.6) % rows;
    const magR = 1, magC = 3;
    // the row the array is reading this beat
    {
      const y = ay0 + sweep * ch + ch / 2;
      g.strokeStyle = 'rgba(150,200,245,0.78)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(ax0 - 28, y); g.lineTo(lastColX, y); g.stroke();
    }
    for (let r = 0; r < rows; r++) {
      const live = r === sweep;
      for (let c = 0; c < cols; c++) {
        if (r === magR && c === magC) continue;
        const x = ax0 + c * cw + cw / 2, y = ay0 + r * ch + ch / 2;
        const k = 0.18 + 0.44 * (live ? 1 : 0.4);
        g.fillStyle = `rgba(168,196,232,${k})`;
        g.fillRect(x - 4, y - 10, 8, 20);
        g.strokeStyle = hair(live ? 0.42 : 0.20); g.lineWidth = 0.8;
        g.strokeRect(x - 4, y - 10, 8, 20);
      }
    }
    // the magnified crossing: the pair every stored weight is
    {
      const x = ax0 + magC * cw + cw / 2, y = ay0 + magR * ch + ch / 2;
      const live = magR === sweep;
      const R = Math.min(cw * 0.60, ch * 0.78);
      g.fillStyle = '#04060b';
      g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      g.strokeStyle = hair(0.34); g.setLineDash([3, 4]); g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke();
      g.setLineDash([]);
      const bw = Math.min(R * 0.42, 15), bh = R * 1.05, gap = R * 0.36;
      for (const dx of [-gap / 2 - bw / 2, gap / 2 + bw / 2]) {
        g.fillStyle = `rgba(176,204,240,${live ? 0.70 : 0.50})`;
        g.fillRect(x + dx - bw / 2, y - bh / 2, bw, bh);
        g.strokeStyle = hair(live ? 0.55 : 0.36); g.lineWidth = 0.9;
        g.strokeRect(x + dx - bw / 2, y - bh / 2, bw, bh);
      }
      lab('−', x, y + 3, 0.66, 'center', 10);
      if (!mob) lab('EVERY STORED WEIGHT IS TWO DEVICES · G+ − G−', (ax0 + lastColX) / 2, ay0 - 22, 0.50, 'center', 9);
    }
    tgt = ctx;
  }

  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let running = false, lastA = -1e9;
  function frame(now) {
    if (!size()) { if (running) requestAnimationFrame(frame); return; }
    if (now - lastA < FIGURE_STEP) { if (running) requestAnimationFrame(frame); return; }
    lastA = now;
    if (!t0) t0 = now;
    const st = still ? 1.2 : (now - t0) / 1000;
    try {
      paintScene();
      const K = layout();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(scene, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLive(ctx, st, K, geo);
    } catch (e) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#04060b'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(233,236,242,0.92)'; ctx.font = mono(12); ctx.textAlign = 'left';
      ctx.fillText('This drawing could not be made on this device: ' + e.message, 16, 26);
    }
    if (running) requestAnimationFrame(frame);
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    let best = null, bd = Infinity;
    anchors.forEach((a) => {
      const d = Math.hypot(x - a.x, y - a.y);
      if (d < bd) { bd = d; best = a; }
    });
    if (best && bd < 130) out.show(AIMCX[best.id]);
  });
  if (still) requestAnimationFrame(() => { size(); frame(performance.now()); });
  else whenVisible(canvas, () => {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }, () => { running = false; });
}

const aimcCanvasEl = document.getElementById('aimc-canvas');
const aimcReadEl = document.getElementById('aimc-read');
if (aimcCanvasEl && aimcReadEl) {
  const aimcOut2 = readout(aimcReadEl);
  animateAimc(aimcCanvasEl, aimcOut2);
  aimcOut2.idle();
}

/* AIMC results: three plots from the public AIMC-project results files. */
/* Reconstructed surface, sampled at 0.5 m from survey_mesh.obj (70 x 100 cells). */
const MESH = [
'QPPPOPPPOPQPPPONOOPPPPPQPPQPPOOOPOOOOOOOOPPPOPPPOPPOPQOOPOOPOOPPPPOOPQ',
'PMLLJJLLIJLIJJJHJIIJGGIKKKLIJJJJKJJJJJJJJKJJJJJJHIJHIJJJJJILJILLLLJJLP',
'PEprqqrpqrppooopqrppqqqpqpqqrrsprquxwqutssqppoopnpproopopprruusstqpuEP',
'PHb5445657866865794667544766677868flmf98a6b7a455777544844448b8ryzxxAGP',
'QHa1111111111111111111000000000001bffc400000111111111111111113jppuwxFO',
'QIa11111111111111111100100000000028ffb40000111111111111111111111116nEO',
'QJb11111111111111111111110000000039ffb40001111111111111111111111119mEP',
'QJe1111111111111111111111000000001aggc40011111111111111111111111114nEP',
'QJe1111111111111111111111000000002bggb41111111111122222222211111116pDP',
'QIb1111111111111111111111100000002bfgc40111111112222222222222111117lDQ',
'QGe1111111111111111111111110000001bggb41111111122233333333222221116oFP',
'QGb1111111111111111111111110000001bggb41111111223333333333332222114jEQ',
'QJe11111111111111111111111110000018ggc41111112233344444444333322213lCP',
'QEc2111111111111111111111111000002cggd41111122234768887544443332223pEO',
'QHc11111111111111111111111111100029ggd41111223348gjlklie64444333226nDO',
'QH92111111111111111111111111111002aggd4111222334bszzzzzp84444433325pEO',
'QGa1111111111111111111111111111112bggd4111223344euzzzAzr84444433326jGP',
'QIb2111111111111111111111111111112bggc3111223344dtzAAAzr85444443335mEP',
'QCb2111111111111111111111111111112bggc4111223445ftzAAAzp85544443337nCP',
'PHc2211111111111111111111111111111aggc4112233446dtzzzzzt85544444336pCP',
'QEd2221111111111111111111111111112aggd4112223444fswwxxxn8555444433bpEP',
'QEd2222111111111111111111111111112aggd411122344469lglllb55544444336oCO',
'PEb2222111111111111111111111111111agfb41122334444578987655544443336oFO',
'QGd2212111111111111111111111111111bee531122233444455555555444444338oFP',
'QJd2222111111111111111111111111111567211122233444445555554444443326oHQ',
'QJg2222211111111111111111111111111112211122233444444444444444433336nIQ',
'QJe2221221111111111111111111111111212211112223344444444444444433328pGQ',
'QDd22221221111111111111111111111147a9721112223334444444444444333226lEO',
'QEebaabbbaa968aaba6789aaa411114688gkjf6aa98b98cbbcd9bb8cb8aa8999ab8nEN',
'QCrsrrssrsrppprrsrrqrrqpql71115jqqqsssrpqpqssqrrrstsstrtssssrrrrrsqwGP',
'QLAzzAzzzzzzzzzzzzzzzzzzzq81116rzzzzzzzzyzzzAAABBBCCBCCBBBBBBAAAAzAENR',
'QMBzzAzAzzzzzzzzzzzzzzzzzs71117tzzzzzzzzzzzzAAAAAAABBBABBABBBBAAAABEJO',
'QBxxxxvxxuxwwwwxyxxxxxxxxq71116rxxxxvxxxwxxxxyxxxxxzyyxxyyyzyzyyyxxzFN',
'Qzkkljlijihiijijijjklljlkf61114gijkjkjjjjkijjlljlmlmnllmmmkllkllllloEP',
'QHb6664364413434644666556421111246767688656676978878987898778878768kEQ',
'QGb666111111111111111111111111111111112111122223223232232222232222bpFQ',
'QEb3532121111111111111111111111211111112222222222222222222222222226oIQ',
'PC93431111112121111112211221211211211222222222222222222222222222228lGQ',
'PC93432212112222212233232222222222222222222222222222222222222222229pGP',
'QF8443222222222222246643222222222222222222456542322332222222222222alFO',
'QCb4432bb86554222236a97422222222222222223347aa64333333333333333222bpIM',
'RIb4443kqnnmna533346ba8433333222222223333358bb84434444334333333333dpEN',
'RBf4443lxyyyxq844446bb8444433333222333344458bb944444444444444444448oJQ',
'SGc4444izzzzyt644448bb964444433333333444445acc945544545555444444448mIT',
'TBc5555kAAAAzv75666adda65554444333344445557bddb6666666666666666566cqHO',
'UEe6666hBBCBAu66666beeb66666544444444456667cffc7787777777677776776dpFK',
'VLg8888mCCBBAv88888dggd88776655444444566779dggd9888898888888888888frFJ',
'XPh9999lzzxxyuc99a9dihf9988876654444566788bgiigbbbbbbbabbabaaaaaabgvGO',
'YQhbbbbfmmomrgbbbbcgiifbba988765444566789abgjjidccccccccbcbcbbbbbbitJQ',
'ZJgcdecdfgfefddddddglkhcbbba886654556788abdiklieddddddddddddddddddiuJT',
'XMiddgddddddddddddeillhddcba98765556678abbdilligefffffeeeeeeeeeeefkxLV',
'XBgdddddddddddeeeefilliddcbb98765556688abdejmmlgfffffffffffffeeeeejtNX',
'VEhdddddddddddddeeejlljddcbb99766556689abcfjmmkgffffffffffffeeeeeeiuMZ',
'Uxiddfdddddddddddddikkidcbbb98765556678abceillkgeeeeeeeeeeeeeeeeddjwO-',
'TCgcdeccccccdcdddddddddcbbaa887655566789bbdillieddededddddddddddddiuO_',
'QDdbbdbbbbbbbbbbbbccbbbbbb988766545666889bcgkkidddddddddddccccccccfuO-',
'Pzf9ada9a9aaaaaaabaabbaa988876654445667889bfiiebbbbbbbbbbbbbbabbbbfuOY',
'QId78a8888888888898888888877665444445667888bddaaaaaaaaa99a99999998bsLV',
'Tzf679666666677777777776776655444444456667888888888888888888888877ctJV',
'UDe8686687788888886767767867766667676767666777777787898888a8777888bsKT',
'TGffeegdfedgdgfggfghffdfghhggggfeggfffeffb6667bcdgfegegedggefbfegffqGT',
'SFssrssssuttsstttuuuuuuttutuuussststttuuun9669gnuuuuuuuuuuuuuuuuutsuFS',
'RJBAAABBAAABBBBBBBCBCCBCCCCCCCCCCCCCCCCCCub57eitCCCDCDCCCCCCCCCBBCCDHR',
'RLBAAABBBAABBBBBBBBBBCBBCCCCCABCCCCCCCCCCvc46dkuCDDCCCCCCCCCCCCCCCCEKS',
'RHxyxxxxvxxxyzyyyzyyzyxxyxzzyxxzwyzyyxzyysc447gsyAAzzzzzzzzzzzzzzzzAJQ',
'RIjilmiijikijmjlkljjljjkkklllljlmlmllmmklg9455bimnnnlnmmnlnnmllnlllrDO',
'RIc49g434344454445435445446556456666566565445556677668666666666667drGP',
'RLc38f333333333333333333344444444444444444555555555555555544444448bmDR',
'RDc46e333333333333333333344444444444444445555555666655555555444446bnHS',
'QGd45e333333333333333333444444444444444455555666666666665555544447bnER',
'RGd44c333333333333334334444444444444444555556666666666666655555446dnGS',
'RHg48b3333333333333433444444444444444445555666666666666666665554469qHQ',
'SGg4aj333333333333444444444444444444456556666666777866666666655556bqGS',
'RFg4ai333333433444444444444446566566668888888989999b87776666665556bnER',
'Pzf47m44444444446877687687888baab9baddbedefgegfeffgfda877666666556dqIS',
'KEe49h44444444446cdddddddddeeeeeeeefffggggghhhhhiiiiie877776666656apDR',
'RJf49e44444444445bdddddddddddddeeeeffggggggghhiiiiiiig888777666666dpFT',
'SJd4bn444444444449cbbbbbbbccccccddddddedeeffggfggggghd888877766666bpFR',
'SGd4bo44444444444455455555565665666666677888889aaaabba888887766667doCR',
'SJd4bm444444444444444444444444444445556666778888888888888888776668dnEU',
'SHd4bm444444444444444444444444444445566666778888889998888888776668bpET',
'TEe4bp444444444444444444444444444445566666788888899999988888777668cqIU',
'TFg4bn444446686764566766664656764445566667788888999999998888877666bpGO',
'TIg4bn4448ddddccbbbcddcbbdcbceda5455566667788888999999998888877666dqGQ',
'TDg4cn445biiiiiiiiiiihiiiiiiiihe6455566667788888899999998888877667epHO',
'TJf4cs446biiiihihiiiiihhiihhiihf6455566667788888899999998888877668bpGQ',
'TKd4dn444adefedffffedddefdceddfb6445566666778888899999988888877667coGR',
'THg4dl444455654555545555545555554445566666778888888888888888777666cnHU',
'UJd5do444444444444444444444444444445556666677888888888888888776666bnJT',
'UGd5dpd55545444444444444444444444445556666677788888888888887776666aqJT',
'TGf5dyd55555444444444444444444444445555666667778888888888877766666dnGT',
'TEe5dud55545444444444444444444444444455666666777888888888777666666cmIU',
'UJg5dvd55555444444444444444444444444455566666677777878777776666666boFQ',
'TKh5dqd55555444444444444444444444444555566666667777777777766666666apFS',
'UNb5dud55555554444444444444444444444445556666666677777666666666666dnIT',
'TMf6ene55555544444444444444444444446555655666666666676766666666666anJT',
'TKg78x88877787ab986864b8668767777888777a988ab78a88988aa98878888988aoIT',
'TKnnnAnlnlmlnnnnnnjjklnkllnlllnlnlmkllmopnmnrnonopnplqnlnnlmmmnnlllsGT',
'TIzzFBzzBCzzEDEEBCCACCBBCDCDDDDCDDEEEEEEGEDFGEGEGHGIFFGGGHFGGHFEFEFGPT',
'TPOQQSQQQPQPORRRQQQQRSPPRSOSRSRRSSTSTTTTTSRSQRRRSSTRSSQRTUVTVUUUUTUUTU'
].join('\n');

(function aimcResults() {
  const figs = document.querySelectorAll('#aimc-results .res, #slam-results .res');
  if (!figs.length) return;
  const NS = 'http://www.w3.org/2000/svg';
  // margins carry the axis titles: the rotated title gets its own column so it never sits on the
  // tick numbers, and the plot area runs down to the axis so no dead band is left under the data
  const W = 340, H = 200, L = 62, R = 78, T = 12, B = 34;
  const ink = (a) => `rgba(233,236,242,${a})`;

  const el = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };

  function scale(cfg, px0, px1, invert) {
    const { min, max, log } = cfg;
    const t = log
      ? (v) => (Math.log10(v) - Math.log10(min)) / (Math.log10(max) - Math.log10(min))
      : (v) => (v - min) / (max - min);
    return (v) => (invert ? px1 - t(v) * (px1 - px0) : px0 + t(v) * (px1 - px0));
  }

  function ticks(cfg) {
    const out = [];
    if (cfg.log) {
      const a = Math.ceil(Math.log10(cfg.min)), b = Math.floor(Math.log10(cfg.max));
      for (let e = a; e <= b; e++) out.push({ v: Math.pow(10, e), label: '1e' + e });
    } else {
      (cfg.ticks || []).forEach((v) => out.push({ v, label: String(v) }));
    }
    return out;
  }

  function plotDots(fig, spec) {
    const x0 = L, x1 = W - R, y0 = T, y1 = H - B;
    const n = spec.cats.length, step = (x1 - x0) / n;
    /* six variants in a 200 unit plot area leave 33 units a label, and the long
       ones ran into their neighbours at every screen size. Where a label is
       wider than its slot the row is set in two lines, which costs the plot a
       few units of height rather than a word */
    const wrap = Math.max(...spec.cats.map((c) => c.length)) * 9 * 0.56 > step * 0.9;
    const HH = wrap ? 210 : H;
    const svg = el('svg', { viewBox: `0 0 ${W} ${HH}`, role: 'img', 'aria-label': spec.aria });
    const sy = scale(spec.y, y0, y1, true);
    svg.appendChild(el('rect', { x: x0 - 10, y: y0 - 8, width: (x1 - x0) + 18, height: (y1 - y0) + 16, fill: 'rgba(6,8,13,0.72)', stroke: ink(0.07), 'stroke-width': 1 }));
    const tickFont = { 'font-size': 9, fill: ink(0.80), 'font-family': '"GT America", system-ui, sans-serif', 'font-weight': 500, 'letter-spacing': '0.04em' };
    ticks(spec.y).forEach((t) => {
      const y = sy(t.v);
      svg.appendChild(el('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: ink(0.055), 'stroke-width': 1 }));
      svg.appendChild(el('text', { x: x0 - 7, y: y + 3, 'text-anchor': 'end', ...tickFont }, t.label));
    });
    svg.appendChild(el('line', { x1: x0, x2: x1, y1: y1, y2: y1, stroke: ink(0.22), 'stroke-width': 1 }));
    svg.appendChild(el('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: ink(0.22), 'stroke-width': 1 }));
    svg.appendChild(el('text', { x: 20, y: (y0 + y1) / 2, 'text-anchor': 'middle', ...tickFont, fill: ink(0.86), 'letter-spacing': '0.1em', transform: `rotate(-90 20 ${(y0 + y1) / 2})` }, spec.y.label));
    svg.appendChild(el('text', { x: (x0 + x1) / 2, y: HH - 6, 'text-anchor': 'middle', ...tickFont, fill: ink(0.86), 'letter-spacing': '0.1em' }, spec.x.label));
    const splitCat = (c) => {
      if (!wrap) return [c];
      const sp = c.indexOf(' ');
      if (sp > 0) return [c.slice(0, sp), c.slice(sp + 1)];
      const pl = c.lastIndexOf('+');
      if (pl > 0) return [c.slice(0, pl), c.slice(pl)];
      return [c];
    };
    spec.cats.forEach((c, i) => {
      const cx = x0 + step * (i + 0.5);
      svg.appendChild(el('line', { x1: cx, x2: cx, y1: y0, y2: y1, stroke: ink(0.03), 'stroke-width': 1 }));
      splitCat(c).forEach((ln, li) => {
        svg.appendChild(el('text', { x: cx, y: y1 + 13 + li * 9, 'text-anchor': 'middle', ...tickFont }, ln));
      });
    });
    spec.series.forEach((s2, si) => {
      const off = spec.series.length > 1 ? (si === 0 ? -step * 0.13 : step * 0.13) : 0;
      s2.vals.forEach((arr, i) => {
        const cx = x0 + step * (i + 0.5) + off;
        const sorted = arr.slice().sort((a, b) => a - b);
        const mid = sorted[Math.floor(sorted.length / 2)];
        svg.appendChild(el('line', { x1: cx - step * 0.16, x2: cx + step * 0.16, y1: sy(mid), y2: sy(mid), stroke: s2.primary ? 'rgba(178,206,242,0.55)' : ink(0.22), 'stroke-width': 1 }));
        arr.forEach((v) => svg.appendChild(el('circle', s2.primary ? { cx, cy: sy(v), r: 2.1, fill: 'rgba(178,206,242,0.9)' } : { cx, cy: sy(v), r: 2.2, fill: 'none', stroke: ink(0.42), 'stroke-width': 1 })));
      });
    });
    fig.appendChild(svg);
    const cap = document.createElement('figcaption');
    cap.textContent = spec.caption;
    const sub = document.createElement('span');
    sub.textContent = spec.sub;
    cap.appendChild(sub);
    fig.appendChild(cap);
  }


  

  function plotMesh(fig, spec) {
    const rows = spec.grid.split('\n');
    const nx = rows[0].length, ny = rows.length;
    const IDX = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
    const zmin = spec.z[0], zmax = spec.z[1], step = 0.5;
    const Z = (i, j) => {
      const ch = rows[j][i];
      if (ch === ' ') return null;
      return zmin + IDX.indexOf(ch) / 63 * (zmax - zmin);
    };
    const cv = document.createElement('canvas');
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', spec.aria);
    fig.appendChild(cv);
    const cap = document.createElement('figcaption');
    cap.textContent = spec.caption;
    const sub = document.createElement('span');
    sub.textContent = spec.sub;
    cap.appendChild(sub);
    fig.appendChild(cap);

    const th = 0.62, phi = 0.86;
    const cth = Math.cos(th), sth = Math.sin(th), sph = Math.sin(phi), cph = Math.cos(phi);
    const cxw = 17.5, cyw = 25, czw = 14;
    const raw = (x, y, z) => {
      const dx = x - cxw, dy = y - cyw, dz = z - czw;
      return [dx * cth - dy * sth, (dx * sth + dy * cth) * sph - dz * cph, dx * sth + dy * cth];
    };

    function draw() {
      const w = cv.clientWidth || 340;
      const h = Math.round(w > 640 ? Math.min(w * 0.62, 470) : w * 0.92);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.style.height = h + 'px';
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const padL = 12, padR = 12, padT = 12, padB = 24;
      g.fillStyle = 'rgba(6,8,13,0.72)';
      g.fillRect(padL - 6, padT - 6, w - padL - padR + 12, h - padT - padB + 12);

      let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
      [[0, 0], [35, 0], [0, 50], [35, 50]].forEach((c) => [0, zmax].forEach((z) => {
        const p = raw(c[0], c[1], z);
        mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]);
        mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]);
      }));
      const availW = w - padL - padR, availH = h - padT - padB;
      const s = Math.min(availW / (mxx - mnx), availH / (mxy - mny));
      const ox = padL + (availW - (mxx - mnx) * s) / 2 - mnx * s;
      const oy = padT + (availH - (mxy - mny) * s) / 2 - mny * s;
      const P = (x, y, z) => { const p = raw(x, y, z); return [p[0] * s + ox, p[1] * s + oy, p[2]]; };

      const foot = [P(0, 0, 0), P(35, 0, 0), P(35, 50, 0), P(0, 50, 0)];
      g.beginPath();
      g.moveTo(foot[0][0], foot[0][1]);
      for (let k = 1; k < 4; k++) g.lineTo(foot[k][0], foot[k][1]);
      g.closePath();
      g.strokeStyle = 'rgba(233,236,242,0.10)';
      g.lineWidth = 0.7;
      g.stroke();

      const quads = [];
      for (let j = 0; j + 2 < ny; j += 2) {
        for (let i = 0; i + 2 < nx; i += 2) {
          const zs = [Z(i, j), Z(i + 2, j), Z(i + 2, j + 2), Z(i, j + 2)];
          if (zs.some((v) => v == null)) continue;
          quads.push({ i, j, zs, zc: (zs[0] + zs[1] + zs[2] + zs[3]) / 4 });
        }
      }
      quads.sort((a, b) => raw(a.i * step, a.j * step, a.zc)[2] - raw(b.i * step, b.j * step, b.zc)[2]);
      const mix = (a) => 'rgb(' + Math.round(8 + 225 * a) + ',' + Math.round(10 + 226 * a) + ',' + Math.round(16 + 226 * a) + ')';
      const L = [-0.38, -0.52, 0.76], Ln = Math.hypot(L[0], L[1], L[2]);
      const lx = L[0] / Ln, ly = L[1] / Ln, lz = L[2] / Ln;
      /* Tone is an interpretation, height is the data. The normals that decide a face's tone
         come from a 5 x 5 mean of the height field so the mass reads as one object; the geometry
         drawn is the untouched stepped column mesh, no smoothing and no interpolated heights.
         Do not "simplify" this back to per-quad normals: a column mesh has a step at almost every
         cell boundary, so per-quad normals turn the surface into vertical hatching and the form
         stops reading. */
      const Hs = new Float64Array(nx * ny);
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          let sum = 0, cnt = 0;
          for (let dj = -2; dj <= 2; dj++) {
            for (let di = -2; di <= 2; di++) {
              const v = (i + di >= 0 && i + di < nx && j + dj >= 0 && j + dj < ny) ? Z(i + di, j + dj) : null;
              if (v != null) { sum += v; cnt++; }
            }
          }
          Hs[j * nx + i] = cnt ? sum / cnt : zmin;
        }
      }
      const H = (i, j) => Hs[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
      quads.forEach((q) => {
        const t = (q.zc - zmin) / (zmax - zmin);
        const gx = (H(q.i + 2, q.j + 1) - H(q.i - 2, q.j + 1)) / (4 * step);
        const gy = (H(q.i + 1, q.j + 2) - H(q.i + 1, q.j - 2)) / (4 * step);
        const nn = Math.hypot(gx, gy, 1);
        const lam = Math.max(0, (-gx * lx - gy * ly + lz) / nn);
        const pts = [
          P(q.i * step, q.j * step, q.zs[0]),
          P((q.i + 2) * step, q.j * step, q.zs[1]),
          P((q.i + 2) * step, (q.j + 2) * step, q.zs[2]),
          P(q.i * step, (q.j + 2) * step, q.zs[3])
        ];
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < 4; k++) g.lineTo(pts[k][0], pts[k][1]);
        g.closePath();
        g.fillStyle = mix(Math.min(0.72, 0.09 + 0.58 * lam + 0.10 * t));
        g.fill();
        g.strokeStyle = 'rgba(233,236,242,0.05)';
        g.lineWidth = 0.5;
        g.stroke();
      });

      g.font = '8px "GT America", system-ui, sans-serif';
      g.fillStyle = 'rgba(233,236,242,0.5)';
      const xr = P(35, 0, zmin), yr = P(0, 50, zmin);
      g.textAlign = 'left';
      g.fillText('35 m', Math.min(xr[0] + 4, w - padR - 22), xr[1] + 3);
      g.textAlign = 'right';
      g.fillText('50 m', Math.max(yr[0] - 4, padL + 4), yr[1] + 3);

      const pk = P(34.5, 27.0, zmax);
      g.beginPath();
      g.arc(pk[0], pk[1], 1.6, 0, Math.PI * 2);
      g.fillStyle = 'rgba(178,206,242,0.9)';
      g.fill();
      g.strokeStyle = 'rgba(178,206,242,0.35)';
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(pk[0] + 3, pk[1] - 2);
      g.lineTo(Math.min(pk[0] + 26, w - padR - 30), pk[1] - 12);
      g.stroke();
      g.textAlign = 'left';
      g.fillStyle = 'rgba(233,236,242,0.55)';
      g.fillText('36.8 m', Math.min(pk[0] + 29, w - padR - 29), pk[1] - 14);
    }

    draw();
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 120); });
  }

  function plot(fig, spec) {
    if (spec.type === 'dots') return plotDots(fig, spec);
    if (spec.type === 'mesh') return plotMesh(fig, spec);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': spec.aria });
    const x0 = L, x1 = W - R, y0 = T, y1 = H - B;
    const sx = scale(spec.x, x0, x1, false), sy = scale(spec.y, y0, y1, true);
    svg.appendChild(el('rect', { x: x0 - 10, y: y0 - 8, width: (x1 - x0) + 18, height: (y1 - y0) + 16, fill: 'rgba(6,8,13,0.72)', stroke: ink(0.07), 'stroke-width': 1 }));
    const tickFont = { 'font-size': 9, fill: ink(0.80), 'font-family': '"GT America", system-ui, sans-serif', 'font-weight': 500, 'letter-spacing': '0.04em' };

    ticks(spec.y).forEach((t) => {
      const y = sy(t.v);
      svg.appendChild(el('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: ink(0.055), 'stroke-width': 1 }));
      svg.appendChild(el('text', { x: x0 - 7, y: y + 3, 'text-anchor': 'end', ...tickFont }, t.label));
    });
    ticks(spec.x).forEach((t) => {
      const x = sx(t.v);
      svg.appendChild(el('line', { x1: x, x2: x, y1: y0, y2: y1, stroke: ink(0.035), 'stroke-width': 1 }));
      svg.appendChild(el('line', { x1: x, x2: x, y1: y1, y2: y1 + 4, stroke: ink(0.22), 'stroke-width': 1 }));
      svg.appendChild(el('text', { x, y: y1 + 13, 'text-anchor': 'middle', ...tickFont }, t.label));
    });
    svg.appendChild(el('line', { x1: x0, x2: x1, y1: y1, y2: y1, stroke: ink(0.22), 'stroke-width': 1 }));
    svg.appendChild(el('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: ink(0.22), 'stroke-width': 1 }));
    svg.appendChild(el('text', { x: (x0 + x1) / 2, y: H - 6, 'text-anchor': 'middle', ...tickFont, fill: ink(0.86), 'letter-spacing': '0.1em' }, spec.x.label));
    const yt = el('text', { x: 20, y: (y0 + y1) / 2, 'text-anchor': 'middle', ...tickFont, fill: ink(0.86), 'letter-spacing': '0.1em', transform: `rotate(-90 20 ${(y0 + y1) / 2})` }, spec.y.label);
    svg.appendChild(yt);

    spec.series.forEach((s) => {
      const pts = s.pts.map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' ');
      svg.appendChild(el('polyline', { points: pts, fill: 'none', stroke: s.primary ? 'rgba(178,206,242,0.88)' : ink(s.alpha || 0.42), 'stroke-width': s.primary ? 1.5 : 1.2, 'stroke-linejoin': 'round', 'stroke-dasharray': s.primary ? 'none' : '3 3' }));
      if (s.primary) {
        s.pts.forEach(([a, b]) => svg.appendChild(el('circle', { cx: sx(a), cy: sy(b), r: 2.1, fill: 'rgba(178,206,242,0.9)' })));
      }
      const last = s.pts[s.pts.length - 1];
      if (s.name) svg.appendChild(el('text', { x: sx(last[0]) + 6, y: sy(last[1]) + 3, 'text-anchor': 'start', ...tickFont, fill: ink(s.primary ? 0.90 : 0.74) }, s.name));
    });

    (spec.marks || []).forEach((m) => {
      svg.appendChild(el('text', { x: sx(m.x) + 6, y: sy(m.y) - 7, 'text-anchor': 'start', ...tickFont, fill: ink(0.86) }, m.label));
    });

    fig.appendChild(svg);
    const cap = document.createElement('figcaption');
    cap.textContent = spec.caption;
    const sub = document.createElement('span');
    sub.textContent = spec.sub;
    cap.appendChild(sub);
    fig.appendChild(cap);
  }

  const specs = {
    ablation: {
      type: 'dots',
      aria: 'Near-surface p90 error by pose source, four seeds each, showing that fusing visual odometry raises the error',
      x: { label: 'pose source' },
      y: { min: 0.2, max: 60, log: true, label: 'near-surface p90 error (m)' },
      cats: ['truth', '+GNSS', '+VO', 'IMU'],
      series: [
        { name: 'edge', primary: true, vals: [[0.41, 0.41, 0.41, 0.41], [5.9, 7.37, 5.62, 8.24], [11.1, 13.08, 12.22, 11.61], [29.32, 28.39, 43.19, 11.88]] },
        { name: 'flat', vals: [[0.30, 0.29, 0.29, 0.30], [3.04, 2.88, 2.87, 3.91], [8.75, 14.28, 9.59, 8.69], [20.43, 16.9, 35.49, 2.45]] }
      ],
      caption: 'Pose source · four seeds each',
      sub: 'Filled: edge cells. Hollow: flat ground. Pose error 0.0, 1.2 to 1.3, 14.0 to 15.0 m. IMU alone does not finish the mission: capped at 1200 ticks against 636.'
    },
    refine: {
      type: 'dots',
      aria: 'Wall-face p90 error for six reconstruction variants, at true poses and at IMU plus GNSS poses, three seeds each',
      x: { label: 'reconstruction variant' },
      y: { min: 0.25, max: 20, log: true, label: 'wall-face p90 error (m)' },
      cats: ['single', '2 nadir', 'pooled', 'median', '+rigid', 'rigid+med'],
      series: [
        { name: 'truth', primary: true, vals: [[2.74, 3.91, 3.01], [0.32, 0.31, 0.33], [0.39, 0.40, 0.40], [0.43, 0.45, 0.49], [0.75, 0.84, 0.88], [0.62, 0.83, 0.71]] },
        { name: 'IMU+GNSS', vals: [[9.39, 14.46, 10.36], [3.83, 8.80, 2.81], [5.61, 7.41, 5.37], [6.47, 12.03, 5.98], [6.28, 7.32, 6.05], [10.83, 12.55, 8.34]] }
      ],
      caption: 'Multi-pass fusion · wall faces, three seeds',
      sub: 'Filled: true poses. Hollow: IMU and GNSS poses at 1.2 to 1.3 m. Edge cells are the near-vertical surfaces the oblique passes exist for.'
    },
    mesh: {
      type: 'mesh',
      aria: 'Reconstructed surface from the five survey passes, drawn as a shaded column mesh over a 35 by 50 metre site',
      grid: MESH,
      z: [0.19, 36.84],
      caption: 'Reconstructed surface · 42,068 faces',
      sub: 'Column mesh from the five passes, shown as reconstructed. Vertical faces exist only where the oblique passes saw the wall. The surface runs to 36.8 m at the domain edge, x 34.25 to 35.00 and y about 26.5, and falls away inward.'
    },
    wire: {
      aria: 'Relative MVM error from wire IR drop against device on-resistance, for copper at 300 K, 77 K and 4 K and for an assumed on-chip thin film',
      x: { min: 10, max: 1e5, log: true, label: 'device on-resistance (ohm)' },
      y: { min: 4e-7, max: 1.15, log: true, label: 'relative MVM error' },
      series: [
        { name: 'thin film', alpha: 0.30, pts: [[10, 0.995], [100, 0.945], [1e3, 0.574], [1e4, 0.108], [1e5, 0.0118]] },
        { name: 'Cu 300 K', primary: true, pts: [[10, 0.390], [100, 0.0568], [1e3, 5.95e-3], [1e4, 5.98e-4], [1e5, 5.98e-5]] },
        { name: 'Cu 77 K', alpha: 0.46, pts: [[10, 0.106], [100, 0.0116], [1e3, 1.17e-3], [1e4, 1.17e-4], [1e5, 1.17e-5]] },
        { name: 'Cu 4 K', alpha: 0.34, pts: [[10, 5.80e-3], [100, 5.83e-4], [1e3, 5.83e-5], [1e4, 5.83e-6], [1e5, 5.83e-7]] }
      ],
      caption: 'IR drop · 128 × 128 array',
      sub: 'Exact nodal solve, rows driven at one end, columns to a virtual ground. Copper from Matthiessen’s rule with an assumed RRR.'
    },
    jj: {
      aria: 'Relative MVM error against output pulses per line for the pulse-count readout, one point per loop added to the weight',
      x: { min: 100, max: 3e5, log: true, label: 'output pulses per line' },
      y: { min: 5.1e-3, max: 1.0, log: true, label: 'relative MVM error' },
      series: [
        { name: '', primary: true, pts: [[147, 0.8820], [1222, 0.3407], [2972, 0.1471], [6437, 0.0686], [13316, 0.0341], [27096, 0.0167], [54636, 0.0090], [109697, 0.0057]] }
      ],
      marks: [{ x: 147, y: 0.8820, label: 'K=1' }, { x: 109697, y: 0.0057, label: 'K=8' }],
      caption: 'Pulse-count readout · cost of precision',
      sub: 'Each loop halves the quantisation error and doubles the pulses to count. Pulse rate not modelled.'
    },
    cryo: {
      aria: 'Error after a single digital gain fix against mean activation energy, for ten and thirty percent device-to-device spread',
      x: { min: 2, max: 30, log: false, ticks: [2, 5, 10, 30], label: 'mean activation energy (meV)' },
      y: { min: 0.0215, max: 0.86, log: true, label: 'error after gain fix' },
      series: [
        { name: '10% spread', primary: true, pts: [[2, 0.023], [5, 0.057], [10, 0.11], [30, 0.33]] },
        { name: '30% spread', alpha: 0.46, pts: [[2, 0.067], [5, 0.17], [10, 0.34], [30, 0.80]] }
      ],
      caption: 'Cold read · what a gain fix cannot remove',
      sub: 'Weights programmed at 300 K, read at 77 K, conduction G(T) assumed thermally activated.'
    }
  };

  figs.forEach((fig) => {
    const spec = specs[fig.dataset.plot];
    if (!spec) return;
    try { plot(fig, spec); } catch (e) {
      console.error('[plot] ' + fig.dataset.plot + ' failed', e);
      fig.textContent = '';
      const mark = document.createElement('span');
      mark.className = 'plot-error';
      mark.textContent = 'plot ' + fig.dataset.plot + ' failed: ' + (e && e.message ? e.message : e);
      fig.appendChild(mark);
    }
  });
})();

/* ------------------------------------------------------- 600V pack figures
   Three mock-ups for the pack section. None of them is a logged run: the
   mission curve is shaped from the physics of a multirotor that transitions
   to wing-borne flight, the cycle is a commanded script, and the casing is a
   layout drawing. The plate bars say so. */
(function hvFigures() {
  const mono = (px, wt) => `${wt || 500} ${px}px "GT America", system-ui, sans-serif`;
  const lab = (ctx, txt, x, y, a, align, px) => {
    ctx.font = mono(px || 9);
    ctx.fillStyle = hair(a == null ? 0.5 : a);
    ctx.textAlign = align || 'left';
    ctx.fillText(txt, x, y);
    ctx.textAlign = 'left';
  };
  const hatch = (ctx, x, y, w, h, gap, a) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = hair(a); ctx.lineWidth = 0.7; ctx.beginPath();
    for (let i = -h; i < w; i += gap) { ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h, y); }
    ctx.stroke();
    ctx.restore();
  };
  const field = (ctx, b, rows) => {
    ctx.fillStyle = hair(0.022); ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = hair(0.055); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 1; i < rows; i++) {
      const y = b.y + (b.h * i) / rows;
      ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y);
    }
    ctx.stroke();
    ctx.strokeStyle = hair(0.18); ctx.lineWidth = 1;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
  };
  const smooth = (v) => v * v * (3 - 2 * v);
  const trace = (ctx, b, pts, pick, a) => {
    ctx.strokeStyle = hair(a); ctx.lineWidth = 1.4; ctx.beginPath();
    const n = 420;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = b.x + u * b.w;
      const y = b.y + b.h - pick(u) * b.h;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  /* ---------------------------------------------------- 1 · mission power */
  const MISSION = [
    ['TAKEOFF HOVER', 0.00, 0.11],
    ['TRANSITION', 0.11, 0.24],
    ['CRUISE', 0.24, 0.63],
    ['TRANSITION', 0.63, 0.75],
    ['LANDING HOVER', 0.75, 1.00],
  ];
  // relative power, shape only: induced power in hover, drag in cruise
  const MK = [[0, 0.03], [0.012, 0.88], [0.05, 0.93], [0.10, 0.96], [0.15, 0.70],
    [0.21, 0.39], [0.26, 0.31], [0.34, 0.27], [0.48, 0.265], [0.60, 0.285],
    [0.68, 0.56], [0.75, 0.88], [0.84, 0.86], [0.93, 0.83], [0.975, 0.34], [1, 0.0]];
  const missionPower = (u) => {
    for (let i = 1; i < MK.length; i++) {
      if (u <= MK[i][0]) {
        const [u0, p0] = MK[i - 1], [u1, p1] = MK[i];
        return p0 + (p1 - p0) * smooth((u - u0) / (u1 - u0));
      }
    }
    return 0;
  };

  function drawMission(ctx, W, H, mob) {
    const b = mob ? { x: 40, y: 96, w: W - 76, h: 176 } : { x: 110, y: 150, w: W - 230, h: 330 };
    field(ctx, b, 4);
    // phase rules and names
    MISSION.forEach(([name, u0, u1], i) => {
      const x = b.x + u0 * b.w;
      if (i > 0) {
        ctx.strokeStyle = hair(0.13); ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke();
      }
      const cx = b.x + ((u0 + u1) / 2) * b.w;
      const mid = (u0 + u1) / 2;
      const py = b.y + b.h - missionPower(mid) * b.h;
      ctx.strokeStyle = hair(mob ? 0.16 : 0.2); ctx.beginPath();
      ctx.moveTo(cx, b.y + b.h + (mob ? 4 : 6)); ctx.lineTo(cx, b.y + b.h + (mob ? 11 : 12)); ctx.stroke();
      /* five phase names in 324 units leave the first pair touching on a phone,
         so on a phone they take alternate rows under their own tick */
      const row = mob ? (i % 2) * 11 : 0;
      lab(ctx, mob ? name.split(' ')[0] : name, cx, b.y + b.h + (mob ? 22 : 26) + row, 0.34, 'center', mob ? 7 : 9);
      void py;
    });
    trace(ctx, b, null, missionPower, 0.82);
    // fill under the curve, faint
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.h);
    for (let i = 0; i <= 240; i++) {
      const u = i / 240;
      ctx.lineTo(b.x + u * b.w, b.y + b.h - missionPower(u) * b.h);
    }
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.closePath();
    ctx.fillStyle = hair(0.05); ctx.fill();
    lab(ctx, 'POWER · relative', b.x, b.y - 16, 0.34, 'left', mob ? 7 : 9);
    const note = (u, txt, dy) => {
      const x = b.x + u * b.w, y = b.y + b.h - missionPower(u) * b.h;
      lab(ctx, txt, x, y + dy, 0.44, 'center', mob ? 7 : 9);
    };
    /* on a phone the phase row under the axis already names all five phases, so
       the interior notes only repeated it, and the first one sat in the gap
       between the axis label and the frame where it read as part of the label */
    if (!mob) {
      note(0.05, 'hover · induced power over the disc', -18);
      note(0.42, 'cruise · lift off the wing', -16);
      note(0.83, 'landing hover · lighter pack, lower peak', 22);
    }
  }

  /* ------------------------------------------------------ 2 · CDC script */
  const CDC = [
    ['CC CHARGE', 0.00, 0.30],
    ['CV CHARGE', 0.30, 0.52],
    ['REST', 0.52, 0.64],
    ['DISCHARGE', 0.64, 0.88],
    ['REST', 0.88, 1.00],
  ];
  const cdcI = (u) => (u < 0.30 ? 0.74
    : u < 0.52 ? 0.74 * Math.exp(-(u - 0.30) * 26)
      : u < 0.64 ? 0
        : u < 0.88 ? -0.84 : 0);
  const cdcV = (u) => (u < 0.30 ? 0.26 + (u / 0.30) * 0.66
    : u < 0.52 ? 0.92
      : u < 0.64 ? 0.92 - ((u - 0.52) / 0.12) * 0.09
        : u < 0.88 ? 0.83 - ((u - 0.64) / 0.24) * 0.53
          : 0.30 + ((u - 0.88) / 0.12) * 0.07);

  function drawCdc(ctx, W, H, mob) {
    const bx = mob ? 44 : 130, bw = mob ? W - 96 : W - 270;
    const cur = { x: bx, y: mob ? 126 : 150, w: bw, h: mob ? 132 : 176 };
    const vol = { x: bx, y: mob ? 348 : 396, w: bw, h: mob ? 132 : 176 };
    [cur, vol].forEach((b) => field(ctx, b, 4));
    const zeroY = cur.y + cur.h * 0.56;

    CDC.forEach(([name, u0, u1], i) => {
      const x = cur.x + u0 * cur.w;
      if (i > 0) {
        ctx.strokeStyle = hair(0.1); ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(x, cur.y); ctx.lineTo(x, vol.y + vol.h); ctx.stroke();
      }
      const cx = cur.x + ((u0 + u1) / 2) * cur.w;
      lab(ctx, name, cx, cur.y - 14, 0.36, 'center', mob ? 7 : 9);
    });

    // zero current axis, clearly a datum rather than a held level
    ctx.strokeStyle = hair(0.22); ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.moveTo(cur.x, zeroY); ctx.lineTo(cur.x + cur.w, zeroY); ctx.stroke();
    ctx.setLineDash([]);
    lab(ctx, '0', cur.x - 8, zeroY + 3, 0.3, 'right', mob ? 7 : 8);

    // commanded current: zero in both rests
    ctx.strokeStyle = hair(0.85); ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 480; i++) {
      const u = i / 480;
      const x = cur.x + u * cur.w;
      const y = zeroY - cdcI(u) * cur.h * 0.44;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // voltage
    ctx.strokeStyle = hair(0.85); ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 480; i++) {
      const u = i / 480;
      const x = vol.x + u * vol.w;
      const y = vol.y + vol.h - ((cdcV(u) - 0.18) / 0.82) * vol.h * 0.82 - vol.h * 0.09;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    lab(ctx, 'CURRENT · relative', cur.x, cur.y - (mob ? 28 : 32), 0.34, 'left', mob ? 7 : 9);
    lab(ctx, 'VOLTAGE · relative', vol.x, vol.y - 16, 0.34, 'left', mob ? 7 : 9);
    lab(ctx, 'charge +', cur.x + cur.w + 8, zeroY - cur.h * 0.34, 0.3, 'left', mob ? 7 : 8);
    lab(ctx, 'discharge −', cur.x + cur.w + 8, zeroY + cur.h * 0.36, 0.3, 'left', mob ? 7 : 8);

    if (!mob) {
      lab(ctx, 'constant current into the voltage limit', cur.x + 0.15 * cur.w, zeroY - cur.h * 0.40, 0.42, 'center', 9);
      lab(ctx, 'taper at constant voltage', cur.x + 0.44 * cur.w, zeroY - cur.h * 0.20, 0.42, 'center', 9);
      lab(ctx, 'rest · open circuit, no current', cur.x + 0.585 * cur.w, zeroY - cur.h * 0.20, 0.42, 'center', 9);
      lab(ctx, 'constant-current discharge', cur.x + 0.76 * cur.w, zeroY - cur.h * 0.44, 0.42, 'center', 9);
      lab(ctx, 'relaxes down, no current', vol.x + 0.58 * vol.w, vol.y + vol.h * 0.62, 0.42, 'center', 9);
    } else {
      lab(ctx, 'rest', cur.x + 0.58 * cur.w, zeroY + cur.h * 0.14, 0.42, 'center', 7);
    }
  }

  /* --------------------------------------------------- 3 · pack enclosure */
  function drawCasing(ctx, W, H, mob) {
    const plan = mob ? { x: 26, y: 74, w: W - 52, h: 208 } : { x: 110, y: 150, w: 520, h: 270 };
    const sect = mob ? { x: 26, y: 348, w: W - 52, h: 168 } : { x: 700, y: 200, w: 400, h: 190 };
    const px = (v) => (mob ? 7 : 9);

    /* plan, lid off */
    ctx.strokeStyle = hair(0.28); ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(plan.x - 9, plan.y - 9, plan.w + 18, plan.h + 18);
    ctx.setLineDash([]);
    lab(ctx, 'lid outline', plan.x - 9, plan.y - 15, 0.28, 'left', px());
    ctx.strokeRect(plan.x, plan.y, plan.w, plan.h);
    ctx.strokeStyle = hair(0.14);
    ctx.strokeRect(plan.x + 5, plan.y + 5, plan.w - 10, plan.h - 10);

    // busbar channel along the top
    const ch = { x: plan.x + 14, y: plan.y + 12, w: plan.w - 28, h: mob ? 12 : 16 };
    ctx.strokeStyle = hair(0.22); ctx.strokeRect(ch.x, ch.y, ch.w, ch.h);
    ctx.strokeStyle = hair(0.1);
    for (let i = 1; i < 8; i++) {
      const x = ch.x + (ch.w * i) / 8;
      ctx.beginPath(); ctx.moveTo(x, ch.y); ctx.lineTo(x, ch.y + ch.h); ctx.stroke();
    }
    lab(ctx, 'busbar channel', ch.x + ch.w - 2, ch.y - 5, 0.3, 'right', px());

    // four module bays
    const baysTop = ch.y + ch.h + (mob ? 12 : 20);
    const baysH = plan.h - (baysTop - plan.y) - (mob ? 44 : 62);
    const bw = (plan.w - 28 - 3 * (mob ? 6 : 10)) / 4;
    for (let i = 0; i < 4; i++) {
      const x = plan.x + 14 + i * (bw + (mob ? 6 : 10));
      ctx.strokeStyle = hair(0.24); ctx.strokeRect(x, baysTop, bw, baysH);
      hatch(ctx, x + 1, baysTop + 1, bw - 2, baysH - 2, 7, 0.07);
      lab(ctx, 'M' + (i + 1), x + 4, baysTop + 12, 0.34, 'left', px());
    }
    lab(ctx, 'module bays', plan.x + 14, baysTop - 6, 0.3, 'left', px());

    // BMS board bottom-left, coolant manifold right edge
    const bms = { x: plan.x + 14, y: baysTop + baysH + (mob ? 22 : 26), w: plan.w * 0.34, h: mob ? 16 : 22 };
    ctx.strokeStyle = hair(0.22); ctx.strokeRect(bms.x, bms.y, bms.w, bms.h);
    ctx.strokeStyle = hair(0.12);
    for (let i = 0; i < 5; i++) {
      const x = bms.x + 6 + i * (bms.w - 12) / 5;
      ctx.strokeRect(x, bms.y + 4, (bms.w - 12) / 5 - 4, bms.h - 8);
    }
    lab(ctx, 'BMS', bms.x + bms.w + 8, bms.y + bms.h / 2 + 3, 0.3, 'left', px());
    const man = { x: plan.x + plan.w - 14 - (mob ? 10 : 14), y: baysTop, w: mob ? 10 : 14, h: baysH };
    ctx.strokeStyle = hair(0.22); ctx.strokeRect(man.x, man.y, man.w, man.h);
    ctx.strokeStyle = hair(0.1);
    for (let i = 1; i < 6; i++) {
      const y = man.y + (man.h * i) / 6;
      ctx.beginPath(); ctx.moveTo(man.x, y); ctx.lineTo(man.x + man.w, y); ctx.stroke();
    }
    lab(ctx, 'coolant manifold', plan.x + plan.w - 14 - (mob ? 10 : 14) - 2, baysTop - 6, 0.3, 'right', px());
    lab(ctx, 'PLAN · lid off', plan.x, plan.y - (mob ? 26 : 32), 0.44, 'left', px());

    /* section through the wall */
    const wall = mob ? 7 : 9;
    const sx = sect.x, sy = sect.y + (mob ? 26 : 30), sw = sect.w, sh = sect.h - (mob ? 60 : 74);
    ctx.strokeStyle = hair(0.24); ctx.lineWidth = 1;
    ctx.strokeRect(sx, sy, sw, sh);
    hatch(ctx, sx, sy, sw, wall, 6, 0.1);
    hatch(ctx, sx, sy + sh - wall, sw, wall, 6, 0.1);
    hatch(ctx, sx, sy, wall, sh, 6, 0.1);
    hatch(ctx, sx + sw - wall, sy, wall, sh, 6, 0.1);
    // contents: busbar under the lid, four module bays below it
    const ix = sx + wall + 5, iw = sw - 2 * wall - 10;
    const iy = sy + wall + 5, ih = sh - 2 * wall - 10;
    const busH = Math.max(6, ih * 0.16);
    ctx.strokeStyle = hair(0.26); ctx.strokeRect(ix, iy, iw, busH);
    hatch(ctx, ix + 1, iy + 1, iw - 2, busH - 2, 5, 0.09);
    lab(ctx, 'busbar', ix + iw - 3, iy + busH - 3, 0.34, 'right', px());
    const modTop = iy + busH + (mob ? 5 : 8);
    const modH = Math.max(14, iy + ih - modTop);
    const gap = mob ? 4 : 8, mw = (iw - gap * 3) / 4;
    for (let i = 0; i < 4; i++) {
      const mx = ix + i * (mw + gap);
      ctx.strokeStyle = hair(0.24); ctx.strokeRect(mx, modTop, mw, modH);
      hatch(ctx, mx + 1, modTop + 1, mw - 2, modH - 2, 6, 0.08);
      ctx.strokeStyle = hair(0.1);
      for (let k = 1; k < 3; k++) {
        const yy = modTop + (modH * k) / 3;
        ctx.beginPath(); ctx.moveTo(mx, yy); ctx.lineTo(mx + mw, yy); ctx.stroke();
      }
    }
    lab(ctx, 'module bays', sx + sw - 4, sy + sh + (mob ? 26 : 32), 0.3, 'right', px());

    // lid with gasket land
    ctx.strokeStyle = hair(0.3);
    ctx.strokeRect(sx - 10, sy - (mob ? 12 : 16), sw + 20, mob ? 12 : 16);
    ctx.strokeStyle = hair(0.14);
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy - 3); ctx.lineTo(sx + sw + 6, sy - 3);
    ctx.stroke();
    if (mob) lab(ctx, 'lid · gasket land', sx + sw - 2, sy - 18, 0.32, 'right', px());
    else lab(ctx, 'lid · gasket land', sx + sw + 16, sy - 20, 0.32, 'left', px());
    // feet
    ctx.strokeStyle = hair(0.2);
    [0.16, 0.72].forEach((f) => {
      const fx = sx + f * sw, fw = mob ? 34 : 54;
      ctx.beginPath();
      ctx.moveTo(fx, sy + sh);
      ctx.lineTo(fx - 4, sy + sh + (mob ? 12 : 16));
      ctx.lineTo(fx + fw, sy + sh + (mob ? 12 : 16));
      ctx.lineTo(fx + fw + 4, sy + sh);
      ctx.stroke();
    });
    lab(ctx, 'mounting feet', sx + 0.16 * sw, sy + sh + (mob ? 26 : 32), 0.3, 'left', px());
    // bulkhead connector on the left face, vent on the right
    const con = { x: sx, y: sy + sh * 0.34, w: wall + 8, h: mob ? 16 : 20 };
    ctx.strokeStyle = hair(0.34); ctx.strokeRect(con.x - 8, con.y, con.w, con.h);
    ctx.strokeStyle = hair(0.16);
    for (let i = 0; i < 3; i++) {
      const y = con.y + 4 + i * (con.h - 8) / 3;
      ctx.beginPath(); ctx.moveTo(con.x - 8, y); ctx.lineTo(con.x - 2, y); ctx.stroke();
    }
    lab(ctx, 'HV connector', con.x - 4, con.y - 8, 0.32, 'left', px());
    ctx.strokeStyle = hair(0.28);
    ctx.beginPath();
    ctx.arc(sx + sw, sy + sh * 0.3, mob ? 5 : 6, 0, Math.PI * 2);
    ctx.stroke();
    lab(ctx, 'vent', sx + sw + (mob ? 10 : 14), sy + sh * 0.3 + 3, 0.32, 'left', px());
    lab(ctx, 'wall · CFRP laminate', sx + sw / 2, sy + sh + (mob ? 44 : 52), 0.3, 'center', px());
    lab(ctx, 'SECTION', sx, sect.y + (mob ? 4 : 6), 0.44, 'left', px());
  }

  const wrap = (draw) => (ctx, W, H) => {
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, W, H);
    draw(ctx, W, H, W < 640);
  };

  const none = () => [];
  const mission = document.getElementById('hv-mission-canvas');
  const cdc = document.getElementById('hv-cdc-canvas');
  const casing = document.getElementById('hv-casing-canvas');
  if (mission) plate(mission, {
    desk: { W: 1200, H: 560, draw: wrap(drawMission), regions: none },
    mob: { W: 400, H: 380, draw: wrap(drawMission), regions: none },
  }, () => {});
  if (cdc) plate(cdc, {
    desk: { W: 1200, H: 620, draw: wrap(drawCdc), regions: none },
    mob: { W: 400, H: 520, draw: wrap(drawCdc), regions: none },
  }, () => {});
  if (casing) plate(casing, {
    desk: { W: 1200, H: 560, draw: wrap(drawCasing), regions: none },
    mob: { W: 400, H: 600, draw: wrap(drawCasing), regions: none },
  }, () => {});
})();

/* --------------------------------------------------- shared-inductor balancer
   Representative architecture: the standard shared-inductor topology, not a
   copy of their board. Left, the structure over four cells. Right, one
   transfer at larger scale, in two steps. */
(function balancerPlate() {
  const cv = document.getElementById('hv-bal-canvas');
  if (!cv) return;
  const mono = (px, wt) => `${wt || 500} ${px}px "GT America", system-ui, sans-serif`;
  const lab = (ctx, txt, x, y, a, align, px) => {
    ctx.font = mono(px || 9);
    ctx.fillStyle = hair(a == null ? 0.5 : a);
    ctx.textAlign = align || 'left';
    ctx.fillText(txt, x, y);
    ctx.textAlign = 'left';
  };
  const line = (ctx, x0, y0, x1, y1, a, w) => {
    ctx.strokeStyle = hair(a == null ? 0.45 : a); ctx.lineWidth = w || 1;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  const dot = (ctx, x, y, a) => {
    ctx.fillStyle = hair(a == null ? 0.65 : a);
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  };
  const hop = (ctx, x0, x1, y, at, a) => {
    ctx.strokeStyle = hair(a == null ? 0.45 : a); ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y); ctx.lineTo(at - 5, y);
    ctx.arc(at, y, 5, Math.PI, 0, false);
    ctx.lineTo(x1, y);
    ctx.stroke();
  };
  const arrow = (ctx, x, y, dir, a) => {          // small current arrow, dir 1 right / -1 left
    ctx.fillStyle = hair(a == null ? 0.6 : a);
    ctx.beginPath();
    ctx.moveTo(x + dir * 6, y);
    ctx.lineTo(x - dir * 4, y - 4);
    ctx.lineTo(x - dir * 4, y + 4);
    ctx.closePath(); ctx.fill();
  };

  /* N-channel MOSFET, horizontal: source left, drain right, gate bar above,
     body diode on a parallel branch below. Big enough to read the parts. */
  function mosfet(ctx, cx, y, s, a, on) {
    const L = 22 * s, g = 12 * s;
    ctx.strokeStyle = hair(a); ctx.lineWidth = 1.6;
    // channel: three dashes
    [[-L, -L * 0.42], [-L * 0.26, L * 0.26], [L * 0.42, L]].forEach(([a0, a1]) => {
      ctx.beginPath(); ctx.moveTo(cx + a0, y); ctx.lineTo(cx + a1, y); ctx.stroke();
    });
    // gate bar and gate lead
    ctx.beginPath();
    ctx.moveTo(cx - L * 0.86, y - g); ctx.lineTo(cx + L * 0.3, y - g);
    ctx.stroke();
    line(ctx, cx - L * 0.6, y - g, cx - L * 0.6, y - g - 26 * s, a * 0.9);
    // source and drain leads
    line(ctx, cx - L, y, cx - L - 18 * s, y, a);
    line(ctx, cx + L, y, cx + L + 18 * s, y, a);
    // source arrow, pointing into the channel
    ctx.fillStyle = hair(a);
    ctx.beginPath();
    ctx.moveTo(cx - L + 2 * s, y);
    ctx.lineTo(cx - L - 9 * s, y - 5 * s);
    ctx.lineTo(cx - L - 9 * s, y + 5 * s);
    ctx.closePath(); ctx.fill();
    // body diode below, drawn as a diode
    const dy = y + 19 * s, sx = cx - L - 10 * s, dx = cx + L + 10 * s;
    line(ctx, sx, y, sx, dy, a * 0.75);
    line(ctx, dx, y, dx, dy, a * 0.75);
    line(ctx, sx, dy, cx - 6 * s, dy, a * 0.75);
    line(ctx, cx + 6 * s, dy, dx, dy, a * 0.75);
    ctx.strokeStyle = hair(a * 0.85); ctx.lineWidth = 1.2;
    ctx.beginPath();                                    // anode triangle, cathode bar
    ctx.moveTo(cx - 6 * s, dy - 6 * s);
    ctx.lineTo(cx - 6 * s, dy + 6 * s);
    ctx.lineTo(cx + 5 * s, dy);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 5 * s, dy - 6 * s); ctx.lineTo(cx + 5 * s, dy + 6 * s);
    ctx.stroke();
    if (on) dot(ctx, cx - L * 0.6, y - g - 26 * s, 0.85);
    return { src: [cx - L - 18 * s, y], drn: [cx + L + 18 * s, y], gate: [cx - L * 0.6, y - g - 26 * s] };
  }

  function cellSym(ctx, x, y, w, h, a) {
    ctx.strokeStyle = hair(a); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - 5); ctx.lineTo(x + w / 2, y - 5); ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(x - w / 3, y + 5); ctx.lineTo(x + w / 3, y + 5); ctx.stroke();
    line(ctx, x, y - 5, x, y - h / 2, a * 0.9);
    line(ctx, x, y + 5, x, y + h / 2, a * 0.9);
  }

  /* ------------------------------------------- left: the structure */
  function drawSchematic(ctx, W, H, mob) {
    const s = mob ? 0.62 : 1;
    const L = mob
      ? { mon: { x: 8, y: 128, w: 62, h: 210 }, cellX: 112, plate: 28, top: 112, cellH: 70,
          tap: 140, sw: 190, bus: 226, railA: 268, railB: 318, indY: 74, capY: 402,
          drv: { x: 96, y: 424, w: 250, h: 46 } }
      : { mon: { x: 40, y: 200, w: 104, h: 330 }, cellX: 200, plate: 50, top: 150, cellH: 112,
          tap: 252, sw: 330, bus: 396, railA: 470, railB: 556, indY: 112, capY: 590,
          drv: { x: 260, y: 626, w: 310, h: 52 } };
    const px = mob ? 7 : 9;
    const N = 4;

    for (let k = 0; k < N; k++) {
      const yc = L.top + k * L.cellH + L.cellH / 2;
      cellSym(ctx, L.cellX, yc, L.plate, L.cellH, 0.62);
      lab(ctx, 'k' + (k + 1), L.cellX - L.plate / 2 - 8, yc + 3, 0.28, 'right', px);
    }
    line(ctx, L.cellX, L.top - L.cellH * 0.5, L.cellX, L.top + N * L.cellH - L.cellH * 0.5, 0.45);
    for (let k = 0; k <= N; k++) {
      const y = L.top + k * L.cellH;
      dot(ctx, L.cellX, y, 0.6);
      line(ctx, L.cellX, y, L.tap, y, 0.45);
      if (k > 0 && k < N) {                       // sense line into the monitor
        line(ctx, L.cellX - 14, y, L.mon.x + L.mon.w, y, 0.22);
        dot(ctx, L.mon.x + L.mon.w, y, 0.45);
      }
    }
    lab(ctx, mob ? 'stack' : 'stack · n cells in series', L.cellX - 40, L.top - L.cellH * 0.5 - 12, 0.34, 'left', px);

    const off = 26 * s, jog = L.tap + 8;
    for (let k = 0; k < N; k++) {
      const tapTop = L.top + k * L.cellH, tapBot = tapTop + L.cellH;
      const yTop = tapTop + off, yBot = tapBot - off;
      // top switch of the pair: cell + to rail A, jogged in from the tap
      const t = mosfet(ctx, L.sw, yTop, s, 0.6, false);
      line(ctx, L.tap, tapTop, jog, tapTop, 0.45);
      line(ctx, jog, tapTop, jog, yTop, 0.45);
      line(ctx, jog, yTop, t.src[0], yTop, 0.45);
      line(ctx, t.drn[0], yTop, L.railA, yTop, 0.45);
      dot(ctx, L.railA, yTop, 0.55);
      line(ctx, t.gate[0], t.gate[1], t.gate[0], yTop - 40 * s, 0.35);
      line(ctx, t.gate[0], yTop - 40 * s, L.bus, yTop - 40 * s, 0.35);
      // bottom switch: cell − to rail B
      const b = mosfet(ctx, L.sw, yBot, s, 0.6, false);
      line(ctx, L.tap, tapBot, jog, tapBot, 0.45);
      line(ctx, jog, tapBot, jog, yBot, 0.45);
      line(ctx, jog, yBot, b.src[0], yBot, 0.45);
      hop(ctx, b.drn[0], L.railB, yBot, L.railA, 0.45);
      dot(ctx, L.railB, yBot, 0.55);
      line(ctx, b.gate[0], b.gate[1], b.gate[0], yBot - 40 * s, 0.35);
      line(ctx, b.gate[0], yBot - 40 * s, L.bus, yBot - 40 * s, 0.35);
    }
    /* the gate bus drops into the top edge of the drive box: it used to run on
       through the box and out of its left side, which put a wire across both
       labels inside it */
    line(ctx, L.bus, L.top - 24 * s, L.bus, L.drv.y, 0.35);

    line(ctx, L.railA, L.indY, L.railA, L.capY + 14, 0.65);
    line(ctx, L.railB, L.indY, L.railB, L.capY + 14, 0.65);
    const len = L.railB - L.railA, r = len / 8;
    ctx.strokeStyle = hair(0.9); ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) ctx.arc(L.railA + r + i * 2 * r, L.indY, r, Math.PI, 0, false);
    ctx.stroke();
    lab(ctx, mob ? 'L' : 'L · one inductor, shared', L.railA - 12, L.indY - 22, 0.55, 'right', px);
    lab(ctx, 'A', L.railA - 6, L.indY + 26, 0.3, 'right', px);
    lab(ctx, 'B', L.railB + 6, L.indY + 26, 0.3, 'left', px);

    const cxm = (L.railA + L.railB) / 2;
    line(ctx, L.railA, L.capY, cxm - 5 * s, L.capY, 0.45);
    line(ctx, cxm + 5 * s, L.capY, L.railB, L.capY, 0.45);
    ctx.strokeStyle = hair(0.55); ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cxm - 5 * s, L.capY - 11 * s); ctx.lineTo(cxm - 5 * s, L.capY + 11 * s);
    ctx.moveTo(cxm + 5 * s, L.capY - 11 * s); ctx.lineTo(cxm + 5 * s, L.capY + 11 * s);
    ctx.stroke();
    lab(ctx, 'C', L.railB + 12, L.capY + 4, 0.34, 'left', px);

    ctx.strokeStyle = hair(0.32); ctx.lineWidth = 1;
    ctx.strokeRect(L.mon.x, L.mon.y, L.mon.w, L.mon.h);
    lab(ctx, 'cell monitor', L.mon.x + 8, L.mon.y + 18, 0.55, 'left', px);
    lab(ctx, 'sense lines', L.mon.x + 8, L.mon.y + 32, 0.28, 'left', px);
    lab(ctx, 'from every tap', L.mon.x + 8, L.mon.y + 46, 0.22, 'left', px);

    ctx.strokeRect(L.drv.x, L.drv.y, L.drv.w, L.drv.h);
    lab(ctx, 'gate drive', L.drv.x + 10, L.drv.y + 20, 0.55, 'left', px);
    lab(ctx, 'one pair enabled at a time', L.drv.x + 10, L.drv.y + 34, 0.28, 'left', px);
  }

  /* --------------------------------- right: one transfer, two steps */
  function drawDetail(ctx, W, H, mob, box) {
    const s = mob ? 0.78 : 1.15;
    const px = mob ? 7 : 9;
    const x = box.x, y = box.y, w = box.w, h = box.h;
    ctx.strokeStyle = hair(0.16); ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    lab(ctx, 'ONE TRANSFER · TWO STEPS', x + 14, y + 20, 0.5, 'left', px);

    const cellX = x + (mob ? 62 : 96);
    const topA = y + (mob ? 58 : 92);
    const cellH = mob ? 84 : 124;
    const swX = cellX + (mob ? 74 : 118);
    const railA = x + w * (mob ? 0.6 : 0.62);
    const railB = x + w * (mob ? 0.78 : 0.78);
    const indY = y + (mob ? 34 : 46);

    // cells
    cellSym(ctx, cellX, topA + cellH / 2, mob ? 34 : 52, cellH, 0.65);
    cellSym(ctx, cellX, topA + cellH * 1.5, mob ? 34 : 52, cellH, 0.65);
    line(ctx, cellX, topA - cellH * 0.31, cellX, topA + cellH * 2 - cellH * 0.31, 0.45);
    lab(ctx, 'A · higher', cellX - (mob ? 30 : 44), topA + cellH / 2 - 6, 0.5, 'right', px);
    lab(ctx, 'B · lower', cellX - (mob ? 30 : 44), topA + cellH * 1.5 - 6, 0.5, 'right', px);

    // rails + inductor
    line(ctx, railA, indY, railA, y + h - (mob ? 56 : 86), 0.6);
    line(ctx, railB, indY, railB, y + h - (mob ? 56 : 86), 0.6);
    const len = railB - railA, r = len / 8;
    ctx.strokeStyle = hair(0.9); ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) ctx.arc(railA + r + i * 2 * r, indY, r, Math.PI, 0, false);
    ctx.stroke();
    lab(ctx, 'L', railA - 8, indY - 10, 0.6, 'right', px);

    // snubber across the rails at the foot of the detail
    const capY = y + h - (mob ? 66 : 96), cmx = (railA + railB) / 2;
    line(ctx, railA, capY, cmx - 5 * s, capY, 0.45);
    line(ctx, cmx + 5 * s, capY, railB, capY, 0.45);
    ctx.strokeStyle = hair(0.5); ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cmx - 5 * s, capY - 10 * s); ctx.lineTo(cmx - 5 * s, capY + 10 * s);
    ctx.moveTo(cmx + 5 * s, capY - 10 * s); ctx.lineTo(cmx + 5 * s, capY + 10 * s);
    ctx.stroke();
    lab(ctx, 'C', railB + 10, capY + 4, 0.34, 'left', px);

    // step 1: A's pair closed, current builds in L
    const aTap = topA, aBot = topA + cellH, off = 30 * s, jog = cellX + 34;
    const aTop = aTap + off, aBotR = aBot - off;
    const sa1 = mosfet(ctx, swX, aTop, s, 0.9, true);
    line(ctx, cellX, aTap, jog, aTap, 0.7);
    line(ctx, jog, aTap, jog, aTop, 0.7);
    line(ctx, jog, aTop, sa1.src[0], aTop, 0.7);
    line(ctx, sa1.drn[0], aTop, railA, aTop, 0.7);
    arrow(ctx, (sa1.drn[0] + railA) / 2, aTop, 1, 0.85);
    const sa2 = mosfet(ctx, swX, aBotR, s, 0.9, true);
    line(ctx, cellX, aBot, jog, aBot, 0.7);
    line(ctx, jog, aBot, jog, aBotR, 0.7);
    line(ctx, jog, aBotR, sa2.src[0], aBotR, 0.7);
    hop(ctx, sa2.drn[0], railB, aBotR, railA, 0.7);
    arrow(ctx, (sa2.drn[0] + railA) / 2, aBotR, 1, 0.85);
    lab(ctx, mob ? 'A pair closed' : "A's pair · closed", swX, aTop - 46 * s, 0.62, 'center', px);

    // step 2: B's pair, drawn light and open
    const bTap = topA + cellH, bBot = topA + cellH * 2;
    const bTop = bTap + off, bBotR = bBot - off;
    const sb1 = mosfet(ctx, swX, bTop, s, 0.3, false);
    line(ctx, cellX, bTap, jog, bTap, 0.32);
    line(ctx, jog, bTap, jog, bTop, 0.32);
    line(ctx, jog, bTop, sb1.src[0], bTop, 0.32);
    line(ctx, sb1.drn[0], bTop, railA, bTop, 0.32);
    const sb2 = mosfet(ctx, swX, bBotR, s, 0.3, false);
    line(ctx, cellX, bBot, jog, bBot, 0.32);
    line(ctx, jog, bBot, jog, bBotR, 0.32);
    line(ctx, jog, bBotR, sb2.src[0], bBotR, 0.32);
    hop(ctx, sb2.drn[0], railB, bBotR, railA, 0.32);
    lab(ctx, mob ? 'B pair open' : "B's pair · open, then closed", swX, bBot + 26 * s, 0.42, 'center', px);

    // the two steps, written under the drawing
    const ty = y + h - (mob ? 30 : 40);
    lab(ctx, mob ? '1 · A pair closed: current builds in L.'
      : "1 · A's pair closed: current builds in L from A, and L stores it.", x + 14, ty, 0.5, 'left', px);
    lab(ctx, mob ? '2 · then B pair closes: L delivers into B.'
      : "2 · A's pair opens, B's pair closes: L delivers that charge into B.", x + 14, ty + (mob ? 14 : 18), 0.5, 'left', px);
  }

  const wrap = (mob) => (ctx, W, H) => {
    ctx.fillStyle = '#05070c'; ctx.fillRect(0, 0, W, H);
    if (mob) {
      drawSchematic(ctx, W, H, true);
      drawDetail(ctx, W, H, true, { x: 8, y: 470, w: W - 16, h: 290 });
    } else {
      drawSchematic(ctx, W, H, false);
      drawDetail(ctx, W, H, false, { x: 650, y: 104, w: 510, h: 552 });
    }
  };
  plate(cv, {
    desk: { W: 1200, H: 700, draw: wrap(false), regions: () => [] },
    mob: { W: 400, H: 800, draw: wrap(true), regions: () => [] },
  }, () => {});
})();
