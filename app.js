/* A scrollable technical document, drawn rather than laid out.
   Space and industrial: real nebula colour in the sky, ink on black below it. */

const INK = '#e9ecf2';
/* Drawing ink. Everything drawn sits a stop brighter than the value it asks
   for, so line work reads as ink on black rather than as a ghost: the faintest
   grid tick stays quiet, a structural line is unmistakably a line. One curve
   for the whole document keeps the hierarchy the drawings were drawn with. */
const ink = (a) => Math.min(0.92, +(a * 1.5 + 0.045).toFixed(3));
const hair = (a) => `rgba(233,236,242,${ink(a)})`;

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

/* ------------------------------------------------------------------ loading */
/* Skeleton handoff. The sky is a photograph: until it has decoded the field is a
   flat tone, and the photograph is then revealed underneath it. Nothing swaps. */
(function handoff() {
  const html = document.documentElement;
  let done = false;
  const reveal = () => { if (done) return; done = true; html.classList.add('has-stars'); };
  const star = new Image();
  star.addEventListener('load', reveal, { once: true });
  star.addEventListener('error', reveal, { once: true });
  star.src = './assets/stars.jpg';
  if (star.complete) reveal();
  // a decode that never lands must not leave the field dark
  setTimeout(reveal, 1200);
})();

/* The drawings fade up as one group with the surfaces they sit on once the
   document and its fonts are in: the canvas never pops in over a bare slab. */
