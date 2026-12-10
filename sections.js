/* Sections drawn at the level the system was engineered.
   SLAM swarm: a spinnable voxel map with the lidar fan, the controller and the mesh. */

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
  let yaw = -0.62, pitch = 0.95, spinY = 0, spinP = 0, drag = null, moved = 0, quiet = 99;
  let t = 0, anchors = [], running = false;

  const R = mulberry(20260419);
  const ground = (x, y) => {
    let h = 1.15 * Math.sin(x * 0.17) + 0.85 * Math.cos(y * 0.23) + 0.6 * Math.sin((x + y) * 0.11);
    h += 2.6 * Math.exp(-Math.pow((x + 7) / 7.5, 2)) + 1.9 * Math.exp(-Math.pow((y - 5) / 6.5, 2));
    h += 4.4 * Math.exp(-Math.pow(x / 3.1, 2)) * (1 - 0.62 * Math.exp(-Math.pow(y / 4.5, 2)));
    return Math.max(0.1, h);
  };
  // [x0, x1, y0, y1, height] — heights above the local ground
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

  /* scanned ground: cubes sitting on the terrain, in patches, as a scan returns them */
  const scan = [];
  for (let i = 0; i < 260; i++) {
    const cx = -25 + R() * 50, cy = -17.5 + R() * 35;
    if (SOLID.some(([x0, x1, y0, y1]) => cx > x0 - 1 && cx < x1 + 1 && cy > y0 - 1 && cy < y1 + 1)) continue;
    scan.push([Math.round(cx / 0.5) * 0.5, Math.round(cy / 0.5) * 0.5, ground(cx, cy) - 0.5, 0.16 + R() * 0.16]);
  }

  /* terrain contours, precomputed */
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

  /* drone paths */
  const PATHS = [
    { cx: -3, cy: -1, rx: 14, ry: 10, z: 12.5, ph: 0, sp: 0.0042, tag: 'A' },
    { cx: 2, cy: 2, rx: 9, ry: 7, z: 15.0, ph: 2.1, sp: 0.0051, tag: 'B' },
    { cx: -8, cy: 5, rx: 17, ry: 8, z: 10.5, ph: 4.0, sp: 0.0036, tag: 'C' },
  ];
  const droneAt = (p, ph) => {
    const a = p.ph + ph;
    const x = p.cx + Math.cos(a) * p.rx, y = p.cy + Math.sin(a) * p.ry;
    return [x, y, Math.max(p.z, ground(x, y) + 6)];
  };

  let cam = { f: 600, cx: 0, cy: 0, dist: 46, cp: 1, sp: 1, cyaw: 1, syaw: 0 };
  const proj = (x, y, z) => {
    const xr = x * cam.cyaw - y * cam.syaw;
    const yr = x * cam.syaw + y * cam.cyaw;
    const yc = yr * cam.cp - z * cam.sp;
    const zc = yr * cam.sp + z * cam.cp;
    const d = cam.dist + yc;
    if (d < 4) return null;
    return [cam.cx + cam.f * xr / d, cam.cy - cam.f * zc / d, d];
  };

  function draw() {
    cam.cyaw = Math.cos(yaw); cam.syaw = Math.sin(yaw);
    cam.cp = Math.cos(pitch); cam.sp = Math.sin(pitch);
    cam.dist = compact ? 84 : 78;
    // frame the ground footprint, whatever the orbit and aspect ratio; the tall
    // structures stand inside it, so the fit is padded upward rather than around them
    let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
    for (const [x, y] of [[-25, -17.5], [25, -17.5], [25, 17.5], [-25, 17.5]]) {
      const xr = x * cam.cyaw - y * cam.syaw, yr = x * cam.syaw + y * cam.cyaw;
      const yc = yr * cam.cp, zc = yr * cam.sp;
      const d = cam.dist + yc;
      umin = Math.min(umin, xr / d); umax = Math.max(umax, xr / d);
      vmin = Math.min(vmin, zc / d); vmax = Math.max(vmax, zc / d);
    }
    vmax += 0.20 * (vmax - vmin);
    cam.f = Math.min(W * (compact ? 0.92 : 0.90) / (umax - umin), H * (compact ? 0.78 : 0.86) / (vmax - vmin));
    cam.cx = W / 2 - cam.f * (umax + umin) / 2;
    cam.cy = H / 2 + cam.f * (vmax + vmin) / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, W, H);

    const items = [];
    const P = (p) => proj(p[0], p[1], p[2]);
    const poly = (pts, fill, stroke, width) => {
      if (pts.some((p) => !p)) return;
      const d = pts.reduce((s, p) => s + p[2], 0) / pts.length;
      items.push({ d, f: () => {
        ctx.beginPath();
        pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || 0.7; ctx.stroke(); }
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

    /* terrain: quilt + contour lines */
    const nx = compact ? 9 : 14, ny = compact ? 7 : 10;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x0 = -25 + i * 50 / nx, x1 = -25 + (i + 1) * 50 / nx;
      const y0 = -17.5 + j * 35 / ny, y1 = -17.5 + (j + 1) * 35 / ny;
      const q = [P([x0, y0, ground(x0, y0)]), P([x1, y0, ground(x1, y0)]), P([x1, y1, ground(x1, y1)]), P([x0, y1, ground(x0, y1)])];
      if (q.some((p) => !p)) continue;
      const shade = 0.018 + 0.020 * (1 - Math.min(1, (q[0][2] + q[2][2]) / 2 / 100));
      poly(q, `rgba(140,168,205,${shade})`, hair(0.04), 0.5);
    }
    contours.forEach((segs, li) => {
      const al = 0.05 + li * 0.012;
      for (let k = 0; k + 1 < segs.length; k += 2) {
        seg(P([segs[k][0], segs[k][1], LEVELS[li]]), P([segs[k + 1][0], segs[k + 1][1], LEVELS[li]]), hair(al), 0.6);
      }
    });

    /* the flight ceiling */
    (() => {
      const z = 16;
      const c = [[-25, -17.5], [25, -17.5], [25, 17.5], [-25, 17.5]].map(([x, y]) => P([x, y, z]));
      if (c.some((p) => !p)) return;
      items.push({ d: 1e6, f: () => {
        ctx.save(); ctx.setLineDash([3, 6]);
        ctx.strokeStyle = hair(0.10); ctx.lineWidth = 0.7;
        ctx.beginPath();
        c.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.stroke(); ctx.restore();
      } });
    })();

    /* solids as stepped voxel faces: fill, then the 0.5 m lattice */
    for (const [x0, x1, y0, y1, h] of SOLID) {
      const gTop = ground((x0 + x1) / 2, (y0 + y1) / 2);
      const top = gTop + h;
      poly([P([x0, y0, top]), P([x1, y0, top]), P([x1, y1, top]), P([x0, y1, top])], 'rgba(11,15,22,0.94)', hair(0.34), 0.8);
      // side faces
      for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x0, y0, x0, y1]]) {
        poly([P([ax, ay, ground(ax, ay)]), P([bx, by, ground(bx, by)]), P([bx, by, top]), P([ax, ay, top])], 'rgba(9,13,19,0.94)', hair(0.30), 0.8);
        // lattice: verticals and horizontals at 0.5 m
        const len = Math.hypot(bx - ax, by - ay);
        for (let s = 0; s <= len; s += 0.5) {
          const fx = ax + (bx - ax) * s / len, fy = ay + (by - ay) * s / len;
          seg(P([fx, fy, ground(fx, fy)]), P([fx, fy, top]), hair(0.10), 0.5);
        }
        for (let z = ground(ax, ay); z <= top; z += 0.5) {
          seg(P([ax, ay, z]), P([bx, by, z]), hair(0.10), 0.5);
        }
      }
      for (let s = 0; s <= x1 - x0; s += 0.5) seg(P([x0 + s, y0, top]), P([x0 + s, y1, top]), hair(0.085), 0.5);
      for (let s = 0; s <= y1 - y0; s += 0.5) seg(P([x0, y0 + s, top]), P([x1, y0 + s, top]), hair(0.085), 0.5);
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
        for (const [a1, b1, c1, d1, m] of [[4, 5, 6, 7, 1], [1, 2, 6, 5, 0.6], [2, 3, 7, 6, 0.45]]) {
          ctx.beginPath();
          ctx.moveTo(c[a1][0], c[a1][1]);
          ctx.lineTo(c[b1][0], c[b1][1]);
          ctx.lineTo(c[c1][0], c[c1][1]);
          ctx.lineTo(c[d1][0], c[d1][1]);
          ctx.closePath();
          ctx.fillStyle = `rgba(196,216,244,${a * m})`;
          ctx.fill();
        }
      } });
    }

    /* flight paths */
    for (const p of PATHS) {
      for (let k = 0; k < 64; k++) {
        const a0 = k / 64 * Math.PI * 2, a1 = (k + 1) / 64 * Math.PI * 2;
        const p0 = droneAt(p, a0), p1 = droneAt(p, a1);
        seg(P(p0), P(p1), 'rgba(150,190,240,0.10)', 0.7);
      }
    }

    /* drones */
    const drones = PATHS.map((p) => droneAt(p, t * p.sp * 60));
    drones.forEach((D, i) => {
      const [x, y, z] = D;
      // shadow on the ground: reads the altitude
      const gz = ground(x, y);
      seg(P([x, y, gz]), P([x, y, z]), 'rgba(150,180,220,0.16)', 0.7, [2, 3]);
      const sp = P([x, y, gz]);
      if (sp) items.push({ d: sp[2] - 0.01, f: () => {
        ctx.strokeStyle = 'rgba(150,180,220,0.22)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 5, 2.4, 0, 0, 7); ctx.stroke();
      } });
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const rx = x + sx * 1.2, ry = y + sy * 1.2;
        seg(P([x, y, z + 0.06]), P([rx, ry, z + 0.06]), hair(0.5), 1.4);
        const rim = [];
        for (let k = 0; k < 14; k++) {
          const an = k / 14 * Math.PI * 2;
          const p = P([rx + Math.cos(an) * 0.64, ry + Math.sin(an) * 0.64, z + 0.12]);
          if (!p) { rim.length = 0; break; }
          rim.push(p);
        }
        if (rim.length) {
          const d = rim[0][2] - 0.5;
          items.push({ d, f: () => {
            ctx.beginPath();
            rim.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
            ctx.closePath();
            ctx.fillStyle = 'rgba(200,222,250,0.09)'; ctx.fill();
            ctx.strokeStyle = hair(0.5); ctx.lineWidth = 0.9; ctx.stroke();
          } });
        }
      }
      const bp = [[x - 0.55, y - 0.55], [x + 0.55, y - 0.55], [x + 0.55, y + 0.55], [x - 0.55, y + 0.55]].map(([px, py]) => P([px, py, z + 0.14]));
      if (bp.every(Boolean)) {
        const d = (bp[0][2] + bp[2][2]) / 2 - 0.4;
        items.push({ d, f: () => {
          ctx.beginPath();
          bp.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.closePath();
          ctx.fillStyle = 'rgba(232,240,252,0.94)'; ctx.fill();
        } });
      }
      // lidar: six azimuths by four elevations
      const r = mulberry(700 + i);
      for (let a = 0; a < 4; a++) for (let e = 0; e < 3; e++) {
        const az = (a / 4) * Math.PI * 2 + i * 0.7, el = (-70 + e * 44) * Math.PI / 180;
        let hit = null;
        for (let s = 0.8; s <= 14; s += 0.6) {
          const px = x + Math.cos(az) * Math.cos(el) * s, py = y + Math.sin(az) * Math.cos(el) * s, pz = z + Math.sin(el) * s;
          if (pz <= ground(px, py) || inSolid(px, py, pz)) { hit = [px, py, pz]; break; }
        }
        if (!hit) hit = [x + Math.cos(az) * Math.cos(el) * 14, y + Math.sin(az) * Math.cos(el) * 14, z + Math.sin(el) * 14];
        seg(P([x, y, z - 0.1]), P(hit), `rgba(110,200,255,${0.06 + 0.16 * r()})`, 0.7);
      }
      const gs = [21, 14, 2.2];
      seg(P([x, y, z]), P(gs), 'rgba(255,190,110,0.30)', 0.9, [2, 4]);
    });

    /* ground station */
    (() => {
      const a = P([21, 14, 0]), b = P([21, 14, 2.2]);
      if (a && b) items.push({ d: a[2] - 1, f: () => {
        ctx.strokeStyle = hair(0.45); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.fillStyle = 'rgba(255,196,120,0.95)';
        ctx.beginPath(); ctx.arc(b[0], b[1], 2.4, 0, 7); ctx.fill();
      } });
    })();

    canvas.__dbg = { f: Math.round(cam.f), W, H, dpr, compact };
    items.sort((p, q) => q.d - p.d);
    for (const it of items) it.f();

    /* overlay */
    anchors = [];
    const placed = [];
    const mark = (id, p3, dx, dy, text) => {
      const p = P(p3);
      if (!p) return;
      ctx.font = MONO(9.5);
      const w = ctx.measureText(text).width;
      const left = dx < 0;
      let x = p[0] + dx, y = p[1] + dy, box = null;
      for (const tryDy of [0, 15, -15, 30, -30]) {
        const yy = p[1] + dy + tryDy;
        const b = { x: left ? x - w - 6 : x + 6, y: yy - 11, w: w + 8, h: 15 };
        if (!placed.some((q) => b.x < q.x + q.w && b.x + b.w > q.x && b.y < q.y + q.h && b.y + b.h > q.y)) { box = b; y = yy; break; }
      }
      if (!box) return;
      placed.push(box);
      ctx.strokeStyle = hair(0.32); ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(left ? x - 2 : x + 2, y - 4); ctx.stroke();
      ctx.fillStyle = hair(0.8);
      ctx.beginPath(); ctx.arc(p[0], p[1], 1.7, 0, 7); ctx.fill();
      ctx.font = MONO(9.5);
      ctx.textAlign = left ? 'right' : 'left';
      ctx.fillStyle = hair(0.55);
      ctx.fillText(text, left ? x - 4 : x + 4, y + 3);
      anchors.push({ id, x: p[0], y: p[1] });
    };
    const d0 = drones[0], d1 = drones[1];
    mark('lidar', [d0[0], d0[1], d0[2] + 1.2], 30, -30, '72 × 12 LIDAR · 14 m');
    mark('voxels', [SOLID[0][0], -11, ground(SOLID[0][0], -11) + 13], -34, -20, '0.5 m VOXEL · 2 HITS');
    mark('controller', [d1[0], d1[1], d1[2] - 2.4], 40, 34, 'CASCADE · 2.5 m CLEARANCE');
    mark('mesh', [21, 14, 2.6], 10, -18, 'MESH · 19 % LOSS');
    mark('export', [SOLID[2][0], SOLID[2][3], ground(6, -14) + 20.5], 22, -12, 'OBJ / PLY');
    if (!compact) mark('accuracy', [-19, 13, ground(-19, 13) + 1.2], -14, 22, 'POSE σ 0.56–1.52 m');

    const cl = P([-25, 17.5, 16]);
    if (cl) {
      ctx.font = MONO(9); ctx.textAlign = 'left'; ctx.fillStyle = hair(0.3);
      ctx.fillText('16 m CEILING', cl[0] + 4, cl[1] - 5);
    }
    // scale bar
    const y = H - 18;
    ctx.strokeStyle = hair(0.34); ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W - 100, y); ctx.lineTo(W - 24, y);
    ctx.moveTo(W - 100, y - 3); ctx.lineTo(W - 100, y + 3);
    ctx.moveTo(W - 24, y - 3); ctx.lineTo(W - 24, y + 3);
    ctx.stroke();
    ctx.font = MONO(9); ctx.fillStyle = hair(0.34); ctx.textAlign = 'center';
    ctx.fillText('10 m', W - 62, y - 7);
    // axis triad
    const o = [compact ? W - 40 : W - 48, compact ? 46 : 40];
    for (const [b, nm] of [[[4, 0, 0], 'X'], [[0, 4, 0], 'Y'], [[0, 0, 4], 'Z']]) {
      const p0 = proj(0, 0, 0), p1 = proj(b[0], b[1], b[2]);
      if (!p0 || !p1) continue;
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
      const len = Math.hypot(dx, dy) || 1;
      ctx.strokeStyle = hair(0.34); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(o[0] + dx / len * 14, o[1] + dy / len * 14); ctx.stroke();
      ctx.font = MONO(8.5); ctx.fillStyle = hair(0.42); ctx.textAlign = 'center';
      ctx.fillText(nm, o[0] + dx / len * 22, o[1] + dy / len * 22 + 3);
    }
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

  function loop() {
    if (!running) return;
    t += 0.016;
    if (!drag) {
      quiet += 0.016;
      yaw += spinY; pitch = Math.min(1.24, Math.max(0.16, pitch + spinP));
      spinY *= 0.94; spinP *= 0.9;
      if (quiet > 3) yaw += 0.0012;
    }
    draw();
    requestAnimationFrame(loop);
  }

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    moved = 0; quiet = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.0075;
    pitch = Math.min(1.24, Math.max(0.16, pitch + dy * 0.005));
    spinY = dx * 0.0011; spinP = dy * 0.0008;
  });
  const end = (e) => {
    if (!drag) return;
    drag = null; quiet = 0;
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
    tmr = setTimeout(() => { if (fit()) draw(); }, 120);
  });

  const io = new IntersectionObserver((es) => {
    const vis = es.some((e) => e.isIntersecting);
    if (vis && !running) { running = true; requestAnimationFrame(loop); }
    if (!vis) running = false;
  }, { rootMargin: '200px' });
  io.observe(canvas);

  if (fit()) draw();
  document.fonts?.ready.then(() => { if (fit()) draw(); });
  let tries = 0;
  (function retry() {
    if (canvas.getBoundingClientRect().width || tries++ > 40) return;
    requestAnimationFrame(() => { if (fit()) draw(); retry(); });
  })();
}

const slamOut = readout(document.getElementById('slam-read'));
if (slamOut) {
  spinSlam(document.getElementById('slam-canvas'), slamOut);
  slamOut.idle();
}
