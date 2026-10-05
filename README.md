# Pixelio

Pixelio is a browser-based pixel art editor built with React, TypeScript, and Vite.

## Features

- Pencil, eraser, fill bucket, and color picker tools
- Color palette with custom color input
- Adjustable brush size
- Layer add, duplicate, remove, select, and visibility controls
- Undo and redo
- Grid toggle, cursor-anchored wheel zoom, pinch zoom, pan, and Fit canvas
- iPad input: Apple Pencil draws; fingers pan; two fingers pan and zoom
- Custom canvas width and height from 1 to 512 pixels, preserving layers and pixel positions
- Collapsible controls dock and a fixed workspace without page or canvas scrollbars
- Hover a pixel to inspect ordered color runs in its row and column, including empty pixels, across all visible layers
- Keyboard inspection: focus the canvas and use arrow keys; each run shows its length followed by a color swatch
- Local autosave
- PNG export
- Netlify static deployment config

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Verification

```bash
node --test tests/*.test.mjs
npm run build
```

## Netlify

Netlify can use the included `netlify.toml`:

- Build command: `npm run build`
- Publish directory: `dist`

Browser integration checks live in `tests/editor-browser.js`. Run the function with a Chromium Playwright page and the Vite server on port 5173. It creates a separate empty browser context, checks touch and pen input, resize persistence, undo, and both iPad viewport orientations, then closes its context. It requires no project test dependency when run through the Playwright connector.

Resizing adds empty pixels on the right and bottom. Shrinking requires confirmation and can be undone. PNG export uses up to 16x pixel scaling, capped at a 2048px edge to keep memory bounded on iPad. Large layered images can exceed local storage capacity; the status bar reports failed autosave so the image can be exported.

Physical iPad and Apple Pencil validation is still required; browser touch/pen events verify input routing but do not reproduce device palm rejection or Safari performance.
