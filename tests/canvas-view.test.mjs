import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

async function loadModule(path) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

const pixels = await loadModule("../src/lib/pixel-document.ts");

test("rectangular resize preserves every layer and adds empty pixels without shifting the image", () => {
  assert.equal(typeof pixels.resizePixelDocument, "function");
  let document = pixels.createPixelDocument(8, 8);
  document = pixels.drawPoint(document, { x: 7, y: 7 }, "#804000", 1);
  document = pixels.addLayer(document);
  document = pixels.drawPoint(document, { x: 0, y: 1 }, "#0080ff", 1);
  const resized = pixels.resizePixelDocument(document, 512, 180);
  assert.equal(resized.activeLayerId, document.activeLayerId);
  assert.deepEqual(resized.layers.map(({ id }) => id), document.layers.map(({ id }) => id));
  assert.equal(resized.layers[0].pixels[7 * 512 + 7], "#804000");
  assert.equal(resized.layers[1].pixels[512], "#0080ff");
  assert.equal(resized.layers[0].pixels[8], null);
  assert.equal(resized.layers[0].pixels.length, 512 * 180);
  assert.equal(document.width, 8);
  assert.equal(pixels.resizePixelDocument(document, 8, 8), document);
  assert.equal(pixels.resizePixelDocument(resized, 8, 8).layers[0].pixels[63], "#804000");
  for (const invalid of [0, 513, 1.5, NaN]) {
    assert.throws(() => pixels.resizePixelDocument(document, invalid, 8), RangeError);
  }
});

test("a fast pencil stroke fills all intervening pixels in one document change", () => {
  assert.equal(typeof pixels.getLinePoints, "function");
  assert.equal(typeof pixels.drawPoints, "function");
  const document = pixels.createPixelDocument(8, 8);
  const points = pixels.getLinePoints({ x: 0, y: 0 }, { x: 7, y: 7 });
  const drawn = pixels.drawPoints(document, points, "#804000", 1);
  assert.equal(pixels.countPaintedPixels(drawn), 8);
  assert.equal(pixels.drawPoints(drawn, points, "#804000", 1), drawn);
});

test("fit and zoom preserve the pixel beneath the gesture anchor", async () => {
  assert.ok(existsSync(new URL("../src/lib/canvas-view.ts", import.meta.url)), "Viewport math is available");
  const { fitCanvasView, zoomCanvasView, pointToPixel, shouldPan } = await loadModule("../src/lib/canvas-view.ts");
  const view = fitCanvasView(512, 180, 1024, 600);
  assert.ok(view.scale * 512 <= 1024 && view.scale * 180 <= 600);
  const anchor = { x: view.x + 23.5 * view.scale, y: view.y + 17.5 * view.scale };
  assert.deepEqual(pointToPixel(view, anchor), { x: 23, y: 17 });
  assert.deepEqual(pointToPixel(zoomCanvasView(view, anchor, view.scale * 3), anchor), { x: 23, y: 17 });
  assert.equal(shouldPan("touch", "pencil", false, 0), true);
  assert.equal(shouldPan("pen", "pencil", false, 0), false);
  assert.equal(shouldPan("mouse", "pencil", false, 0), false);
  assert.equal(shouldPan("mouse", "pencil", true, 0), true);
  assert.equal(shouldPan("mouse", "hand", false, 0), true);
  assert.equal(shouldPan("mouse", "pencil", false, 1), true);
});
