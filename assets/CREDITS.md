# Asset credits

## assets/concrete-card-1.jpg, concrete-card-2.jpg, concrete-card-3.jpg

Card surface for the referral cards: a board-formed concrete slab, one crop per card so the
formwork joint does not land in the same place three times.

- Source: Poly Haven, "Concrete Slab Wall"
- Asset page: https://polyhaven.com/a/concrete_slab_wall
- Diffuse map downloaded from: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_slab_wall/concrete_slab_wall_diff_1k.jpg
- Photographer and processing credits: as listed on the asset page (https://polyhaven.com/a/concrete_slab_wall)
- Licence: CC0 1.0 Universal (public domain dedication). The asset page states
  "CC0 1.0 Universal - public domain dedication, no attribution required".
  Licence terms: https://polyhaven.com/license and https://creativecommons.org/publicdomain/zero/1.0/
- Attribution: none required. Credit given here for provenance.
- Changes made: each card takes a 250 x 152 pixel window of the 1k diffuse map, so roughly 0.6 m of
  wall spans the card and the material's own features stay at their photographed scale. Each window
  is low-passed to the size it is displayed at (removing the high-frequency pitting that read as
  static on a phone), its tonal spread normalised, cooled slightly toward the site's palette, and
  re-encoded as an 800 px wide JPEG. Displayed under a dark gradient so the quote and the credential
  line stay legible; the credential line measures at or above 4.5:1 on all three cards.

## assets/stars.jpg

Background field: the Hubble deep field, NASA / ESA / STScI.

- Source: Space Telescope Science Institute / NASA-ESA Hubble, public domain.
  The frame is a real deep-field exposure, used whole and unretouched.
- Licence: public domain (NASA/ESA/STScI material is not copyrighted; the
  Hubble deep-field images are released for any use).
- Changes: re-encoded as JPEG, brightness and contrast set so the faintest
  galaxies still read on a phone without the field competing with type. It is
  fixed to the viewport and never moves with scroll.
- This is the one image the footer still names, because it is the whole page's
  background; the surface frame is credited here.

## assets/concrete-slab.jpg

One material for the whole page: the same wall, one crop, one tint, on every surface.

- Source: Poly Haven, "Concrete Slab Wall", https://polyhaven.com/a/concrete_slab_wall
- Licence: CC0 1.0 Universal, public domain dedication, no attribution required
  (https://polyhaven.com/license). Credit given here for provenance.
- The cleanest 250 x 152 pixel window of the 1k diffuse map, found by scanning the map for the
  window with the fewest bright pixels and no formwork joint in frame, low-passed to the size it is
  displayed at, highs clipped about one sigma above the slab's own base so no blotch reads as a
  blemish, normalised to one mean and cooled with one set of channel values. Every panel, readout,
  caption bar and referral card uses this single crop at one scrim, so there is no seam, joint,
  stripe or tone step anywhere on the page.

## assets/hero-rocket.jpg, hero-sun.jpg, hero-earth.jpg

The photograph under the hero's black surface. One of the three is served at a time
(`?skin=rocket|sun|earth`, default `earth`); the surface, the brush and the cost are
identical whichever is chosen, so the swap is a one-line change.

- `hero-earth.jpg` (in use): "The Earth seen from Apollo 17", the Blue Marble frame.
  - Source: Wikimedia Commons, https://commons.wikimedia.org/wiki/File:The_Earth_seen_from_Apollo_17.jpg
  - Author: NASA / Apollo 17 crew (Harrison Schmitt, Ron Evans, Eugene Cernan)
  - Licence: public domain (NASA image, work of the U.S. federal government)
  - Changes: 1920 px copy, centre crop to 1600 x 1000, colour 1.0, brightness 0.95,
    contrast 1.06, JPEG q84. Displayed at a quarter of its brightness under a scrim.
- `hero-sun.jpg`: "The Sun by the Atmospheric Imaging Assembly of NASA's Solar Dynamics
  Observatory, 19 August 2010".
  - Source: https://commons.wikimedia.org/wiki/File:The_Sun_by_the_Atmospheric_Imaging_Assembly_of_NASA%27s_Solar_Dynamics_Observatory_-_20100819.jpg
  - Author: NASA / Goddard Space Flight Center / Solar Dynamics Observatory (AIA, 304 A)
  - Licence: public domain
  - Changes: centre crop to 1600 x 1000, saturation 0.86, brightness 0.90, contrast 1.05.
- `hero-rocket.jpg` (the default skin): Raptor engine test firing at SpaceX's McGregor
  development facility, 25 September 2016. Raptor is the full-flow staged combustion
  engine, which is the reason this frame is the default: it is the engine cycle the
  AIMC and cryogenic sections argue about, burning.
  - Source: https://commons.wikimedia.org/wiki/File:Raptor-test-9-25-2016.jpg
  - Author: Elon Musk / SpaceX
  - Licence: CC0 1.0 Universal (public domain dedication), as stated on the file page.
    No attribution required; credited here and in the footer for provenance.
  - Changes: 1920 px copy, centre crop to 1600 x 1000 with the plume held on the middle
    line, brightness 0.96, contrast 1.08, colour 0.95, JPEG q84.
  - `hero-rocket-800.jpg` is the same frame and grade at 800 x 500, served to touch
    devices, which composite the surface at one device pixel per CSS pixel. It is
    49 KB against 222 KB and draws identically at that density.
  - The NASA alternative, if this frame ever needs replacing: "A person viewing Raptor
    Vacuum", NASA, public domain,
    https://commons.wikimedia.org/wiki/File:A_person_viewing_Raptor_Vacuum.jpg

## assets/stix-math.woff2, stix-text.woff2, stix-text-italic.woff2

STIX Two Math, STIX Two Text and STIX Two Text Italic, subset to the glyphs the
equations and the inline symbols use.

- Source: Fontsource, https://fontsource.org/fonts/stix-two-math and /stix-two-text,
  built from the STIX project (https://www.stixfonts.org/)
- Licence: SIL Open Font License 1.1, https://scripts.sil.org/OFL
- Changes: subset with `pyftsubset` to Latin, Greek, mathematical operators and the
  arrows and symbols actually used; WOFF2; the math face is 15.5 KB.