(function ready() {
  const html = document.documentElement;
  let done = false;
  const mark = () => {
    if (done) return;
    done = true;
    requestAnimationFrame(() => html.classList.add('is-ready'));
  };
  if (document.readyState === 'complete') mark();
  else addEventListener('load', mark, { once: true });
  setTimeout(mark, 3000);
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
    /* the plate is drawn in its own units, but the buffer is device pixels: a
       400-unit drawing stretched across a 350 pt box on a 2x or 3x screen was
       being resampled up, and a schematic that is resampled up reads soft no
       matter how bright the ink is. Cap at 1.5, not 2: on the throttled phone
       profile a 2x buffer across all the plates costs the drag its sixty and
       settles at thirty, and the drag is the thing the phone is here for. At
       1.5 the strokes are clean and the drag still holds its frame. */
    const d = Math.min(1.5, Math.max(1, Math.round((window.devicePixelRatio || 1) * 10) / 10));
    const bw = Math.round(v.W * d), bh = Math.round(v.H * d);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    canvas.style.aspectRatio = v.W + ' / ' + v.H;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, v.W, v.H);
    try {
      v.draw(ctx, v.W, v.H);
    } catch (err) {
      ctx.fillStyle = INK;
      ctx.font = '500 13px "GT America", system-ui, sans-serif';
      ctx.fillText('This drawing could not be made on this device: ' + err.message, 16, 26);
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
    cred: 'Research guide · Staff Applied Research Scientist in AI, Xero Inc. · BS Electrical Engineering, MIT; MS, PhD Astronomy.',
    excerpt: 'His motivating premise was right, and it is the premise that matters for systems research generally: data movement, not arithmetic, dominates the energy budget of modern inference.',
  },
  {
    id: 'arjun',
    name: 'Arjun Bose',
    cred: 'Manager, battery lab · Lead Battery Testing & Validation Engineer, Pravaig Energy · B.Tech Mechanical, EGMP IIM Bangalore.',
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
    sig: 'Srinivas Katta · BA LLB, NLSIU',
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
    sig: 'Srikar Srinath · BS Electrical Engineering, MIT · BS Molecular Biology · MS, PhD Astronomy',
  },
  arjun: {
    name: 'Arjun Bose',
    role: 'Lead Battery Testing & Validation Engineer, Pravaig Energy',
    paras: [
      'In complex systems engineering, what separates a competent technician from a true innovator is the capacity for multi-headed systems thinking. It is the ability to simultaneously hold electrical, thermal, mechanical, and software constraints in your head, recognizing that pushing a boundary in one domain instantly disrupts the others. As the lead engineer of the battery testing lab at Pravaig, I look for this specific trait\u2014grounded heavily in fundamental principle-based thinking\u2014in every engineer. In Anshul, I saw it in action. I was his immediate manager during his tenure, and write to strongly endorse his aptitude.',
      'Many young engineers arrive with a theoretical enthusiasm for EV powertrains, but freeze when asked to bridge the gap between textbook electrochemistry and the physical reality of a live pack. Anshul does not have that problem; he thrives in the grind of experimentation. During his time in the lab, he worked across a massive operational envelope, validating packs for 2-wheelers, 4-wheelers, grid-scale inverters, and high-performance drones. This required him to fluidly navigate the constraints of both LFP and NMC chemistries, adapting to the vastly different thermal and packaging requirements of cylindrical versus prismatic cells, and evaluating enclosures ranging from standard Aluminium to lightweight Carbon Fiber. A defining example of his capability was his work on a 600V battery pack designed specifically for a UAV glider with Vertical Take-Off and Landing (VTOL). Designing and validating a pack for VTOL requires accommodating brutal, high-discharge operational loads where the margin for thermal runaway is practically zero. Anshul took the initiative to write the custom scripts for the Charge/Discharge Cycle (CDC) testing. Evaluating his work required strict adherence to rigorous ISA and SAE frameworks. When a test profile failed or a thermal boundary was approached, he didn\u2019t simply log the error and wait for instructions. He possesses a relentless drive to push past barriers. I frequently found him in the lab late into the night, iterating on his scripts, refining the test parameters, and running the cycles again until the data aligned with the physical reality of the hardware.',
      'Beyond raw cell testing, Anshul possesses a deep passion and tangible skill for the brains of the system. He is highly adept at getting into the weeds of Battery Management Systems, whether he is navigating the complexities of OrionBMS or customizing open-source foxBMS firmware. He understands that software must perfectly map to the physical limits of the chemistry, and he approaches BMS tuning with the same rigorous, first-principles mindset he applies to hardware testing. Where his ambition occasionally outpaces him is his desire to solve every system variable at once\u2014a natural byproduct of his multi-headed approach to problems. However, this is exactly what experience building real products solves. He has the temperament to take feedback perfectly, the willingness to start over when a line of attack is dead, and the grit to work incredibly hard. Anshul is a rare talent who isn\u2019t afraid to get his hands dirty to prove his ideas. He would be a distinct asset to your program.',
    ],
    sig: 'Arjun Bose · B.Tech Mechanical Engineering · EGMP, IIM Bangalore',
  },
};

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

/* one static excerpt per person: no rotation, no swap, nothing to reflow.
   The excerpt block is measured once and the tallest height is reserved on
   all three cards, so the row cannot move at any width. */
