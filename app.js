/* A scrollable technical document, drawn rather than laid out.
   Space and industrial: real nebula colour in the sky, ink on black below it. */

const INK = '#e9ecf2';
const hair = (a) => `rgba(233,236,242,${a})`;
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ sky */
(function sky() {
  const c = document.getElementById('sky');
  if (!c) return;
  const ctx = c.getContext('2d');
  let w = 0, h = 0, dpr = 1, stars = [];

  // James Webb palettes: the Pillars of Creation mapping (teal sulphur, gold
  // hydrogen, rust dust), Carina's blue-white core, and the Crab's amber.
  const CLOUDS = [
    { x: 0.18, y: 0.30, r: 0.62, c: [28, 96, 92], a: 0.30 },
    { x: 0.34, y: 0.42, r: 0.44, c: [186, 128, 52], a: 0.22 },
    { x: 0.10, y: 0.62, r: 0.40, c: [124, 52, 40], a: 0.18 },
    { x: 0.78, y: 0.22, r: 0.52, c: [92, 122, 186], a: 0.20 },
    { x: 0.66, y: 0.74, r: 0.46, c: [150, 84, 58], a: 0.14 },
    { x: 0.92, y: 0.58, r: 0.34, c: [58, 96, 132], a: 0.16 },
  ];

  function seed() {
    stars = [];
    const n = Math.round((w * h) / 5200);
    for (let i = 0; i < n; i++) {
      const big = Math.random() < 0.035;
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: big ? 1.5 + Math.random() * 1.1 : 0.4 + Math.random() * 0.7,
        a: big ? 0.75 : 0.18 + Math.random() * 0.5,
        tint: Math.random() < 0.2 ? [255, 226, 196] : Math.random() < 0.4 ? [206, 222, 255] : [236, 240, 248],
        glint: Math.random() < 0.06,
      });
    }
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04050a';
    ctx.fillRect(0, 0, w, h);

    const par = Math.min(1, window.scrollY / (h * 3));
    for (const cl of CLOUDS) {
      const cx = cl.x * w, cy = (cl.y - par * 0.05) * h, r = cl.r * Math.min(w, h) * 1.5;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${cl.c[0]},${cl.c[1]},${cl.c[2]},${cl.a})`);
      g.addColorStop(0.45, `rgba(${cl.c[0]},${cl.c[1]},${cl.c[2]},${cl.a * 0.34})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // dust lanes: a few dark bands so the colour has structure, not a wash
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 5; i++) {
      const y = h * (0.18 + i * 0.17) - par * h * 0.04 * (i + 1);
      const g = ctx.createLinearGradient(0, y - 60, 0, y + 60);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.30)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 60, w, 120);
    }
    ctx.globalCompositeOperation = 'source-over';

    for (const s of stars) {
      const y = s.y - par * 14;
      ctx.fillStyle = `rgba(${s.tint[0]},${s.tint[1]},${s.tint[2]},${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.glint) {
        ctx.strokeStyle = `rgba(${s.tint[0]},${s.tint[1]},${s.tint[2]},${s.a * 0.5})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(s.x - 6, y); ctx.lineTo(s.x + 6, y);
        ctx.moveTo(s.x, y - 6); ctx.lineTo(s.x, y + 6);
        ctx.stroke();
      }
    }
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    seed();
    draw();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
  resize();
})();

/* ------------------------------------------------------------------ plates */
function plate(canvas, variants, onPick) {
  const ctx = canvas.getContext('2d');
  let cur = null;

  function pick() {
    return (canvas.clientWidth && canvas.clientWidth < 640) ? variants.mob : variants.desk;
  }

  function paint() {
    const v = pick();
    cur = v;
    if (canvas.width !== v.W || canvas.height !== v.H) {
      canvas.width = v.W;
      canvas.height = v.H;
    }
    canvas.style.aspectRatio = v.W + ' / ' + v.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, v.W, v.H);
    try {
      v.draw(ctx, v.W, v.H);
    } catch (err) {
      ctx.fillStyle = '#ff6b6b';
      ctx.font = '13px monospace';
      ctx.fillText('draw error: ' + err.message, 16, 26);
    }
  }

  canvas.addEventListener('click', (e) => {
    const v = cur || pick();
    const r = canvas.getBoundingClientRect();
    const k = v.W / r.width;
    const x = (e.clientX - r.left) * k;
    const y = (e.clientY - r.top) * k;
    let best = null, bestD = Infinity;
    for (const g of v.regions(v.W, v.H)) {
      const inside = x >= g.x - 8 && x <= g.x + g.w + 8 && y >= g.y - 8 && y <= g.y + g.h + 8;
      const d = Math.hypot(x - (g.x + g.w / 2), y - (g.y + g.h / 2));
      if (inside && d < bestD) { best = g; bestD = d; }
    }
    if (best) onPick(best.id);
  });

  paint();
  document.fonts?.ready.then(paint);
  let lastMode = canvas.clientWidth < 640;
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const mode = canvas.clientWidth < 640;
      if (mode !== lastMode) { lastMode = mode; paint(); }
    }, 120);
  });
}

/* ------------------------------------------------------------------ AIMC */
const AIMC = {
  array: {
    t: 'The crossbar',
    b: 'A memristor sits at every crossing. An activation enters along a row as a voltage, each junction scales it by its own conductance, and the currents add down the column. The multiply-accumulate is a property of the wiring, not of a unit that executes it, so no operand ever leaves the array to be computed on.',
    arch: 'Constraint: accuracy is set by device conductance drift and wire resistance, not by arithmetic precision. Every downstream decision inherits that.',
  },
  drivers: {
    t: 'Row drivers',
    b: 'The row line is the input port of the whole block. The activation arrives as a voltage and is held there for the duration of the read, so the row driver sets both the input range and the noise floor that the column sum inherits. Its linearity bounds what the array can represent.',
    arch: 'Trade-off: a wider drive range buys dynamic range and costs power and linearity at the rails.',
  },
  columns: {
    t: 'Column currents',
    b: 'The output port. Each column returns a summed current, and that sum is the result. The interface is analog on both sides of the array, which is the reason the architecture is worth building at all: the data movement that dominates the energy budget of inference never happens.',
    arch: 'Constraint: the column line has capacitance and resistance of its own, so array size is bounded by how much of the sum survives the wire before it is read.',
  },
  cell: {
    t: 'One cell, in section',
    b: 'A metal-insulator-metal stack whose conductance is the stored weight. Programming moves oxygen vacancies through the oxide; reading is a small bias that leaves them where they are. Read and write are the same physical quantity at different amplitudes, which is why the two cannot be fully decoupled.',
    arch: 'Constraint: retention and endurance trade against the conductance range the array can use.',
  },
  model: {
    t: 'Modelled before fabrication',
    b: 'The array is simulated with AIHWKIT: a multiply-accumulate instruction set run over nn.Linear-style calculations, with accuracy modelled against SNR and component sensitivity. The model is the specification the GDS-II for the prototype is drawn from, so the architecture is fixed in simulation before any silicon exists.',
    arch: 'Trade-off: a model that ignores a device non-ideality produces a floorplan that cannot be fabricated to that accuracy.',
  },
};

