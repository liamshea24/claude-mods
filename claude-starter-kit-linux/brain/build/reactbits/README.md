# Rebuilding the React Bits bundle

`public/vendor/reactbits/rb.js` and `rb.css` are built from this folder. Brain itself needs no build step; you only run this if you change `src/entry.jsx`.

    cd brain/build/reactbits && npm install && npm run build

`src/components/` holds the unmodified React Bits components (SpotlightCard, Magnet, ClickSpark, CountUp, ShinyText, DitherVeil, GlassSurface) as downloaded from `https://reactbits.dev/r/<Name>-JS-CSS.json`.
`src/entry.jsx` is Brain's own glue: it mounts them onto Brain's existing pages.