const quoteEls = [...document.querySelectorAll('.stand .quote')];
quoteEls.forEach((el, i) => { el.textContent = MENTORS[i].excerpt; });
const credEls = [...document.querySelectorAll('.stand .cred')];
let quoteResizeT = 0;
function reserveQuoteHeight() {
  /* the reserve exists to line the cards up side by side; once they stack there
     is nothing to line up, so the space goes back to the text */
  if (window.innerWidth <= 900) {
    [credEls, quoteEls].forEach((group) => group.forEach((el) => { el.style.minHeight = '0px'; }));
    return;
  }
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

/* letter modal: the scrim and the card fade as one group, and focus goes in and
   comes back out, so the overlay is never a keyboard dead end */
const modal = document.getElementById('letter');
const modalBody = modal.querySelector('.letter-card');
const modalClose = document.getElementById('letter-close');
const standLetter = { 0: 'srikar', 1: 'arjun', 2: 'srini' };
let letterReturn = null;

function letterOpen(i, from) {
  const L = LETTERS[standLetter[i]];
  modalBody.innerHTML = `<h3>${L.name}</h3><p class="role">${L.role}</p>${L.paras
    .map((p) => `<p>${p}</p>`)
    .join('')}<p class="sig">${L.sig}</p>`;
  letterReturn = from || document.activeElement;
  modal.inert = false;
  document.documentElement.classList.add('is-letter');
  modal.classList.add('is-open');
  modalBody.scrollTop = 0;
  letterEdges();
  modalClose.focus();
}

/* the card fades at whichever edge still has text behind it, so a letter that
   runs past the card reads as continuing rather than as cut off */
function letterEdges() {
  const max = modalBody.scrollHeight - modalBody.clientHeight;
  modalBody.classList.toggle('at-top', modalBody.scrollTop <= 2);
  modalBody.classList.toggle('at-end', max <= 2 || modalBody.scrollTop >= max - 2);
}
modalBody.addEventListener('scroll', letterEdges, { passive: true });

function letterClose() {
  if (!modal.classList.contains('is-open')) return;
  modal.classList.remove('is-open');
  document.documentElement.classList.remove('is-letter');
  const back = letterReturn;
  letterReturn = null;
  modal.inert = true;
  if (back && back.focus) back.focus();
}

document.querySelectorAll('.stand').forEach((card, i) => {
  card.addEventListener('click', () => letterOpen(i, card));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); letterOpen(i, card); }
  });
});
modalClose.addEventListener('click', letterClose);
modal.addEventListener('click', (e) => { if (e.target === modal) letterClose(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') letterClose(); });

/* menu */
const menu = document.getElementById('menu');
const menuBtn = document.getElementById('menu-btn');
const menuPill = menu.querySelector('.menu-pill');
const menuItems = [...menu.querySelectorAll('a')];

/* origin aware: the panel grows out of the icon that opened it */
function menuOrigin() {
  const b = menuBtn.getBoundingClientRect();
  menu.style.setProperty('--menu-ox', Math.round(b.left + b.width / 2 - menu.offsetLeft) + 'px');
  menu.style.setProperty('--menu-oy', Math.round(b.top + b.height / 2 - menu.offsetTop) + 'px');
}

function menuOpen() {
  menuOrigin();
  menu.inert = false;
  menu.classList.add('is-open');
  menuBtn.setAttribute('aria-expanded', 'true');
}

function menuClose(refocus) {
  if (!menu.classList.contains('is-open')) return;
  menu.classList.remove('is-open');
  menuBtn.setAttribute('aria-expanded', 'false');
  menu.inert = true;
  menuPill.classList.remove('is-on');
  menuPill.dataset.top = '';
  menuPill.dataset.h = '';
  if (refocus) menuBtn.focus();
}

/* tap pill glide: the leading edge reaches the new item first and the trailing
   edge catches up once the front has landed */
let pillTimer = 0;
function pillTo(item) {
  if (!item) { menuPill.classList.remove('is-on'); return; }
  const top = item.offsetTop;
  const h = item.offsetHeight;
  if (!menuPill.classList.contains('is-on')) {
    menuPill.style.transition = 'opacity 180ms ease';
    menuPill.style.top = top + 'px';
    menuPill.style.height = h + 'px';
    menuPill.dataset.top = top;
    menuPill.dataset.h = h;
    menuPill.classList.add('is-on');
    return;
  }
  const prevTop = Number(menuPill.dataset.top || top);
  const prevH = Number(menuPill.dataset.h || h);
  menuPill.dataset.top = top;
  menuPill.dataset.h = h;
  if (prevTop === top && prevH === h) return;
  clearTimeout(pillTimer);
  const from = Math.min(prevTop, top);
  const to = Math.max(prevTop + prevH, top + h);
  menuPill.style.transition = 'top 110ms cubic-bezier(0.22,0.61,0.36,1), height 110ms cubic-bezier(0.22,0.61,0.36,1), opacity 180ms ease';
  menuPill.style.top = from + 'px';
  menuPill.style.height = (to - from) + 'px';
  pillTimer = setTimeout(() => {
    menuPill.style.transition = 'top 240ms cubic-bezier(0.22,0.61,0.36,1), height 240ms cubic-bezier(0.22,0.61,0.36,1), opacity 180ms ease';
    menuPill.style.top = top + 'px';
    menuPill.style.height = h + 'px';
  }, 110);
}

menuItems.forEach((a) => {
  a.addEventListener('pointerenter', () => pillTo(a));
  a.addEventListener('focus', () => pillTo(a));
});
menu.addEventListener('pointerleave', () => pillTo(null));

menuBtn.addEventListener('click', () => {
  if (menu.classList.contains('is-open')) menuClose(false);
  else menuOpen();
});

menuItems.forEach((a) => a.addEventListener('click', () => menuClose(false)));

/* A press anywhere outside the panel closes it. The press is not intercepted, so it still does
   whatever it would have done: the dismissal costs nothing and never needs a second press. */
document.addEventListener('pointerdown', (e) => {
  if (!menu.classList.contains('is-open')) return;
  if (menu.contains(e.target) || menuBtn.contains(e.target)) return;
  menuClose(false);
}, { passive: true });

/* Scrolling closes it: a wheel, a finger drag, or the momentum that carries on after the finger
   lifts, which arrives as further scroll events rather than as a touch. Scrolling the panel
   itself is not a dismissal, so events that start inside it are ignored. */
let menuLastY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (!menu.classList.contains('is-open')) { menuLastY = y; return; }
  if (y !== menuLastY) { menuLastY = y; menuClose(false); }
}, { passive: true });
window.addEventListener('wheel', (e) => {
  if (!menu.classList.contains('is-open') || menu.contains(e.target)) return;
  menuClose(false);
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  if (!menu.classList.contains('is-open') || menu.contains(e.target)) return;
  menuClose(false);
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.classList.contains('is-open')) { e.preventDefault(); menuClose(true); }
});