function drawAimc(ctx, W, H) {
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, W, H);

  const left = W * 0.22, right = W * 0.76, top = H * 0.17, bot = H * 0.74;
  const cols = 32, rows = 16;
  const cw = (right - left) / cols, ch = (bot - top) / rows;

  // row lines, driven from the left
  for (let r = 0; r < rows; r++) {
    const y = top + r * ch + ch / 2;
    ctx.strokeStyle = hair(0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left - W * 0.115, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    // buffer: a driver triangle on the row
    const bx = left - W * 0.115;
    ctx.fillStyle = 'rgba(233,236,242,0.10)';
    ctx.strokeStyle = hair(0.34);
    ctx.beginPath();
    ctx.moveTo(bx, y - ch * 0.20);
    ctx.lineTo(bx, y + ch * 0.20);
    ctx.lineTo(bx + W * 0.022, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // column lines, sensed at the bottom
  for (let c = 0; c < cols; c++) {
    const x = left + c * cw + cw / 2;
    ctx.strokeStyle = hair(0.14);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bot + H * 0.055);
    ctx.stroke();
    // sense amplifier: a small triangle under each column
    const ty = bot + H * 0.055;
    ctx.fillStyle = 'rgba(233,236,242,0.08)';
    ctx.strokeStyle = hair(0.30);
    ctx.beginPath();
    ctx.moveTo(x - cw * 0.26, ty);
    ctx.lineTo(x + cw * 0.26, ty);
    ctx.lineTo(x, ty + H * 0.038);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // the sense bus the columns dump into
  ctx.strokeStyle = hair(0.30);
  ctx.beginPath();
  ctx.moveTo(left, bot + H * 0.105);
  ctx.lineTo(right, bot + H * 0.105);
  ctx.stroke();

  // the devices: one per crossing, conductance shown as fill, not as a glow
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = left + c * cw + cw / 2;
      const y = top + r * ch + ch / 2;
      const g = (Math.sin(r * 1.9 + c * 1.1) + Math.cos(c * 0.7 - r * 0.5) + 2) / 4;
      const w = Math.max(2.4, cw * 0.34), hh = Math.max(3.2, ch * 0.44);
      ctx.fillStyle = `rgba(233,236,242,${0.10 + g * 0.55})`;
      ctx.fillRect(x - w / 2, y - hh / 2, w, hh);
      ctx.strokeStyle = 'rgba(5,7,12,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - w / 2 + 0.5, y - hh / 2 + 0.5, w - 1, hh - 1);
    }
  }

  // array boundary
  ctx.strokeStyle = hair(0.22);
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, right - left, bot - top);

  ctx.fillStyle = hair(0.42);
  ctx.font = '500 9px "GT America", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('32 × 16 DEVICES', right, top - 12);

  // the labelled port names, drawn on the wires
  ctx.save();
  ctx.translate(W * 0.055, top + (bot - top) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = hair(0.44);
  ctx.textAlign = 'center';
  ctx.fillText('ANALOG ACTIVATION IN', 0, 0);
  ctx.restore();
  ctx.fillStyle = hair(0.44);
  ctx.textAlign = 'center';
  ctx.fillText('COLUMN CURRENTS · ANALOG OUT', (left + right) / 2, bot + H * 0.145);

  // one cell in section: the stack, with the interface drawn
  const mx = W * 0.815, my = H * 0.26, mw = W * 0.115, mh = H * 0.30;
  ctx.strokeStyle = hair(0.26);
  ctx.beginPath();
  ctx.moveTo(right, top + ch * 1.5);
  ctx.lineTo(mx, my + mh * 0.45);
  ctx.stroke();
  const layers = ['TOP ELECTRODE', 'OXIDE', 'BOTTOM ELECTRODE', 'SUBSTRATE'];
  for (let i = 0; i < layers.length; i++) {
    const y = my + (mh / layers.length) * i;
    ctx.fillStyle = i === 1 ? 'rgba(233,236,242,0.14)' : 'rgba(233,236,242,0.05)';
    ctx.fillRect(mx, y, mw, mh / layers.length - 3);
    ctx.strokeStyle = hair(0.22);
    ctx.strokeRect(mx + 0.5, y + 0.5, mw - 1, mh / layers.length - 3);
    ctx.fillStyle = hair(0.42);
    ctx.font = '500 8px "GT America", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(layers[i], mx + mw + 6, y + mh / layers.length * 0.66);
  }
  ctx.fillStyle = hair(0.34);
  ctx.textAlign = 'left';
  ctx.fillText('ONE CELL', mx, my - 10);

  // its I-V, drawn as a measured curve
  const gx = mx, gy = H * 0.70, gw = mw, gh = H * 0.16;
  ctx.strokeStyle = hair(0.20);
  ctx.beginPath();
  ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh);
  ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh);
  ctx.stroke();
  ctx.strokeStyle = hair(0.55);
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const x = gx + u * gw;
    const y = gy + gh - (Math.tanh((u - 0.5) * 3.6) * 0.5 + 0.5) * gh;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = hair(0.32);
  ctx.fillText('I–V, one device', gx, gy - 6);
}

