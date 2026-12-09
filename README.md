# Pixelio

Pixelio is a browser pixel art editor built with React, TypeScript, and Vite. It is made mainly for iPad with Apple Pencil, and it also works with a mouse and keyboard.

![Pixelio editor with a 32 x 32 image](docs/screenshots/editor.png)

| Inspect a row and a column | iPad: color picker, brush and layers |
| --- | --- |
| ![Inspect tool showing color runs for row 15 and column 9](docs/screenshots/inspect.png) | ![iPad portrait layout with the hue ring and the layer panel open](docs/screenshots/ipad-colors-layers.png) |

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

## Browser Checks

The browser checks run with a Chromium Playwright page and the Vite server on port 5173. Each one opens its own empty browser context and closes it at the end. They need no project test dependency when you run them through the Playwright connector.

| File | Checks |
| --- | --- |
| `tests/editor-browser.js` | Touch and pen input, resize persistence, undo, iPad portrait and landscape |
| `tests/editor-feedback-browser.js` | Quick colors with the dock closed, hex input and validation, toolbar resizing, Pencil and keyboard inspection, tablet and phone layouts |
| `tests/editor-selection-browser.js` | Selection move, deselect, cancel during a move, delete on the active layer, Undo/Redo, shortcuts, Pencil and touch selection, tablet and phone layouts |
| `tests/color-wheel-browser.js` | Hue and shade selection with mouse, touch, pen and keyboard, hue kept at black and white, palette sync, responsive layouts |

Text fields allow text selection, also in WebKit. The canvas keeps its own gesture handling.

## Behavior Notes

- Resizing adds empty pixels on the right and bottom. Shrinking asks for confirmation and can be undone.
- PNG export scales pixels up to 16x, with the longest edge capped at 2048 px to limit memory use on iPad.
- Large layered images can fill local storage. When autosave fails, the status bar says so, so you can export the image.
- The hue ring uses arrow keys (Shift for larger steps), Home and End. Tab moves to the saturation and brightness controls, which use standard slider keys.

## Not Yet Verified

Test on a physical iPad with Apple Pencil, including the Safari software keyboard. Browser touch and pen events check input routing, but they do not reproduce palm rejection or Safari performance.