/* background is a single fixed image; nothing moves with scroll. The one thing
   that follows the scroll position is the scrim under the fixed menu icon: it
   is there so a line of type never passes under the icon, and it is absent on
   the opening screen, where there is nothing to protect. */
(function scrim() {
  const root = document.documentElement;
  let on = false;
  const read = () => {
    const want = window.scrollY > 120;
    if (want !== on) { on = want; root.classList.toggle('is-scrolled', want); }
  };
  read();
  window.addEventListener('scroll', read, { passive: true });
})();

/* the opening screen leaves rather than being clipped: as it goes, the name and
   the degree block dissolve, so no orphan line of type is left sitting against
   the top edge while the first project is being read. */
(function heroOut() {
  const hero = document.querySelector('.hero');
  const wrap = hero && hero.querySelector('.wrap');
  if (!wrap) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let h = 0, last = -1;
  const measure = () => { h = hero.offsetHeight; };
  measure();
  window.addEventListener('resize', measure, { passive: true });
  const read = () => {
    const y = window.scrollY;
    let v = (y > 0 && h) ? Math.min(1, Math.max(0, (y - h * 0.45) / (h * 0.42))) : 0;
    v = Math.round(v * 40) / 40;
    if (v === last) return;
    last = v;
    wrap.style.opacity = String(1 - v);
    wrap.style.transform = (v && !calm.matches) ? `translate3d(0,${(-v * 18).toFixed(1)}px,0)` : '';
  };
  read();
  window.addEventListener('scroll', read, { passive: true });
})();

/* ---------------------------------------------------------------- hero skin */
/* A polished black surface across the first screen that conceals a real
   photograph and gives it up only where the pointer has been: a soft dab that
   widens with the speed of the hand and closes again, like a smudge wiped into
   smoked glass. Pointer driven only, never scroll. It costs nothing at rest,
   runs a frame loop only while a smudge is open, and stands down completely
   under reduced motion. */