/* ------------------------------------------------------------------ HV pack */
const HV = {
  pack: {
    t: 'The 600 V pack',
    b: 'A 600 V system for a UAV glider with vertical take-off and landing. VTOL loads draw high discharge currents, so the pack has almost no thermal margin before runaway and the test campaign becomes part of the design work rather than a check on it. Cell chemistry, cell format and enclosure material are chosen against that margin: LFP and NMC behave differently under the same profile, cylindrical and prismatic packages spread heat differently, and aluminium and carbon fibre casings conduct it differently.',
    arch: 'Constraint: every gain in energy density is paid for in thermal margin at the discharge rates VTOL demands.',
  },
  cdc: {
    t: 'CDC: the charge/discharge profile',
    b: 'The cycle profile is the instrument that turns a pack into data. Current is driven to a plateau, held, released, then reversed for discharge, with voltage tracked across the whole cycle. A profile that fails or approaches a thermal boundary is not an error to log: it is the signal that the parameter set and the hardware have diverged, and the loop is to change the profile and run the cycles again until the two agree.',
    arch: 'Trade-off: a more aggressive profile resolves thermal behaviour sooner and shortens the life of the article under test.',
  },
  bms: {
    t: 'foxBMS, in Embedded C',
    b: 'The BMS is the layer that maps software onto the physical limits of the chemistry. State variables, voltage balancing and thermal management are customised in Embedded C, and every limit it enforces is a limit the cells actually have. It sits between the measurement chain and the contactors, so its reaction time is part of the safety case rather than a reporting detail.',
    arch: 'Constraint: the sampling rate of the measurement chain bounds how fast a protection decision can be made, whatever the firmware does with it.',
  },
  balancer: {
    t: 'The shared-inductor balancer',
    b: 'One inductor is time-shared between cells. It takes charge from the higher cell and hands it to the lower one, so the pack levels without dissipating the difference as heat. Two switch pairs steer the current path left and right, which means the balancer is a scheduling problem as much as a power stage: the same inductor serves every cell in turn, and the switching pattern decides how evenly.',
    arch: 'Trade-off: one inductor instead of one per cell trades component count and cost against balancing speed.',
  },
  safety: {
    t: 'Contactors, precharge, fuse, shunt',
    b: 'The high-voltage path closes through a precharge resistor before the main contactor, so the inverter capacitance charges without a current step. Fuse and shunt sit in the same path, and isolation is measured across the whole pack. The order of these elements is the safety argument: what limits current, what measures it, and what opens first are separate decisions that have to agree.',
    arch: 'Constraint: precharge time is set by pack capacitance and resistor rating, so it cannot be shortened without changing one of them.',
  },
};

function drawHV(ctx, W, H) {
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, W, H);

  const mono = '500 9px "GT America", system-ui, sans-serif';
  const label = (s, x, y, a = 0.44, align = 'left') => {
    ctx.fillStyle = hair(a);
    ctx.font = mono;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };

  // modules
  const modY = H * 0.16, modH = H * 0.20;
  const modW = W * 0.155;
  for (let m = 0; m < 4; m++) {
    const x = W * 0.06 + m * (modW + W * 0.022);
    ctx.fillStyle = 'rgba(233,236,242,0.045)';
    ctx.fillRect(x, modY, modW, modH);
    ctx.strokeStyle = hair(0.26);
    ctx.strokeRect(x + 0.5, modY + 0.5, modW - 1, modH - 1);
    for (let gI = 0; gI < 6; gI++) {
      const gx = x + modW * (0.12 + gI * 0.14);
      ctx.fillStyle = 'rgba(233,236,242,0.10)';
      ctx.fillRect(gx, modY + modH * 0.22, modW * 0.09, modH * 0.5);
    }
    label(`MODULE ${m + 1}`, x + 4, modY - 7, 0.34);
    label('12s', x + modW - 4, modY - 7, 0.24, 'right');
  }

  // series bus across the top
  const busY = modY - H * 0.05;
  ctx.strokeStyle = hair(0.34);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(W * 0.06, busY);
  ctx.lineTo(W * 0.06 + 4 * modW + 3 * W * 0.022, busY);
  ctx.stroke();
  label('HV+ 600 V DC', W * 0.06, busY - 8, 0.5);

  // right hand chain: fuse, contactor, precharge, shunt
  const cx = W * 0.74;
  const items = [['FUSE', 0], ['K1 MAIN', 1], ['R PRE', 2], ['K2 PRE', 3], ['SHUNT', 4]];
  items.forEach(([name, i]) => {
    const y = H * 0.16 + i * H * 0.115;
    ctx.fillStyle = '#0a0d13';
    ctx.strokeStyle = hair(0.28);
    ctx.beginPath();
    ctx.rect(cx, y, W * 0.11, H * 0.075);
    ctx.fill();
    ctx.stroke();
    label(name, cx + W * 0.055, y + H * 0.048, 0.5, 'center');
    if (i < items.length - 1) {
      ctx.strokeStyle = hair(0.28);
      ctx.beginPath();
      ctx.moveTo(cx + W * 0.055, y + H * 0.075);
      ctx.lineTo(cx + W * 0.055, y + H * 0.115);
      ctx.stroke();
    }
  });
  label('TO INVERTER', cx + W * 0.055, H * 0.16 + 5 * H * 0.115 + 6, 0.4, 'center');

  // BMS with thermistor bus
  const bx = W * 0.06, by = H * 0.50;
  ctx.fillStyle = 'rgba(233,236,242,0.05)';
  ctx.fillRect(bx, by, W * 0.20, H * 0.13);
  ctx.strokeStyle = hair(0.26);
  ctx.strokeRect(bx + 0.5, by + 0.5, W * 0.20 - 1, H * 0.13 - 1);
  label('foxBMS  ·  STM32  ·  iso-SPI', bx + 8, by + H * 0.045, 0.5);
  label('state vars · balancing · thermal limits', bx + 8, by + H * 0.095, 0.3);
  for (let i = 0; i < 4; i++) {
    const x = bx + W * 0.03 + i * W * 0.045;
    ctx.strokeStyle = hair(0.18);
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.lineTo(x, modY + modH);
    ctx.stroke();
  }

  // shared-inductor balancer
  const sx = W * 0.40, sy = H * 0.56;
  ctx.strokeStyle = hair(0.3);
  ctx.strokeRect(sx + 0.5, sy + 0.5, W * 0.22, H * 0.17);
  label('ACTIVE BALANCER  ·  ONE INDUCTOR, TIME-SHARED', sx + 6, sy - 7, 0.4);
  // two cells
  for (let i = 0; i < 2; i++) {
    const x = sx + W * 0.02 + i * W * 0.10;
    ctx.strokeStyle = hair(0.4);
    ctx.beginPath();
    ctx.moveTo(x, sy + H * 0.05); ctx.lineTo(x, sy + H * 0.13);
    ctx.moveTo(x - 5, sy + H * 0.07); ctx.lineTo(x + 5, sy + H * 0.07);
    ctx.moveTo(x - 3, sy + H * 0.10); ctx.lineTo(x + 3, sy + H * 0.10);
    ctx.stroke();
    label(i ? 'CELL n' : 'CELL n-1', x, sy + H * 0.155, 0.36, 'center');
  }
  // inductor coil
  const ix = sx + W * 0.15, iy = sy + H * 0.09;
  ctx.strokeStyle = hair(0.55);
  ctx.beginPath();
  for (let i = 0; i <= 34; i++) {
    const u = i / 34;
    const x = ix + u * W * 0.05;
    const y = iy + Math.sin(u * Math.PI * 6) * 5;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  label('L', ix + W * 0.052, iy + 3, 0.5);
  // switch pairs
  for (let i = 0; i < 2; i++) {
    const x = sx + W * 0.025 + i * W * 0.055;
    ctx.strokeStyle = hair(0.34);
    ctx.beginPath();
    ctx.moveTo(x, sy + H * 0.045); ctx.lineTo(x + 9, sy + H * 0.06);
    ctx.moveTo(x, sy + H * 0.135); ctx.lineTo(x + 9, sy + H * 0.12);
    ctx.stroke();
  }
  // current path arrows
  ctx.strokeStyle = hair(0.3);
  ctx.beginPath();
  ctx.moveTo(sx + W * 0.03, sy + H * 0.028);
  ctx.lineTo(ix, sy + H * 0.028);
  ctx.lineTo(ix, iy - 6);
  ctx.stroke();

  // CDC trace
  const tx = W * 0.06, ty = H * 0.78, tw = W * 0.44, th = H * 0.15;
  ctx.strokeStyle = hair(0.14);
  ctx.strokeRect(tx + 0.5, ty + 0.5, tw, th);
  label('CDC PROFILE  ·  CURRENT, ONE CYCLE', tx, ty - 7, 0.4);
  // current trace: charge plateau, rest, discharge plateau
  const pts = [];
  for (let i = 0; i <= 160; i++) {
    const u = i / 160;
    let v;
    if (u < 0.05) v = u / 0.05;
    else if (u < 0.42) v = 1;
    else if (u < 0.50) v = 0;
    else if (u < 0.62) v = -0.85;
    else if (u < 0.92) v = -0.85;
    else v = 0;
    pts.push([tx + 6 + u * (tw - 12), ty + th / 2 - v * (th * 0.36)]);
  }
  ctx.strokeStyle = hair(0.6);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  // voltage trace over it
  ctx.strokeStyle = 'rgba(150,196,255,0.5)';
  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const u = i / 160;
    const v = u < 0.5 ? 0.25 + u * 0.9 : 0.7 - (u - 0.5) * 1.05;
    const x = tx + 6 + u * (tw - 12);
    const y = ty + th / 2 - v * (th * 0.36);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  label('VOLTAGE', tx + tw - 6, ty + 12, 0.34, 'right');
  label('CURRENT', tx + tw - 6, ty + th - 8, 0.34, 'right');
}

