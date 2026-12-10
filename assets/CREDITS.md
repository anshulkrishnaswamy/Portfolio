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

Background field. See the commit that introduced it for provenance.

## assets/concrete-slab.jpg and assets/concrete-card-1.jpg

One material for the whole page: the same wall, one crop, one tint.

- Source: Poly Haven, "Concrete Slab Wall", https://polyhaven.com/a/concrete_slab_wall
- Licence: CC0 1.0 Universal, public domain dedication, no attribution required
  (https://polyhaven.com/license). Credit given here for provenance.
- `concrete-slab.jpg`: the cleanest 250 x 152 pixel window of the 1k diffuse map, chosen by scanning
  the map for the window with the fewest bright pixels, low-passed to the size it is displayed at,
  with its highs clipped about one sigma above the slab's own base so no blotch reads as a blemish,
  then normalised to one mean and cooled with one set of channel values. Every panel, readout and
  caption bar on the page uses this single crop at one scrim, so there are no joins to find.
- `concrete-card-1.jpg`: the same treatment applied to the window that carries the formwork joint,
  used on the three referral cards, where the joint sits in the lower third.