(function heroSkin() {
  const canvas = document.getElementById('hero-skin');
  if (!canvas) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  /* The surface is the graded photograph multiplied by a brush mask, and the mask
     fades everywhere, every frame. Done on the CPU that multiply is a full-plate
     recomposite per frame: measured on a 6x throttled phone, half the frames of a
     live stroke ran over 33 ms. Chrome cannot take a live canvas as a CSS mask
     (mask-image wants an image URL, and re-encoding one per frame costs more than
     the composite it saves), so the multiply goes to the GPU: one texture upload
     the size of the mask, one quad, per frame. The mask itself stays on a small
     2D canvas, where the fade and the dabs are cheap. */
  const GL_OPTS = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'low-power' };
  const gl = canvas.getContext('webgl', GL_OPTS) || canvas.getContext('experimental-webgl', GL_OPTS);
  const ctx = gl ? null : canvas.getContext('2d');
  const mask = document.createElement('canvas');
  const mctx = mask.getContext('2d');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  /* the mask runs at a fraction of the canvas: the brush is soft, so its own
     resolution never shows, and a phone pays a fifth of the fill cost */
  const MS = fine ? 0.34 : 0.2;
  const CLOSE = fine ? 0.05 : 0.07;
  const WEIGHT = 0.96;              /* the photograph's weight inside the surface */
  let W = 0, H = 0, dpr = 1, photo = null, raf = 0, life = 0, last = null, visible = true;
  let target = null, sm = null;
  let prog = null, photoTex = null, maskTex = null, uni = null, maskAlloc = false;
  /* the fallback keeps the proven path: a dirty box that accumulates over the
     stroke, so the canvas stays in step with a mask that fades everywhere */
  const scratch = document.createElement('canvas');
  const sctx = scratch.getContext('2d');
  let dirty = null;
  const alt = !fine;
  let odd = 0;
  function markDirty(x, y, r) {
    const x0 = x - r, y0 = y - r, x1 = x + r, y1 = y + r;
    if (!dirty) dirty = { x0, y0, x1, y1 };
    else {
      if (x0 < dirty.x0) dirty.x0 = x0;
      if (y0 < dirty.y0) dirty.y0 = y0;
      if (x1 > dirty.x1) dirty.x1 = x1;
      if (y1 > dirty.y1) dirty.y1 = y1;
    }
  }

  function initGL() {
    const vs = 'attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }';
    const fs = 'precision mediump float; varying vec2 v; uniform sampler2D photo; uniform sampler2D msk; uniform float k;'
      + ' void main() { vec4 ph = texture2D(photo, v); float a = texture2D(msk, v).a * k; gl_FragColor = vec4(ph.rgb * a, a); }';
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, v);
    gl.attachShader(prog, f);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uni = { photo: gl.getUniformLocation(prog, 'photo'), msk: gl.getUniformLocation(prog, 'msk'), k: gl.getUniformLocation(prog, 'k') };
    gl.uniform1i(uni.photo, 0);
    gl.uniform1i(uni.msk, 1);
    gl.uniform1f(uni.k, WEIGHT);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    const tex = (unit) => {
      const t = gl.createTexture();
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    photoTex = tex(gl.TEXTURE0);
    maskTex = tex(gl.TEXTURE1);
    return true;
  }

  const glReady = !!gl && initGL();

  function fit() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    dpr = Math.min(window.devicePixelRatio || 1, fine ? 1.5 : 1);
    W = Math.round(r.width); H = Math.round(r.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    mask.width = Math.max(1, Math.round(W * MS));
    mask.height = Math.max(1, Math.round(H * MS));
    maskAlloc = false;
    if (glReady) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    return true;
  }

  function prepare(img) {
    if (!canvas.width) return;
    const off = document.createElement('canvas');
    off.width = canvas.width; off.height = canvas.height;
    const o = off.getContext('2d');
    const s = Math.max(off.width / img.width, off.height / img.height);
    const w = img.width * s, h = img.height * s;
    o.drawImage(img, (off.width - w) / 2, (off.height - h) * 0.42, w, h);
    o.globalCompositeOperation = 'source-atop';
    /* held back to a ghost, and sunk toward the bottom, where the name sits:
       the photograph may never be the brightest thing behind the type */
    o.fillStyle = 'rgba(4,5,10,0.26)';
    o.fillRect(0, 0, off.width, off.height);
    const g = o.createLinearGradient(0, off.height * 0.40, 0, off.height);
    g.addColorStop(0, 'rgba(4,5,10,0)');
    g.addColorStop(0.72, 'rgba(4,5,10,0.62)');
    g.addColorStop(1, 'rgba(4,5,10,0.94)');
    o.fillStyle = g;
    o.fillRect(0, 0, off.width, off.height);
    photo = off;
    if (glReady) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, photoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
    }
  }

  /* the brush is built once and blitted: a radial gradient per dab is a
     gradient object and a fill every time the hand moves */
  const brush = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const b = c.getContext('2d');
    const g = b.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.58)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    b.fillStyle = g;
    b.beginPath();
    b.arc(64, 64, 64, 0, Math.PI * 2);
    b.fill();
    return c;
  })();

  function dab(x, y, r) {
    const mx = x * MS, my = y * MS, mr = Math.max(6, r * MS);
    mctx.drawImage(brush, mx - mr, my - mr, mr * 2, mr * 2);
  }

  function draw() {
    if (!photo) return;
    if (glReady) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      if (maskAlloc) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask);
      else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask); maskAlloc = true; }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }
  }

  function clear() {
    if (glReady) gl.clear(gl.COLOR_BUFFER_BIT);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function frame(now) {
    raf = 0;
    if (!photo || !visible) return;
    /* the pointer is followed, not obeyed: the brush position eases toward the
       last raw sample, and the dabs are laid along that eased path at a fixed
       spacing. A mouse that reports at 1000 Hz and one at 60 Hz now leave the
       same stroke, and nothing jumps when the pointer stops. */
    if (target) {
      const dt = last ? Math.min(64, now - last.t) : 16;
      const k = 1 - Math.pow(1 - 0.34, dt / 16.7);
      if (!sm) sm = { x: target.x, y: target.y };
      const px = sm.x, py = sm.y;
      sm.x += (target.x - sm.x) * k;
      sm.y += (target.y - sm.y) * k;
      const d = Math.hypot(sm.x - px, sm.y - py);
      const sp = d / Math.max(1, dt);
      const r = Math.min(fine ? 190 : 150, (fine ? 66 : 54) + sp * (fine ? 240 : 190) * 16.7);
      if (d > 0.6) {
        const steps = Math.min(6, Math.max(1, Math.round(d / Math.max(6, r * 0.4))));
        for (let i = 1; i <= steps; i++) {
          const dx2 = px + (sm.x - px) * (i / steps), dy2 = py + (sm.y - py) * (i / steps);
          dab(dx2, dy2, r);
          if (!glReady) markDirty(dx2, dy2, r * 1.05);
        }
      }
      last = { t: now };
    }
    mctx.globalCompositeOperation = 'destination-out';
    mctx.fillStyle = 'rgba(0,0,0,' + CLOSE + ')';
    mctx.fillRect(0, 0, mask.width, mask.height);
    mctx.globalCompositeOperation = 'source-over';

    if (glReady) draw();
    else {
      odd ^= 1;
      if (dirty && (!alt || odd)) {
        const dx = Math.max(0, Math.floor(dirty.x0)), dy = Math.max(0, Math.floor(dirty.y0));
        const dw = Math.min(W, Math.ceil(dirty.x1)) - dx, dh = Math.min(H, Math.ceil(dirty.y1)) - dy;
        if (dw > 0 && dh > 0) {
          const wide = dw >= W * 0.62 && dh >= H * 0.62;
          if (wide) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            /* 'copy' replaces what is under the blit, so the clear is folded into it */
            ctx.globalCompositeOperation = 'copy';
            ctx.globalAlpha = 0.96;
            ctx.drawImage(photo, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalCompositeOperation = 'destination-in';
            ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
            ctx.globalCompositeOperation = 'source-over';
          } else {
            const pw = Math.round(dw * dpr), ph = Math.round(dh * dpr);
            if (scratch.width < pw || scratch.height < ph) {
              scratch.width = Math.max(scratch.width, pw);
              scratch.height = Math.max(scratch.height, ph);
            }
            sctx.setTransform(1, 0, 0, 1, 0, 0);
            sctx.clearRect(0, 0, scratch.width, scratch.height);
            sctx.globalCompositeOperation = 'source-over';
            sctx.globalAlpha = 0.96;
            sctx.drawImage(photo, dx * dpr, dy * dpr, pw, ph, 0, 0, pw, ph);
            sctx.globalAlpha = 1;
            sctx.globalCompositeOperation = 'destination-in';
            sctx.drawImage(mask, dx * MS, dy * MS, dw * MS, dh * MS, 0, 0, pw, ph);
            sctx.globalCompositeOperation = 'source-over';
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(dx * dpr, dy * dpr, pw, ph);
            ctx.drawImage(scratch, 0, 0, pw, ph, dx * dpr, dy * dpr, pw, ph);
          }
        }
      }


    }

    life -= 1;
    if (life > 0) raf = requestAnimationFrame(frame);
    else { clear(); dirty = null; }
  }

  const host = canvas.parentElement;
  /* one raw sample per event: the easing and the spacing happen in the frame,
     where they can be counted in time rather than in events */
  const sample = (clientX, clientY) => {
    if (!photo || !visible) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top;
    if (x < -120 || y < -120 || x > rect.width + 120 || y > rect.height + 120) return;
    target = { x, y };
    life = fine ? 88 : 64;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  host.addEventListener('pointermove', (e) => sample(e.clientX, e.clientY), { passive: true });
  /* a finger is a pointer too, but the browser withholds pointer events while it
     decides whether a gesture is a scroll, so on a phone the surface never came up.
     The touch stream is passive: the page scrolls under the hand as it always did,
     and the surface opens where the finger has been. */
  const touch = (e) => { const t = e.touches && e.touches[0]; if (t) sample(t.clientX, t.clientY); };
  host.addEventListener('touchstart', touch, { passive: true });
  host.addEventListener('touchmove', touch, { passive: true });
  const release = () => { target = null; sm = null; last = null; };
  host.addEventListener('pointerleave', release, { passive: true });
  host.addEventListener('pointerup', release, { passive: true });
  host.addEventListener('pointercancel', release, { passive: true });
  host.addEventListener('touchend', release, { passive: true });
  host.addEventListener('touchcancel', release, { passive: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; }, { threshold: 0 }).observe(canvas);
  }
  let source = null;
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (fit() && source) prepare(source); }, 180);
  });
  /* a lost context is not a broken page: the surface simply stops coming up */
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (raf) { cancelAnimationFrame(raf); raf = 0; } }, false);
  /* the concealed photograph is a swap, not a fixture: one real NASA frame
     per option, each public domain, each credited in assets/CREDITS.md. The
     surface, the falloff and the cost are identical whichever is chosen. */
  /* a phone composites this surface at one device pixel per CSS pixel, so the full
     frame carries four times the pixels it can ever show. The smaller encode is the
     same picture, same grade, at the size it is drawn, and it is a quarter of the
     bytes on a connection where the whole page is under a megabyte. */
  const SKINS = {
    rocket: fine ? './assets/hero-rocket.jpg' : './assets/hero-rocket-800.jpg',
    sun: './assets/hero-sun.jpg',
    earth: './assets/hero-earth.jpg',
  };
  const pick = (new URLSearchParams(location.search).get('skin') || 'rocket').toLowerCase();
  const img = new Image();
  img.decoding = 'async';
  /* a cached frame can land before the canvas has been measured, and then there is
     nothing to paint into: wait for the canvas to have a size rather than lose the
     surface for the rest of the visit */
  img.addEventListener('load', () => {
    source = img;
    if (fit()) { prepare(img); return; }
    if (!('ResizeObserver' in window)) return;
    const ro = new ResizeObserver(() => { if (fit()) { prepare(img); ro.disconnect(); } });
    ro.observe(canvas);
  }, { once: true });
  img.src = SKINS[pick] || SKINS.rocket;
})();