/* ------------------------------------------------------- mobile plates */
function drawAimcM(ctx, W, H) {
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, W, H);
  const mono = (px, a, align = 'left') => {
    ctx.fillStyle = hair(a); ctx.font = `500 ${px}px "GT America", system-ui, sans-serif`; ctx.textAlign = align;
  };

  const left = 74, right = W - 26, top = 62, bot = 330;
  const cols = 12, rows = 8;
  const cw = (right - left) / cols, ch = (bot - top) / rows;

  for (let r = 0; r < rows; r++) {
    const y = top + r * ch + ch / 2;
    ctx.strokeStyle = hair(0.16); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(left - 26, y); ctx.lineTo(right, y); ctx.stroke();
    const bx = left - 26;
    ctx.fillStyle = 'rgba(233,236,242,0.10)'; ctx.strokeStyle = hair(0.34);
    ctx.beginPath();
    ctx.moveTo(bx, y - ch * 0.18); ctx.lineTo(bx, y + ch * 0.18); ctx.lineTo(bx + 10, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (let c = 0; c < cols; c++) {
    const x = left + c * cw + cw / 2;
    ctx.strokeStyle = hair(0.14);
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot + 20); ctx.stroke();
    const ty = bot + 20;
    ctx.fillStyle = 'rgba(233,236,242,0.08)'; ctx.strokeStyle = hair(0.30);
    ctx.beginPath();
    ctx.moveTo(x - cw * 0.26, ty); ctx.lineTo(x + cw * 0.26, ty); ctx.lineTo(x, ty + 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = hair(0.30);
  ctx.beginPath(); ctx.moveTo(left, bot + 40); ctx.lineTo(right, bot + 40); ctx.stroke();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = left + c * cw + cw / 2;
      const y = top + r * ch + ch / 2;
      const g = (Math.sin(r * 1.9 + c * 1.1) + Math.cos(c * 0.7 - r * 0.5) + 2) / 4;
      const w = cw * 0.34, hh = ch * 0.44;
      ctx.fillStyle = `rgba(233,236,242,${0.10 + g * 0.55})`;
      ctx.fillRect(x - w / 2, y - hh / 2, w, hh);
      ctx.strokeStyle = 'rgba(5,7,12,0.9)';
      ctx.strokeRect(x - w / 2 + 0.5, y - hh / 2 + 0.5, w - 1, hh - 1);
    }
  }
  ctx.strokeStyle = hair(0.22); ctx.strokeRect(left, top, right - left, bot - top);

  ctx.save();
  ctx.translate(13, top + (bot - top) / 2);
  ctx.rotate(-Math.PI / 2);
  mono(11, 0.46, 'center'); ctx.fillText('ANALOG ACTIVATION IN', 0, 0);
  ctx.restore();
  mono(11, 0.46, 'center'); ctx.fillText('COLUMN CURRENTS · ANALOG OUT', (left + right) / 2, bot + 60);
  mono(10, 0.34, 'left'); ctx.fillText('12 × 8 OF A 32 × 16 ARRAY', left, top - 12);

  const mx = 34, my = 412, mw = 132, mh = 112;
  ctx.strokeStyle = hair(0.24);
  ctx.beginPath(); ctx.moveTo(right - cw, bot); ctx.lineTo(mx + mw, my + 14); ctx.stroke();
  const layers = ['TOP ELECTRODE', 'OXIDE', 'BOTTOM ELECTRODE', 'SUBSTRATE'];
  for (let i = 0; i < layers.length; i++) {
    const y = my + (mh / layers.length) * i;
    ctx.fillStyle = i === 1 ? 'rgba(233,236,242,0.16)' : 'rgba(233,236,242,0.06)';
    ctx.fillRect(mx, y, mw, mh / layers.length - 3);
    ctx.strokeStyle = hair(0.2);
    ctx.strokeRect(mx + 0.5, y + 0.5, mw - 1, mh / layers.length - 3);
    mono(12, 0.46, 'left'); ctx.fillText(layers[i], mx + mw + 10, y + mh / layers.length * 0.66);
  }
  mono(11, 0.4, 'left'); ctx.fillText('ONE CELL', mx, my - 10);

  const gx = 232, gy = 432, gw = 138, gh = 92;
  ctx.strokeStyle = hair(0.18);
  ctx.beginPath(); ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.stroke();
  ctx.strokeStyle = hair(0.5);
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const x = gx + u * gw;
    const y = gy + gh - (Math.tanh((u - 0.5) * 3.6) * 0.5 + 0.5) * gh;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  mono(11, 0.4, 'left'); ctx.fillText('I–V, ONE DEVICE', gx, gy - 10);
}

