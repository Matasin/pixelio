import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/pixel-document.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
});
const { clearActiveLayerSelection } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("deleting a selection clears only its active-layer pixels without mutating history", () => {
  assert.equal(typeof clearActiveLayerSelection, "function");
  const document = {
    width: 3, height: 2, activeLayerId: "top",
    layers: [
      { id: "base", name: "Base", isVisible: true, pixels: Array(6).fill("#0000ff") },
      { id: "top", name: "Top", isVisible: true, pixels: ["#ff0000", "#ff0000", null, null, "#ff0000", "#ff0000"] },
    ],
  };
  const original = structuredClone(document);
  const cleared = clearActiveLayerSelection(document, { x: 1, y: 0, width: 2, height: 1 });
  assert.deepEqual(cleared.layers[1].pixels, ["#ff0000", null, null, null, "#ff0000", "#ff0000"]);
  assert.equal(cleared.layers[0], document.layers[0]);
  assert.deepEqual(document, original);
  assert.equal(clearActiveLayerSelection(cleared, { x: 1, y: 0, width: 2, height: 1 }), cleared);
  assert.equal(clearActiveLayerSelection(document, { x: 0, y: 0, width: 0, height: 2 }), document);
  const clipped = clearActiveLayerSelection(document, { x: -1, y: -1, width: 2, height: 2 });
  assert.deepEqual(clipped.layers[1].pixels, [null, "#ff0000", null, null, "#ff0000", "#ff0000"]);
});
