import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

// Use the installed compiler so these checks need no additional test runtime.
const source = readFileSync(new URL("../src/lib/pixel-document.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
});
const pixelDocument = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("inspection preserves ordered color and empty runs across the visible image", () => {
  assert.equal(typeof pixelDocument.getPixelRuns, "function", "Run inspection is available");
  const brown = "#804000";
  const blue = "#0080ff";
  const document = {
    width: 5,
    height: 3,
    activeLayerId: "hidden",
    layers: [
      { id: "base", name: "Base", isVisible: true, pixels: [brown, brown, null, brown, blue, ...Array(10).fill(null)] },
      { id: "top", name: "Top", isVisible: true, pixels: [null, null, null, null, brown, blue, ...Array(9).fill(null)] },
      { id: "hidden", name: "Hidden", isVisible: false, pixels: Array(15).fill(blue) },
    ],
  };
  const composite = pixelDocument.compositePixels(document);
  assert.deepEqual(pixelDocument.getPixelRuns(composite.slice(0, 5)), [
    { color: brown, count: 2 }, { color: null, count: 1 }, { color: brown, count: 2 },
  ]);
  assert.deepEqual(pixelDocument.getPixelRuns([composite[0], composite[5], composite[10]]), [
    { color: brown, count: 1 }, { color: blue, count: 1 }, { color: null, count: 1 },
  ]);
  assert.deepEqual(pixelDocument.getPixelRuns(composite.slice(10)), [{ color: null, count: 5 }]);
  assert.deepEqual(pixelDocument.getPixelRuns([blue]), [{ color: blue, count: 1 }]);
  assert.deepEqual(pixelDocument.getPixelRuns([]), []);
  const alternating = [brown, blue, brown, blue];
  assert.deepEqual(pixelDocument.getPixelRuns(alternating), alternating.map((color) => ({ color, count: 1 })));
});