function drawHVM(ctx, W, H) {
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, W, H);
  const mono = (px, a, align = 'left') => {
    ctx.fillStyle = hair(a); ctx.font = `500 ${px}px "GT America", system-ui, sans-serif`; ctx.textAlign = align;
  };

  // bus + 2x2 modules
  ctx.strokeStyle = hair(0.34); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(26, 34); ctx.lineTo(W - 26, 34); ctx.stroke();
  mono(11, 0.5); ctx.fillText('HV+ 600 V DC', 26, 26);

  const modW = 168, modH = 60, gapX = 12, gapY = 24;
  for (let m = 0; m < 4; m++) {
    const x = 26 + (m % 2) * (modW + gapX);
    const y = 52 + Math.floor(m / 2) * (modH + gapY);
    ctx.fillStyle = 'rgba(233,236,242,0.045)';
    ctx.fillRect(x, y, modW, modH);
    ctx.strokeStyle = hair(0.26); ctx.strokeRect(x + 0.5, y + 0.5, modW - 1, modH - 1);
    for (let gI = 0; gI < 6; gI++) {
      ctx.fillStyle = 'rgba(233,236,242,0.10)';
      ctx.fillRect(x + modW * (0.12 + gI * 0.14), y + modH * 0.24, modW * 0.09, modH * 0.48);
    }
    mono(10, 0.34); ctx.fillText(`MODULE ${m + 1}`, x + 5, y - 6);
    mono(10, 0.24, 'right'); ctx.fillText('12s', x + modW - 5, y - 6);
  }

  // the HV path, one row per element
  mono(11, 0.44); ctx.fillText('THE PATH TO THE INVERTER', 26, 208);
  const items = ['FUSE', 'K1 MAIN', 'R PRE', 'K2 PRE', 'SHUNT'];
  items.forEach((name, i) => {
    const y = 218 + i * 30;
    ctx.fillStyle = '#0a0d13'; ctx.strokeStyle = hair(0.28);
    ctx.beginPath(); ctx.rect(26, y, W - 52, 24); ctx.fill(); ctx.stroke();
    mono(11, 0.5); ctx.fillText(name, 38, y + 16);
    mono(10, 0.26, 'right'); ctx.fillText(i < 4 ? '→' : 'DC', W - 38, y + 16);
  });
  mono(10, 0.34); ctx.fillText('TO INVERTER', 26, 218 + 5 * 30 + 14);

  // BMS and balancer side by side
  const bmsY = 420, bmsH = 66;
  ctx.fillStyle = 'rgba(233,236,242,0.05)'; ctx.fillRect(26, bmsY, 152, bmsH);
  ctx.strokeStyle = hair(0.26); ctx.strokeRect(26.5, bmsY + 0.5, 151, bmsH - 1);
  mono(11, 0.5); ctx.fillText('foxBMS · STM32', 36, bmsY + 24);
  mono(10, 0.32); ctx.fillText('balancing', 36, bmsY + 42);
  mono(10, 0.32); ctx.fillText('thermal limits', 36, bmsY + 57);

  const sx = 190, sw = W - 26 - 190;
  ctx.strokeStyle = hair(0.3); ctx.strokeRect(sx + 0.5, bmsY + 0.5, sw - 1, bmsH - 1);
  mono(10, 0.42); ctx.fillText('ACTIVE BALANCER', sx + 8, bmsY - 6);
  for (let i = 0; i < 2; i++) {
    const x = sx + 22 + i * 34;
    ctx.strokeStyle = hair(0.4);
    ctx.beginPath();
    ctx.moveTo(x, bmsY + 22); ctx.lineTo(x, bmsY + 48);
    ctx.moveTo(x - 6, bmsY + 28); ctx.lineTo(x + 6, bmsY + 28);
    ctx.moveTo(x - 4, bmsY + 38); ctx.lineTo(x + 4, bmsY + 38);
    ctx.stroke();
  }
  ctx.strokeStyle = hair(0.55);
  ctx.beginPath();
  for (let i = 0; i <= 34; i++) {
    const u = i / 34;
    const x = sx + 74 + u * 46;
    const y = bmsY + 34 + Math.sin(u * Math.PI * 6) * 5;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  mono(11, 0.5); ctx.fillText('L', sx + 124, bmsY + 38);
  mono(9, 0.3); ctx.fillText('ONE INDUCTOR', sx + 8, bmsY + 58);

  // CDC trace
  const tx = 26, ty = 512, tw = W - 52, th = 100;
  ctx.strokeStyle = hair(0.14); ctx.strokeRect(tx + 0.5, ty + 0.5, tw, th);
  mono(11, 0.44); ctx.fillText('CDC PROFILE · ONE CYCLE', tx, ty - 8);
  const pts = [];
  for (let i = 0; i <= 160; i++) {
    const u = i / 160;
    let v;
    if (u < 0.05) v = u / 0.05;
    else if (u < 0.42) v = 1;
    else if (u < 0.50) v = 0;
    else if (u < 0.62) v = -0.85;
    else if (u < 0.92) v = -0.85;
    else v = 0;
    pts.push([tx + 8 + u * (tw - 16), ty + th / 2 - v * (th * 0.36)]);
  }
  ctx.strokeStyle = hair(0.6);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,196,255,0.5)';
  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const u = i / 160;
    const v = u < 0.5 ? 0.25 + u * 0.9 : 0.7 - (u - 0.5) * 1.05;
    const x = tx + 8 + u * (tw - 16);
    const y = ty + th / 2 - v * (th * 0.36);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  mono(10, 0.34, 'right'); ctx.fillText('VOLTAGE', tx + tw - 8, ty + 16);
  mono(10, 0.34, 'right'); ctx.fillText('CURRENT', tx + tw - 8, ty + th - 10);
}