/* One restrained entrance, once per element, on the primary curve. Elements
   are given the class from script, so with scripting off nothing is hidden. */
(function reveal() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
  document.querySelectorAll('section').forEach((section) => {
    const blocks = [...section.querySelectorAll('.epithet, h2, .lede, .plate, .readout, .results, .stands')];
    blocks.forEach((el, i) => {
      el.classList.add('reveal');
      el.style.setProperty('--d', Math.min(i, 3) * 70 + 'ms');
      io.observe(el);
    });
  });
})();

/* Magnetic: the target leans toward the cursor, and the label leans further than
   the surface it sits on. Fine pointers only, and never under reduced motion. */
(function magnet() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const targets = [
    { el: menuBtn, label: menuBtn.querySelector('i'), k: 6, lk: 11 },
    ...[...document.querySelectorAll('.stand')].map((el) => ({ el, label: el.querySelector('h3'), k: 5, lk: 10 })),
  ];
  targets.forEach(({ el, label, k, lk }) => {
    let raf = 0, cx = 0, cy = 0, lx = 0, ly = 0;
    const apply = () => {
      raf = 0;
      el.style.setProperty('--mag-x', cx.toFixed(2) + 'px');
      el.style.setProperty('--mag-y', cy.toFixed(2) + 'px');
      if (label) {
        label.style.setProperty('--mag-label-x', lx.toFixed(2) + 'px');
        label.style.setProperty('--mag-label-y', ly.toFixed(2) + 'px');
      }
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      const ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      cx = nx * k; cy = ny * k; lx = nx * lk; ly = ny * lk;
      queue();
    }, { passive: true });
    const reset = () => { cx = 0; cy = 0; lx = 0; ly = 0; queue(); };
    el.addEventListener('pointerleave', reset, { passive: true });
    el.addEventListener('blur', reset);
  });
})();

