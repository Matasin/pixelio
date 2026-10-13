import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/color-wheel.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
});
const { hexToHsv, hsvToHex, hueAtPoint, shadeAtPoint, shadePosition } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("HSV preserves exact hex colors, including grayscale and primary colors", () => {
  for (let red = 0; red <= 255; red += 17) {
    for (let green = 0; green <= 255; green += 17) {
      for (let blue = 0; blue <= 255; blue += 17) {
        const hex = `#${[red, green, blue].map(channel => channel.toString(16).padStart(2, "0")).join("")}`;
        assert.equal(hsvToHex(hexToHsv(hex)), hex);
      }
    }
  }
});

test("black retains hue and saturation, while gray retains hue", () => {
  const previous = { hue: 210, saturation: 0.8, value: 0.7 };
  assert.deepEqual(hexToHsv("#000000", previous), { ...previous, value: 0 });
  assert.deepEqual(hexToHsv("#ffffff", previous), { hue: 210, saturation: 0, value: 1 });
  assert.equal(hexToHsv("#808080", previous).hue, 210);
});

test("ring hue wraps around and disc reaches the full shade range", () => {
  assert.equal(hueAtPoint(0, -1), 0);
  assert.equal(hueAtPoint(1, 0), 90);
  assert.equal(hueAtPoint(0, 1), 180);
  assert.equal(hueAtPoint(-1, 0), 270);
  assert.deepEqual(shadeAtPoint(0, 0), { saturation: 0.5, value: 0.5 });
  assert.deepEqual(shadeAtPoint(2, 0), { saturation: 1, value: 0.5 });
  assert.deepEqual(shadeAtPoint(-2, 0), { saturation: 0, value: 0.5 });
  assert.deepEqual(shadeAtPoint(0, 2, 0.8), { saturation: 0.8, value: 0 });
  assert.deepEqual(shadeAtPoint(0, -2, 0.8), { saturation: 0.8, value: 1 });
  for (const saturation of [0, 0.2, 0.5, 0.8, 1]) {
    for (const value of [0, 0.2, 0.5, 0.8, 1]) {
      const position = shadePosition({ hue: 0, saturation, value });
      assert.ok(Math.hypot(position.x, position.y) <= 1 + Number.EPSILON);
      const shade = shadeAtPoint(position.x, position.y, saturation);
      assert.ok(Math.abs(shade.saturation - saturation) < 1e-10);
      assert.ok(Math.abs(shade.value - value) < 1e-10);
    }
  }
});
