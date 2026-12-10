#!/usr/bin/env node
/**
 * Build index.html for the static host.
 *
 * One source of facts: src/content/site.json plus the station and hotspot data
 * the app itself renders (src/world/data.ts, src/world/letters.ts). The head,
 * the share card tags and the hidden semantic document underneath the canvas are
 * all generated from those, so nothing can drift from what the canvas shows.
 *
 * Run from the pages root after refreshing main.js/main.css:
 *
 *     node build-index.mjs --v=<build stamp>
 *
 * The File build's own index.html is the host's viewer harness and renders a
 * blank page here, which is why this file exists at all.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const SITE = join(here, '..', 'site');
const argV = process.argv.find((a) => a.startsWith('--v='));
const V = argV ? argV.slice(4) : String(Date.now());

const read = (p) => readFileSync(p, 'utf8');

/** Pull one `export const NAME ... = [ ... ];` array literal out of a TS file. */
function arrayLiteral(src, name) {
    const at = src.indexOf(`export const ${name}`);
    if (at < 0) throw new Error(`no ${name} in source`);
    const eq = src.indexOf('=', at);
    const open = src.indexOf('[', eq);
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        const c = src[i];
        if (c === '[') depth++;
        else if (c === ']') {
            depth--;
            if (depth === 0) return src.slice(open, i + 1);
        }
    }
    throw new Error(`unbalanced ${name}`);
}

/** Evaluate literals that reference the app's own imports, in one scope. */
function evaluate(bindings, names) {
    const head = Object.entries(bindings)
        .map(([k, v]) => `const ${k} = ${v};`)
        .join('\n');
    const body = `${head}\nreturn {${names.join(',')}};`;
    return new Function(body)();
}

const content = JSON.parse(read(join(SITE, 'src/content/site.json')));
const dataSrc = read(join(SITE, 'src/world/data.ts'));
const lettersSrc = read(join(SITE, 'src/world/letters.ts'));

/** Quote constants the hotspot data refers to. */
function objectLiteral(src, name) {
    const at = src.indexOf(`const ${name}`);
    if (at < 0) return null;
    const eq = src.indexOf('=', at);
    const open = src.indexOf('{', eq);
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') {
            depth--;
            if (depth === 0) return src.slice(open, i + 1);
        }
    }
    return null;
}
const quotes = {};
for (const m of dataSrc.matchAll(/const (Q_[A-Z0-9_]+)/g)) {
    const lit = objectLiteral(dataSrc, m[1]);
    if (lit) quotes[m[1]] = lit;
}

const { STATIONS, HOTSPOTS } = evaluate(
    {
        CONTENT: JSON.stringify(content),
        LETTER_SRIKAR: JSON.stringify({ who: 'Srikar Srinath', paragraphs: [] }),
        LETTER_ARJUN: JSON.stringify({ who: 'Arjun Bose', paragraphs: [] }),
        beforeUrl: '""',
        afterUrl: '""',
        ...quotes,
        STATIONS: arrayLiteral(dataSrc, 'STATIONS'),
        HOTSPOTS: arrayLiteral(dataSrc, 'HOTSPOTS'),
    },
    ['STATIONS', 'HOTSPOTS'],
);

const esc = (s) =>
    String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

/** The letters, read straight out of letters.ts so the quotes stay verbatim. */
function letter(name) {
    const start = lettersSrc.indexOf(`export const ${name}`);
    const body = lettersSrc.slice(start);
    const paragraphs = [];
    const re = /"((?:[^"\\]|\\.)*)"/g;
    const block = body.slice(0, body.indexOf('signature'));
    let m;
    while ((m = re.exec(block))) paragraphs.push(JSON.parse(`"${m[1]}"`));
    const sigBlock = body.slice(body.indexOf('signature'));
    const sig = [];
    while ((m = re.exec(sigBlock))) sig.push(JSON.parse(`"${m[1]}"`));
    return { paragraphs, signature: sig };
}

const LETTER_TEXT = { srikar: letter('SRIKAR_LETTER'), arjun: letter('ARJUN_LETTER') };

const card = {
    name: content.contact.name,
    degree: 'B.Tech (Hons), Computer Science and Cyber Security',
    school: 'RV University, Bengaluru \u00b7 2023 - 2027',
    place: content.contact.place,
    email: content.contact.email,
    linkedin: content.contact.linkedin,
    github: content.contact.github,
    languages: content.languages.map((l) => l.name).join(', '),
};

