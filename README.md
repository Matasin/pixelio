# Pixelio

Pixelio is a browser-based pixel art editor built with React, TypeScript, and Vite.

## Features

- Pencil, eraser, fill bucket, and color picker tools
- Always-visible compact color palette, with an expandable hue ring, saturation/brightness disc, and validated hex input
- Adjustable brush size
- Layer add, duplicate, remove, select, and visibility controls
- Undo and redo
- Selection: drag to select and move active-layer pixels; Deselect or Escape removes the outline without changing the image
- Delete selection or Delete/Backspace on the canvas clears selected active-layer pixels; Undo restores them
- Grid toggle, cursor-anchored wheel zoom, pinch zoom, pan, and Fit canvas
- iPad input: Apple Pencil draws; fingers pan; two fingers pan and zoom
- Custom canvas width and height from 1 to 512 pixels, preserving layers and pixel positions
- Canvas dimensions in the toolbar; collapsible brush and layer controls
- Fixed workspace without page or canvas scrollbars; inspection readouts stay hidden while drawing
- Inspect tool: click a pixel with a mouse or Pencil to read ordered color runs in its row and column, including empty pixels, across all visible layers
- Inspection stays selected after lifting the Pencil, leaving the canvas, zooming, panning, and switching tools; resizing clears it
- Keyboard inspection: choose Inspect, focus the canvas and use arrow keys; each run shows its length followed by a color swatch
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

`tests/editor-feedback-browser.js` uses the same runner. It checks quick colors with the dock closed, typed hex colors and validation, toolbar resizing, persistent Pencil inspection, keyboard inspection, and panel layouts on tablet and phone viewports. Text fields explicitly allow selection, including WebKit, while the canvas keeps its drawing gesture controls.

`tests/editor-selection-browser.js` checks selection movement, deselection, cancellation during a move, active-layer deletion, Undo/Redo, keyboard shortcuts, Pencil selection, touch controls, and tablet/phone layouts in a separate browser context.

`tests/color-wheel-browser.js` checks hue and shade selection with mouse, touch, pen and keyboard, hue preservation at black/white, palette synchronization and responsive layouts. The hue ring uses arrow keys, with Shift for larger steps, and Home/End. Tab reaches saturation and brightness controls, which use standard slider keys.

Resizing adds empty pixels on the right and bottom. Shrinking requires confirmation and can be undone. PNG export uses up to 16x pixel scaling, capped at a 2048px edge to keep memory bounded on iPad. Large layered images can exceed local storage capacity; the status bar reports failed autosave so the image can be exported.

Physical iPad and Apple Pencil validation is still required, including the Safari software keyboard; browser touch/pen events verify input routing but do not reproduce device palm rejection or Safari performance.