/* ------------------------------------------------------------------ holograms */
const MENTORS = [
  {
    id: 'srikar',
    name: 'Srikar Srinath',
    cred: 'Research guide · Staff Applied Research Scientist in AI, Xero Inc. BS Electrical Engineering, MIT; MS, PhD Astronomy.',
    quotes: [
      'His motivating premise was right, and it is the premise that matters for systems research generally: data movement, not arithmetic, dominates the energy budget of modern inference.',
      'He had misattributed the end of transistor scaling to an atomic-size limit rather than to power density ... Rather than be fazed or discouraged, he went back to the drawing board.',
      'I have mentored Anshul since his 11th standard days ... His proposals have spanned AI, algorithms, quantum computing, semiconductors, and battery technology.',
    ],
  },
  {
    id: 'arjun',
    name: 'Arjun Bose',
    cred: 'Manager, battery lab · Lead Battery Testing & Validation Engineer, Pravaig Energy. B.Tech Mechanical, EGMP IIM Bangalore.',
    quotes: [
      'Anshul took the initiative to write the custom scripts for the Charge/Discharge Cycle (CDC) testing. When a test profile failed or a thermal boundary was approached, he didn\u2019t simply log the error and wait for instructions.',
      'A defining example of his capability was his work on a 600V battery pack designed specifically for a UAV glider with Vertical Take-Off and Landing.',
      'I frequently found him in the lab late into the night, iterating on his scripts, refining the test parameters, and running the cycles again until the data aligned with the physical reality of the hardware.',
    ],
  },
  {
    id: 'srini',
    name: 'Srinivas Katta',
    cred: 'Founder@RuleZero, Founding Partner@IndusLaw · BA LLB, NLSIU',
    quotes: [
      'I have mentored Anshul for the past seven years and have watched him grow from a curious student into a thoughtful young engineer. What stands out most is how quickly he learns: he picks up new subjects fast, absorbs them deeply and keeps pushing himself to learn more.',
    ],
  },
];

const LETTERS = {
  srini: {
    name: 'Srinivas Katta',
    role: 'Founder@RuleZero, Founding Partner@IndusLaw',
    paras: [
      'I have mentored Anshul for the past seven years and have watched him grow from a curious student into a thoughtful young engineer. What stands out most is how quickly he learns: he picks up new subjects fast, absorbs them deeply and keeps pushing himself to learn more. He asks the right questions, takes feedback well and follows through on what he commits to. Anshul will bring energy, curiosity and a strong work ethic to any team, and I recommend him without hesitation.',
    ],
    sig: 'Srinivas Katta · Founder@RuleZero · Founding Partner@IndusLaw · BA LLB, NLSIU',
  },
  srikar: {
    name: 'Srikar Srinath',
    role: 'Staff Applied Research Scientist in AI, Xero Inc.',
    paras: [
      'In Collisions, his biography of Luis Alvarez, Alex Nevala-Lee describes Alvarez\u2019s early realization that what separates great researchers from merely good ones is the capacity to generate ideas. A capacity which results from curiosity, breadth, openness, the willingness to go deep when a problem warrants it, and above all the willingness to abandon a line of attack once it is clearly dead. Reading it, I recognized Anshul.',
      'I have mentored Anshul since his 11th standard days, through in-person meetings when I visit India twice a year and online, and I write in support of his application to your program. His proposals have spanned AI, algorithms, quantum computing, semiconductors, and battery technology. They are not frivolous! I see plenty of those from students at his stage, and what distinguishes Anshul\u2019s is that several sit at or past the frontier of my own understanding and require real research to validate or refute.',
      'A recent example: he sent me a detailed proposal for an analog in-memory compute unit \u2014 a crossbar array performing multiply-accumulate operations with network weights stored as device conductances, to eliminate the von Neumann data-movement bottleneck. Evaluating it took my electrical engineering and physics background plus careful work against the current literature. His motivating premise was right, and it is the premise that matters for systems research generally: data movement, not arithmetic, dominates the energy budget of modern inference. Other parts were not. He had misattributed the end of transistor scaling to an atomic-size limit rather than to power density, he assumed weights could be trained in place on the array, which remains an open problem demonstrated only at small scale, and his fabrication plan understated how inaccessible those processes are outside a foundry relationship. Rather than be fazed or discouraged, he went back to the drawing board and started working on reshaping the proposal to focus on the feasible, yet hard, parts of the problem and work around the intractable parts. We are now working on a second round of the proposal.',
      'Many younger researchers, especially in India, have great theoretical knowledge, but few have the opportunity or willingness to get their hands dirty. Anshul does not have that problem. He has experience building and testing drones and batteries in the field and is familiar with the grind of experimentation and applied research.',
      'Where he could gain from mentoring: his idea generation still outruns his feasibility checking. He reaches for the architecture before pinning down the constraints that will govern it. That is exactly the habit an apprenticeship under working researchers corrects. He has the temperament for the correction to be taken in the right spirit and the willingness to start over. He would be an asset to your program.',
    ],
    sig: 'Srikar Srinath · Staff Applied Research Scientist in AI, Xero Inc. · BS Electrical Engineering, MIT · BS Molecular Biology · MS, PhD Astronomy',
  },
  arjun: {
    name: 'Arjun Bose',
    role: 'Lead Battery Testing & Validation Engineer, Pravaig Energy',
    paras: [
      'In complex systems engineering, what separates a competent technician from a true innovator is the capacity for multi-headed systems thinking. It is the ability to simultaneously hold electrical, thermal, mechanical, and software constraints in your head, recognizing that pushing a boundary in one domain instantly disrupts the others. As the lead engineer of the battery testing lab at Pravaig, I look for this specific trait\u2014grounded heavily in fundamental principle-based thinking\u2014in every engineer. In Anshul, I saw it in action. I was his immediate manager during his tenure, and write to strongly endorse his aptitude.',
      'Many young engineers arrive with a theoretical enthusiasm for EV powertrains, but freeze when asked to bridge the gap between textbook electrochemistry and the physical reality of a live pack. Anshul does not have that problem; he thrives in the grind of experimentation. During his time in the lab, he worked across a massive operational envelope, validating packs for 2-wheelers, 4-wheelers, grid-scale inverters, and high-performance drones. This required him to fluidly navigate the constraints of both LFP and NMC chemistries, adapting to the vastly different thermal and packaging requirements of cylindrical versus prismatic cells, and evaluating enclosures ranging from standard Aluminium to lightweight Carbon Fiber. A defining example of his capability was his work on a 600V battery pack designed specifically for a UAV glider with Vertical Take-Off and Landing (VTOL). Designing and validating a pack for VTOL requires accommodating brutal, high-discharge operational loads where the margin for thermal runaway is practically zero. Anshul took the initiative to write the custom scripts for the Charge/Discharge Cycle (CDC) testing. Evaluating his work required strict adherence to rigorous ISA and SAE frameworks. When a test profile failed or a thermal boundary was approached, he didn\u2019t simply log the error and wait for instructions. He possesses a relentless drive to push past barriers. I frequently found him in the lab late into the night, iterating on his scripts, refining the test parameters, and running the cycles again until the data aligned with the physical reality of the hardware.',
      'Beyond raw cell testing, Anshul possesses a deep passion and tangible skill for the brains of the system. He is highly adept at getting into the weeds of Battery Management Systems, whether he is navigating the complexities of OrionBMS or customizing open-source foxBMS firmware. He understands that software must perfectly map to the physical limits of the chemistry, and he approaches BMS tuning with the same rigorous, first-principles mindset he applies to hardware testing. Where his ambition occasionally outpaces him is his desire to solve every system variable at once\u2014a natural byproduct of his multi-headed approach to problems. However, this is exactly what experience building real products solves. He has the temperament to take feedback perfectly, the willingness to start over when a line of attack is dead, and the grit to work incredibly hard. Anshul is a rare talent who isn\u2019t afraid to get his hands dirty to prove his ideas. He would be a distinct asset to your program.',
    ],
    sig: 'Arjun Bose · Lead Battery Testing & Validation Engineer, Pravaig Energy · B.Tech Mechanical Engineering · EGMP, IIM Bangalore',
  },
};