const stationSections = STATIONS.filter((s) => s.id !== 'card')
    .map((s) => {
        const mine = HOTSPOTS.filter((h) => h.station === STATIONS.findIndex((x) => x.id === s.id));
        const parts = mine.map((h) => {
            const rows = [`<h3>${esc(h.title)}</h3>`];
            if (h.meta) rows.push(`<p>${esc(h.meta)}</p>`);
            if (h.body) rows.push(`<p>${esc(h.body)}</p>`);
            if (h.bullets) rows.push(`<ul>${h.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`);
            if (h.letter) {
                const key = h.letter.who.startsWith('Srikar') ? 'srikar' : 'arjun';
                const L = LETTER_TEXT[key];
                rows.push(
                    `<blockquote><p>${esc(L.paragraphs[0] || '')}</p></blockquote>`,
                    `<p>Letter of recommendation, ${esc(h.letter.who)}, ${esc(h.letter.role)}.</p>`,
                );
            }
            return rows.join('\n');
        });
        return `<section>
<h2>${esc(s.title)}</h2>
<p>${esc(s.planet)} \u00b7 ${esc(s.kicker)}</p>
<p>${esc(s.line)}</p>
<p>${esc(s.note || '')}</p>
${parts.join('\n')}
</section>`;
    })
    .join('\n');

const also = content.also
    .map((a) => `<li><strong>${esc(a.name)}</strong>, ${esc(a.role)}. ${esc(a.line || '')}</li>`)
    .join('\n');

const certs = content.certifications
    .map((c) => `<li>${esc(c.name)}${c.detail ? `, ${esc(c.detail)}` : ''}</li>`)
    .join('\n');

const hiddenDoc = `<div class="pw-sr-doc">
<h1>${esc(card.name)}</h1>
<p>${esc(card.degree)}. ${esc(card.school)}. ${esc(card.place)}.</p>
<p>Email <a href="mailto:${esc(card.email)}">${esc(card.email)}</a>.
LinkedIn <a href="${esc(card.linkedin)}">${esc(card.linkedin)}</a>.
GitHub <a href="${esc(card.github)}">${esc(card.github)}</a>.</p>
<p>Languages: ${esc(card.languages)}.</p>
${stationSections}
<section>
<h2>Also</h2>
<ul>${also}</ul>
</section>
<section>
<h2>Certifications</h2>
<ul>${certs}</ul>
</section>
</div>`;

const title = `${card.name} \u2014 ${card.degree.split(',')[0]}`;
const description =
    'High-voltage battery work at Pravaig, a companion robot at Machani Robotics, an autonomous mapping drone, ' +
    'memristor in-memory compute research, and the worlds in between.';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#070708">
<link rel="canonical" href="https://anshulkrishnaswamy.github.io/Portfolio/">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${esc(card.name)}">
<meta property="og:title" content="${esc(card.name)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://anshulkrishnaswamy.github.io/Portfolio/">
<meta property="og:image" content="https://anshulkrishnaswamy.github.io/Portfolio/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(card.name)}, ${esc(card.degree)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(card.name)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="https://anshulkrishnaswamy.github.io/Portfolio/og.png">
<link rel="icon" href="./favicon.svg" type="image/svg+xml">
<link rel="icon" href="./favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<link rel="stylesheet" href="./main.css?v=${esc(V)}">
<script>
/* The app is built for a host page that hands it a small router object. On a
   plain static host there is no host, so stand one in. Guarded: if the real one
   is present it is left alone. */
if (!window.instinctFile) {
    window.instinctFile = { initialRoute: '/', route: function () {}, nodes: {} };
}
</script>
<style>
/* The document underneath the canvas: present for crawlers and screen readers,
   out of the way for everyone else. */
.pw-sr-doc {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    clip-path: inset(50%);
    white-space: normal;
    border: 0;
}
</style>
</head>
<body>
${hiddenDoc}
<div id="root"></div>
<noscript>
<p>${esc(card.name)}. ${esc(card.degree)}. ${esc(card.school)}. ${esc(card.place)}.</p>
<p>Email <a href="mailto:${esc(card.email)}">${esc(card.email)}</a>.
LinkedIn <a href="${esc(card.linkedin)}">${esc(card.linkedin)}</a>.
GitHub <a href="${esc(card.github)}">${esc(card.github)}</a>.</p>
</noscript>
<script src="./main.js?v=${esc(V)}"></script>
</body>
</html>
`;

writeFileSync(join(here, 'index.html'), html);
console.log('wrote index.html', html.length, 'bytes; stations', STATIONS.length, 'hotspots', HOTSPOTS.length);
