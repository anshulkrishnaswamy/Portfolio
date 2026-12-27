#!/bin/sh
# index.html points at style.css and sections.js with a ?v= token that is a content hash.
# GitHub Pages serves both with cache-control: max-age=600, so a fixed token means the CDN and
# every device keep the old file for ten minutes after a push. Run this before every commit that
# touches either file, and commit index.html with them.
set -e
cd "$(dirname "$0")"
for f in style.css sections.js app.js dust.js; do
  if [ "$f" = style.css ]; then
    # the stylesheet's token also covers the images it points at, so a new photo or a new
    # texture tile busts too
    h=$( { cat style.css; for a in assets/*.jpg assets/*.png; do sha256sum "$a"; done; } | sha256sum | cut -c1-10 )
  else
    h=$(sha256sum "$f" | cut -c1-10)
  fi
  case "$f" in
    style.css)    sed -i -E "s#(href=\"\./style\.css)(\?v=[^\"]*)?\"#\1?v=$h\"#" index.html ;;
    sections.js)  sed -i -E "s#(src=\"\./sections\.js)(\?v=[^\"]*)?\"#\1?v=$h\"#" index.html ;;
    app.js)       sed -i -E "s#(src=\"\./app\.js)(\?v=[^\"]*)?\"#\1?v=$h\"#" index.html ;;
    dust.js)      sed -i -E "s#(src=\"\./dust\.js)(\?v=[^\"]*)?\"#\1?v=$h\"#" index.html ;;
  esac
done
grep -n 'style\.css?v=\|sections\.js?v=' index.html
