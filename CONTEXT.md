# Pixelio

Pixelio is a pixel art editor with layered images.

## Language

**Visible image**: The image formed by the topmost painted pixel at each position across visible layers.

**Row**: A horizontal line of pixels read from left to right.

**Column**: A vertical line of pixels read from top to bottom.

**Run**: Consecutive pixels of the same color, including consecutive empty pixels, in a row or column.
_Avoid_: Color total, which combines separated occurrences of a color.

**Empty pixel**: A position with no painted pixel in any visible layer.

**Canvas size**: The width and height of the image in pixels, independent of its on-screen magnification.

**Resize**: A change of canvas dimensions that preserves layers and pixel positions from the top-left corner, adding empty space or cropping the right and bottom edges.

**View**: The magnification and position used to display the image without changing its pixels.

## Input

- On iPad, Apple Pencil edits pixels and fingers move the view; two fingers also change magnification.
- Mouse input edits pixels; Space-drag or the Hand tool moves the view.
- The Inspect tool reads a clicked pixel's row and column without editing. Its selection remains after pointer release, pan, zoom, and tool changes; resizing clears it. Row and column highlights are visible only in Inspect.
- Quick colors remain visible with brush and layer controls collapsed. The custom color ring selects hue; its inner disc selects saturation horizontally and brightness vertically. Mouse, touch, Pencil and keyboard are supported. The custom color control also accepts six hex digits, with or without a leading #.
- On short screens, the expanded color picker floats above the canvas so controls do not shrink the drawing area. Closing the picker preserves its hue, including for black and gray colors.
- Resizing supports independent width and height up to 512 pixels. Cropping requires confirmation and can be undone.
- Canvas dimensions are edited from the toolbar. Text inputs allow selection independently of canvas gestures.

## Relationships

- Each **Row** and **Column** of the **Visible image** is partitioned into ordered **Runs**.
- A **Run** contains one or more pixels and has either a color or the empty state.

## Example dialogue

> **Dev:** "Does brown, brown, empty, brown give three brown pixels?"
> **User:** "Show the runs: 2 brown, 1 empty, 1 brown. Count the visible image."
