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

## assets/concrete-panel.jpg and concrete-joint.jpg

The same wall as the referral cards, used as the shared surface behind plates, readouts and caption bars.

- `concrete-panel.jpg`: a joint-free 250 x 152 pixel window of the same 1k diffuse map, so the surface can sit under text without a joint crossing it. Low-passed to display size, tonal spread normalised, cooled with the same channel values as the cards.
- `concrete-joint.jpg`: a 800 x 32 pixel strip cut across the formwork joint at row 453 of the same map, cooled with the same values. It is placed as a thin band on the lower edge of the compute bay block and the caption bars, so the joint is present on the page without ever running through a line of text.
- Source, licence and authorship: as above, Poly Haven "Concrete Slab Wall", CC0 1.0 Universal, no attribution required.
