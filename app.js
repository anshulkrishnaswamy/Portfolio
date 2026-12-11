/* A scrollable technical document, drawn rather than laid out.
   Space and industrial: real nebula colour in the sky, ink on black below it. */

const INK = '#e9ecf2';
const hair = (a) => `rgba(233,236,242,${a})`;

/* A box that has just been filled takes a dark edge, so the fill step does the separating and no box
   carries a bright rim. A box drawn on its outlines alone keeps its stroke at full strength: in a
   line-only drawing the outline is the content, not a rim. */
/* Words are never dimmed. A label drawn at a low alpha is lifted to a legible one; quiet comes from
   size and letter spacing, not from brightness. */
(() => {
  const P = CanvasRenderingContext2D.prototype;
  const fillText = P.fillText;
  const rgba = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/;
  P.fillText = function () {
    const m = rgba.exec(this.fillStyle);
    if (m && parseFloat(m[4]) < 0.8) {
      this.save();
      this.fillStyle = `rgba(${m[1]},${m[2]},${m[3]},0.84)`;
      fillText.apply(this, arguments);
      this.restore();
      return;
    }
    return fillText.apply(this, arguments);
  };
})();

(() => {
  const P = CanvasRenderingContext2D.prototype;
  const fillRect = P.fillRect, strokeRect = P.strokeRect;
  P.fillRect = function (x, y, w, h) { this.__lastFill = [x, y, w, h]; return fillRect.apply(this, arguments); };
  P.strokeRect = function (x, y, w, h) {
    const f = this.__lastFill;
    if (f && Math.abs(f[0] - x) < 1.5 && Math.abs(f[1] - y) < 1.5 && Math.abs(f[2] - w) < 1.5 && Math.abs(f[3] - h) < 1.5) {
      this.save(); this.strokeStyle = 'rgba(0,0,0,0.5)'; strokeRect.apply(this, arguments); this.restore(); return;
    }
    return strokeRect.apply(this, arguments);
  };
})();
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

const MENTORS = [
  {
    id: 'srikar',
    name: 'Srikar Srinath',
    cred: 'Research guide · Staff Applied Research Scientist in AI, Xero Inc. BS Electrical Engineering, MIT; MS, PhD Astronomy.',
    excerpt: 'His motivating premise was right, and it is the premise that matters for systems research generally: data movement, not arithmetic, dominates the energy budget of modern inference.',
  },
  {
    id: 'arjun',
    name: 'Arjun Bose',
    cred: 'Manager, battery lab · Lead Battery Testing & Validation Engineer, Pravaig Energy. B.Tech Mechanical, EGMP IIM Bangalore.',
    excerpt: 'Anshul took the initiative to write the custom scripts for the Charge/Discharge Cycle (CDC) testing.',
  },
  {
    id: 'srini',
    name: 'Srinivas Katta',
    cred: 'Mentor · Founder@RuleZero, Founding Partner@IndusLaw · BA LLB, NLSIU',
    excerpt: 'I have mentored Anshul for the past seven years and have watched him grow from a curious student into a thoughtful young engineer.',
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

aimcOut.idle();

/* stands */
let phase = 0;
const standCanvases = [...document.querySelectorAll('.stand canvas')];
const quoteEls = [...document.querySelectorAll('.stand .quote')];

function paintStands() {
  standCanvases.forEach((c, i) => drawStand(c, i, phase));
  phase += 0.02;
  requestAnimationFrame(paintStands);
}
requestAnimationFrame(paintStands);

/* one static excerpt per person: no rotation, no swap, nothing to reflow.
   The excerpt block is measured once and the tallest height is reserved on
   all three cards, so the row cannot move at any width. */
quoteEls.forEach((el, i) => { el.textContent = MENTORS[i].excerpt; });
const credEls = [...document.querySelectorAll('.stand .cred')];
let quoteResizeT = 0;
function reserveQuoteHeight() {
  [credEls, quoteEls].forEach((group) => {
    group.forEach((el) => { el.style.minHeight = '0px'; });
    const tallest = group.reduce((m, el) => Math.max(m, el.offsetHeight), 0);
    group.forEach((el) => { el.style.minHeight = tallest + 'px'; });
  });
}
reserveQuoteHeight();
document.fonts?.ready.then(reserveQuoteHeight);
addEventListener('resize', () => {
  clearTimeout(quoteResizeT);
  quoteResizeT = setTimeout(reserveQuoteHeight, 120);
});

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
const menuBtn = document.getElementById('menu-btn');

function menuClose(refocus) {
  if (menu.hidden) return;
  menu.hidden = true;
  if (refocus) menuBtn.focus();
}

menuBtn.addEventListener('click', () => {
  if (menu.hidden) menu.hidden = false;
  else menuClose(false);
});

menu.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => { menuClose(false); }),
);

/* A press anywhere outside the panel closes it. The press is not intercepted, so it still does
   whatever it would have done: the dismissal costs nothing and never needs a second press. */
document.addEventListener('pointerdown', (e) => {
  if (menu.hidden) return;
  if (menu.contains(e.target) || menuBtn.contains(e.target)) return;
  menuClose(false);
}, { passive: true });

/* Scrolling closes it: a wheel, a finger drag, or the momentum that carries on after the finger
   lifts, which arrives as further scroll events rather than as a touch. Scrolling the panel
   itself is not a dismissal, so events that start inside it are ignored. */
let menuLastY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (menu.hidden) { menuLastY = y; return; }
  if (y !== menuLastY) { menuLastY = y; menuClose(false); }
}, { passive: true });
window.addEventListener('wheel', (e) => {
  if (menu.hidden || menu.contains(e.target)) return;
  menuClose(false);
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  if (menu.hidden || menu.contains(e.target)) return;
  menuClose(false);
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); menuClose(true); }
});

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
