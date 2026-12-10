# portfolio

A 3-D world of the projects on my CV: the battery lab at Pravaig, the CC
companion robot at Machani Robotics, a SLAM survey drone, the memristor board
from my research at RV University, and the schools before them.

It opens on a card, not on a street. Click the card and it drops you at one of
the seven worlds at random. Drag to look around, tap a ring to open what is
there.

- Static build. `index.html`, `main.js`, `main.css`, the fonts in `assets/`, the
  share card `og.png` and the icons. No server, no tracking.
- Everything factual on the page comes from my CV and my project notes. The
  models are stylised, not CAD.
- Contact: anshulkrishnaswamy100@gmail.com

Served with GitHub Pages.

## Rebuilding

`main.js` and `main.css` come from the site build. Copy them in, then:

1. Rewrite the font and image URLs in `main.css` from the build host's absolute
   `.../assets/<name>` form to `./assets/<name>`, and download any file in
   `assets/` that is not there yet.
2. Regenerate the page:

       node build-index.mjs --v=<stamp>

   That writes `index.html` from `../site/src/content/site.json` plus the
   station and hotspot data in `../site/src/world/data.ts` and the two letters in
   `letters.ts`. It produces the head (title, description, canonical, the
   `og:` and `twitter:` tags, the icons), the hidden semantic document that
   carries the same facts for crawlers and screen readers, and the `?v=` stamp on
   the stylesheet and script so a reload cannot serve the previous build from
   cache.

Do not copy the build's own `index.html` over this one. It is the file host's
viewer harness: it patches `window.fetch` and expects its own asset manifest, and
on a plain static host it renders a blank white page.

## Share card and icons

    python3 og/build-og.py

Draws `og.png` (1200x630) from the design rather than a screenshot, using the
site's own Aime and GT America, converted from the `assets/` woff2 files on the
first run. The icons are the hairline ring and glint, in `favicon.svg`,
`favicon-32.png`, `apple-touch-icon.png` and `icon-512.png`.