/* a faceless figure: hood, shoulders, a light cone, scanlines. No invented face. */
function drawStand(canvas, i, phase) {
  const ctx = canvas.getContext('2d');
  // Fixed drawing space, scaled by CSS (same reason as plate(): no pre-layout measuring).
  const W = 360;
  const H = 414;
  if (canvas.width !== 720) {
    canvas.width = 720;
    canvas.height = 828;
  }
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const cx = W / 2;
  const baseY = H * 0.92;

  // plinth
  ctx.strokeStyle = hair(0.26);
  ctx.fillStyle = 'rgba(233,236,242,0.04)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY, W * 0.30, H * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // The form: a faceless concrete block on a cast plinth. No cloak, no face, no hood.
  const rnd = mulberry(i * 97 + 13);
  const slabW = W * 0.66, slabH = H * 0.052, slabY = baseY - slabH;
  const bodyW = W * 0.40, headW = W * 0.21;
  const shoulderY = H * 0.44, headTop = H * 0.235, headBot = shoulderY + H * 0.03;

  // plinth: cast slab, front face + top edge
  const pg = ctx.createLinearGradient(0, slabY, 0, slabY + slabH);
  pg.addColorStop(0, 'rgba(196,192,182,0.20)');
  pg.addColorStop(1, 'rgba(120,118,112,0.10)');
  ctx.fillStyle = pg;
  ctx.fillRect(cx - slabW / 2, slabY, slabW, slabH);
  ctx.strokeStyle = 'rgba(214,210,200,0.30)';
  ctx.strokeRect(cx - slabW / 2 + 0.5, slabY + 0.5, slabW - 1, slabH - 1);
  ctx.fillStyle = 'rgba(222,218,208,0.16)';
  ctx.fillRect(cx - slabW / 2, slabY - 3, slabW, 3);

  // the block itself: shoulders and head as one faceless mass
  const bodyGrad = ctx.createLinearGradient(cx - bodyW / 2, headTop, cx + bodyW / 2, slabY);
  bodyGrad.addColorStop(0, 'rgba(196,192,182,0.66)');
  bodyGrad.addColorStop(0.45, 'rgba(140,137,129,0.52)');
  bodyGrad.addColorStop(1, 'rgba(74,72,68,0.44)');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = 'rgba(226,222,212,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - headW / 2, headBot);
  ctx.lineTo(cx - headW / 2, headTop + headW * 0.30);
  ctx.quadraticCurveTo(cx - headW / 2, headTop, cx - headW * 0.18, headTop);
  ctx.lineTo(cx + headW * 0.18, headTop);
  ctx.quadraticCurveTo(cx + headW / 2, headTop, cx + headW / 2, headTop + headW * 0.30);
  ctx.lineTo(cx + headW / 2, headBot);
  ctx.lineTo(cx + bodyW / 2, shoulderY + H * 0.02);
  ctx.lineTo(cx + bodyW / 2, slabY);
  ctx.lineTo(cx - bodyW / 2, slabY);
  ctx.lineTo(cx - bodyW / 2, shoulderY + H * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // aggregate: deterministic speckle so the stone reads as concrete, not as glass
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - bodyW / 2, headTop, bodyW, slabY - headTop);
  ctx.clip();
  for (let d = 0; d < 340; d++) {
    const x = cx - bodyW / 2 + rnd() * bodyW;
    const y = headTop + rnd() * (slabY - headTop);
    const r = 0.4 + rnd() * 1.5;
    const a = 0.03 + rnd() * 0.10;
    ctx.fillStyle = rnd() > 0.45 ? `rgba(226,222,212,${a})` : `rgba(20,20,20,${a * 1.4})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // shuttering lines: the marks of the formwork
  for (let k = 1; k < 7; k++) {
    const y = headTop + ((slabY - headTop) / 7) * k;
    ctx.strokeStyle = 'rgba(226,222,212,0.05)';
    ctx.beginPath();
    ctx.moveTo(cx - bodyW / 2, y);
    ctx.lineTo(cx + bodyW / 2, y);
    ctx.stroke();
  }
  ctx.restore();

  // a slow light travelling across the stone, so it is alive without moving
  const sweep = ((phase * 0.10 + i * 0.33) % 1);
  const sxp = cx - bodyW / 2 + sweep * bodyW;
  const sg = ctx.createLinearGradient(sxp - 40, 0, sxp + 40, 0);
  sg.addColorStop(0, 'rgba(226,222,212,0)');
  sg.addColorStop(0.5, 'rgba(226,222,212,0.10)');
  sg.addColorStop(1, 'rgba(226,222,212,0)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - bodyW / 2, headTop, bodyW, slabY - headTop);
  ctx.clip();
  ctx.fillStyle = sg;
  ctx.fillRect(cx - bodyW / 2, headTop, bodyW, slabY - headTop);
  ctx.restore();

  // the edge the light falls on
  ctx.strokeStyle = 'rgba(236,232,222,0.34)';
  ctx.beginPath();
  ctx.moveTo(cx - bodyW / 2, slabY);
  ctx.lineTo(cx - bodyW / 2, shoulderY + H * 0.02);
  ctx.lineTo(cx - headW / 2, headBot);
  ctx.lineTo(cx - headW / 2, headTop + headW * 0.30);
  ctx.stroke();
}

/* ------------------------------------------------------------------ wiring */
function readout(el) {
  return {
    idle: () => {
      el.classList.remove('is-live');
      el.classList.add('is-empty');
      el.innerHTML = '';
    },
    show: (d) => {
      el.classList.remove('is-empty');
      el.classList.add('is-live');
      el.innerHTML = `<h3>${d.t}</h3><p>${d.b}</p><span class="mine">${d.arch}</span>`;
    },
  };
}

const aimcOut = readout(document.getElementById('aimc-read'));
const aimcRegionsDesk = (W, H) => {
  const left = W * 0.20, right = W * 0.78, top = H * 0.16, bot = H * 0.74;
  return [
    { id: 'array', x: left, y: top, w: right - left, h: bot - top },
    { id: 'drivers', x: 0, y: top, w: left, h: bot - top },
    { id: 'columns', x: left, y: bot, w: right - left, h: H * 0.2 },
    { id: 'cell', x: W * 0.80, y: H * 0.26, w: W * 0.17, h: H * 0.42 },
    { id: 'model', x: W * 0.80, y: H * 0.70, w: W * 0.17, h: H * 0.2 },
  ];
};
const aimcRegionsMob = (W, H) => [
  { id: 'array', x: 62, y: 62, w: W - 88, h: 268 },
  { id: 'drivers', x: 0, y: 62, w: 62, h: 268 },
  { id: 'columns', x: 62, y: 330, w: W - 88, h: 54 },
  { id: 'cell', x: 28, y: 400, w: 168, h: 126 },
  { id: 'model', x: 226, y: 400, w: 150, h: 126 },
];
/* aimc plate is animated in sections.js */
if (false) plate(
  document.getElementById('aimc-canvas'),
  {
    desk: { W: 1200, H: 672, draw: drawAimc, regions: aimcRegionsDesk },
    mob: { W: 400, H: 560, draw: drawAimcM, regions: aimcRegionsMob },
  },
  (id) => aimcOut.show(AIMC[id]),
);

const hvOut = readout(document.getElementById('hv-read'));
const hvRegionsDesk = (W, H) => [
  { id: 'pack', x: W * 0.05, y: H * 0.14, w: W * 0.65, h: H * 0.22 },
  { id: 'safety', x: W * 0.72, y: H * 0.14, w: W * 0.16, h: H * 0.60 },
  { id: 'bms', x: W * 0.05, y: H * 0.48, w: W * 0.22, h: H * 0.15 },
  { id: 'balancer', x: W * 0.39, y: H * 0.54, w: W * 0.24, h: H * 0.19 },
  { id: 'cdc', x: W * 0.05, y: H * 0.76, w: W * 0.46, h: H * 0.18 },
];
const hvRegionsMob = (W, H) => [
  { id: 'pack', x: 26, y: 44, w: W - 52, h: 132 },
  { id: 'safety', x: 26, y: 196, w: W - 52, h: 186 },
  { id: 'bms', x: 26, y: 412, w: 152, h: 80 },
  { id: 'balancer', x: 186, y: 412, w: W - 212, h: 80 },
  { id: 'cdc', x: 26, y: 500, w: W - 52, h: 118 },
];
plate(
  document.getElementById('hv-canvas'),
  {
    desk: { W: 1200, H: 672, draw: drawHV, regions: hvRegionsDesk },
    mob: { W: 400, H: 650, draw: drawHVM, regions: hvRegionsMob },
  },
  (id) => hvOut.show(HV[id]),
);

aimcOut.idle();
hvOut.idle();

/* stands */
let phase = 0;
const standCanvases = [...document.querySelectorAll('.stand canvas')];
const quoteEls = [...document.querySelectorAll('.stand .quote')];
const qIndex = [0, 0, 0];

function paintStands() {
  standCanvases.forEach((c, i) => drawStand(c, i, phase));
  phase += 0.02;
  requestAnimationFrame(paintStands);
}
requestAnimationFrame(paintStands);

quoteEls.forEach((el, i) => {
  el.textContent = MENTORS[i].quotes[0];
});
setInterval(() => {
  quoteEls.forEach((el, i) => {
    const qs = MENTORS[i].quotes;
    if (qs.length < 2) return;
    qIndex[i] = (qIndex[i] + 1) % qs.length;
    el.textContent = qs[qIndex[i]];
  });
}, 7000);

/* letter modal */
const modal = document.getElementById('letter');
const modalBody = modal.querySelector('.letter-card');
const standLetter = { 0: 'srikar', 1: 'arjun', 2: 'srini' };
document.querySelectorAll('.stand').forEach((card, i) => {
  const open = () => {
    const L = LETTERS[standLetter[i]];
    modalBody.innerHTML = `<h3>${L.name}</h3><p class="role">${L.role}</p>${L.paras
      .map((p) => `<p>${p}</p>`)
      .join('')}<p class="sig">${L.sig}</p>`;
    modal.hidden = false;
  };
  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
});
document.getElementById('letter-close').addEventListener('click', () => { modal.hidden = true; });
modal.addEventListener('click', (e) => { if (e.target === modal) modal.hidden = true; });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.hidden = true; });

/* menu */
const menu = document.getElementById('menu');
document.getElementById('menu-btn').addEventListener('click', () => {
  menu.hidden = !menu.hidden;
});
menu.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => { menu.hidden = true; }),
);

/* background is a single fixed image; nothing moves with scroll */

/* Tactile feedback where the platform exposes it. iOS Safari does not give a
   web page the Vibration API at all, so there the press is carried by scale. */
(function haptics() {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const targets = 'h2 a.title-link, .menu-btn, .stand, .plate canvas';
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest(targets)) navigator.vibrate(6);
  }, { passive: true });
})();
