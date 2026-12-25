# portfolio

The work on my CV, drawn: the memristor crossbar from my research at RV University,
the 600 V pack and the CFRP tank from the battery and launch work, the companion
robot at Machani Robotics, and the single-aircraft SLAM survey.

It opens on a card, not on a menu: name and degree on an empty screen, and the
sections begin after the first scroll.

- Static build. `index.html`, `style.css`, `app.js`, `sections.js`, `dust.js`, the
  fonts and the photographs in `assets/`, the share card `og.png` and the icons.
  No server, no tracking, no framework.
- Everything factual on the page comes from my CV and my project notes. Drawings
  are stylised, not CAD, and any figure shaped from physics rather than from a
  logged run is labelled as a mock-up or as representative on its own caption bar.
- Contact: anshulkrishnaswamy100@gmail.com

Served with GitHub Pages.

## How it is built

`style.css` holds the design system in one `:root` block: the hue, the colour
ramp, the one concrete material (`--slab`, `--slab-scrim`), the type scale, the
space scale, the durations and easings, the shadows and the focus ring. Nothing
below that block invents a colour, a duration or a shadow of its own, so a change
lands on the whole page at once. If a value is needed twice, it becomes a token.

`sections.js` draws the plates and the plots on canvas and in SVG; `app.js` owns
the page shell (menu, letter overlay, referrals, the loading handoff) and the
hero's black surface; `dust.js` is the particle field the project titles and the
footer links gather into shape.

The hero is a real photograph held under a polished black surface and revealed
only where the pointer has been. The surface is a mask, not a gradient: each
pointer sample lays a soft dab into an off-screen mask at a third of the canvas
resolution, and the mask closes slowly, so the trail keeps its edge and its
falloff. It is pointer-driven and never scroll-driven. The photograph is a swap
(`?skin=earth|sun|rocket`, default earth) so the concealed frame can change
without touching the surface.

Two rules the code keeps:

- The background is one fixed photograph. Nothing is parallaxed against scroll.
- No animation runs off screen: each drawing starts when it is in view and gives
  its frame budget back when it leaves.

## Rebuilding

1. Edit `style.css`, `app.js` or `sections.js` in place.
2. Run `./bump-cache.sh`. It rewrites the `?v=` content-hash tokens on the
   stylesheet and both scripts in `index.html`, so GitHub Pages cannot serve the
   previous build from cache for ten minutes after a push. Commit `index.html`
   with them.
3. `python3 og/build-og.py` redraws `og.png` (1200x630) from the design rather
   than a screenshot, using the site's own Aime and GT America, converted from
   the `assets/` woff2 files on the first run (needs `fonttools` and `brotli`).
   The meta tags point at `og-<hash>.png`; copy the new `og.png` to that name and
   update the tags.

The icons are the hairline ring and glint, in `favicon.svg`, `favicon-32.png`,
`apple-touch-icon.png` and `icon-512.png`.