/* Velocity tilt: the card swings with how fast the pointer is actually moving,
   not with where it happens to be, and settles back to flat when it stops. */
(function tilt() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('.stand').forEach((card) => {
    let last = null, raf = 0, vx = 0, vy = 0;
    const settle = () => {
      vx *= 0.86; vy *= 0.86;
      if (Math.abs(vx) < 0.02 && Math.abs(vy) < 0.02) {
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
        raf = 0;
        return;
      }
      const tx = Math.max(-1.6, Math.min(1.6, -vy));
      const ty = Math.max(-1.6, Math.min(1.6, vx));
      card.style.setProperty('--tilt-x', tx.toFixed(2) + 'deg');
      card.style.setProperty('--tilt-y', ty.toFixed(2) + 'deg');
      raf = requestAnimationFrame(settle);
    };
    card.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (last) {
        const dt = Math.max(8, now - last.t);
        vx = ((e.clientX - last.x) / dt) * 30;
        vy = ((e.clientY - last.y) / dt) * 30;
      }
      last = { x: e.clientX, y: e.clientY, t: now };
      if (!raf) raf = requestAnimationFrame(settle);
    }, { passive: true });
    card.addEventListener('pointerleave', () => {
      last = null; vx = 0; vy = 0;
      if (!raf) raf = requestAnimationFrame(settle);
    }, { passive: true });
  });
})();

/* Tactile feedback where the platform exposes it. iOS Safari does not give a
   web page the Vibration API at all, so there the press is carried by scale. */
(function haptics() {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const targets = 'h2 a.title-link, .menu-btn, .stand, .plate canvas';
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest(targets)) navigator.vibrate(6);
  }, { passive: true });
})();
