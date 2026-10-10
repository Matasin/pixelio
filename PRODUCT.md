# Product

## Register

product

## Users

People drawing and inspecting pixel art in a browser, primarily on iPad with Apple Pencil. They work directly on a grid, choose colors and tools, and use layers to compose an image.

## Product Purpose

Pixelio supports drawing, editing, and exporting pixel art. Row and column inspection helps users read consecutive color runs in the visible image, including empty spaces.

## Brand Personality

Direct, compact, practical. Existing UI copy is English and uses short tool and action labels.

## Anti-references

Avoid decorative motion, obstructive overlays, and extra dialogs for inspecting pixels.

## Design Principles

- Keep the image workspace visible, with zoom and pan instead of page scrolling.
- Pencil edits the image; fingers navigate the view.
- Collapse secondary controls to give the canvas more room.
- Keep quick colors visible and canvas dimensions accessible from the toolbar.
- Show inspection highlights and runs only in Inspect; keep the clicked pixel selected after lifting the Pencil.
- Preserve drawing tools and layer behavior.
- Keep deselection available through a touch button and Escape, without changing image pixels.
- Delete selected pixels only on the active layer, with Undo and Redo available.
- Show runs in reading order, with the count before the swatch.
- Distinguish empty pixels from painted colors.

## Accessibility & Inclusion

Use touch targets of at least 44 CSS pixels for editing controls. Provide text alternatives for color swatches and visible keyboard focus. Inspection must be available without drawing and without relying on color alone.
