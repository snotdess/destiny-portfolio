# Destiny Okoro — Portfolio

## Files
- `index.html` — the page content (text, sections, links)
- `css/style.css` — all styling (colors are in the `:root` block at the top)
- `js/intro.js` — the opening "render" intro: stardust forms the name, then cuts to the site. Plays on every page load (skipped for links to a section like `#work`, and for reduced-motion users)
- `js/game.js` — "Cut on the Beat", the rhythm game in the Project 01 window (public-domain recordings in `audio/`, trimmed to the played section and loaded on demand; drawn on a canvas)
- `js/main.js` — animations, the "clip galaxy" of work cards behind the hero (WebGL / Three.js), timecode, copy-email button

## Run it
Open the folder in VS Code, install the **Live Server** extension,
then right-click `index.html` → **Open with Live Server**.

Needs an internet connection: fonts (Google Fonts), Three.js and GSAP load from CDNs.
