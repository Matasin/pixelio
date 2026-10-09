async (hostPage) => {
  const context = await hostPage.context().browser().newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true });
  const page = await context.newPage();
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('http://127.0.0.1:5173');
    check(!await page.getByRole('region', { name: 'Row and column inspection' }).isVisible(), 'Drawing starts without inspection readouts');
    const initialCanvasHeight = (await page.locator('canvas').boundingBox()).height;
    const swatch = page.getByRole('button', { name: 'Use #2ec4b6', exact: true });
    check(await swatch.isVisible(), 'Quick palette is visible with the dock closed');
    await swatch.click();
    check(await swatch.getAttribute('aria-pressed') === 'true', 'Quick swatch selects a color');
    await page.getByRole('button', { name: 'Custom color', exact: true }).click();
    const hex = page.getByRole('textbox', { name: 'Hex color', exact: true });
    await hex.click();
    check(await hex.evaluate(el => getComputedStyle(el).webkitUserSelect) === 'text', 'Editable fields allow selection on Safari');
    await hex.press('ControlOrMeta+A');
    await hex.pressSequentially('#005F69');
    await page.getByRole('button', { name: 'Apply color', exact: true }).click();
    check(await hex.inputValue() === '#005F69', 'Typed hex selects the exact color');
    await hex.fill('#xyz123');
    await page.getByRole('button', { name: 'Apply color', exact: true }).click();
    check(await page.getByRole('alert').textContent() === 'Enter 6 hex digits, e.g. #005F69.', 'Invalid hex is rejected');
    await page.getByRole('button', { name: 'Custom color', exact: true }).click();

    await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
    const width = page.getByRole('spinbutton', { name: 'Width', exact: true });
    await width.click();
    await width.press('ControlOrMeta+A');
    await width.pressSequentially('64');
    await page.getByRole('spinbutton', { name: 'Height', exact: true }).fill('48');
    await page.getByRole('button', { name: 'Resize canvas', exact: true }).click();
    check((await page.getByRole('button', { name: 'Canvas size', exact: true }).textContent()).includes('64 x 48'), 'Toolbar resizes without opening the dock');
    await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
    await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();

    const canvas = page.locator('canvas');
    const box = await canvas.boundingBox();
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.click(center.x, center.y);
    await page.waitForFunction(() => {
      const saved = localStorage.getItem('pixelio.document.v1');
      return saved && JSON.parse(saved).layers[0].pixels.includes('#005f69');
    });
    check(!await page.getByRole('region', { name: 'Row and column inspection' }).isVisible(), 'Drawing never opens inspection');
    await page.getByRole('button', { name: 'Inspect pixels', exact: true }).click();
    await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
    const inspectBox = await canvas.boundingBox();
    const halfPixel = Number.parseFloat(await page.locator('.zoom-readout').textContent()) / 2;
    const inspectCenter = { x: inspectBox.x + inspectBox.width / 2 + halfPixel, y: inspectBox.y + inspectBox.height / 2 + halfPixel };
    await page.mouse.move(inspectCenter.x, inspectCenter.y);
    check(await page.locator('.pixel-runs li').count() === 0, 'Hover does not select a row');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...inspectCenter, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...inspectCenter, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
    const labels = await page.locator('.run-label').allTextContents();
    check(labels[0].includes('25') && labels[1].includes('33'), 'Inspect selects the clicked row and column');
    await page.mouse.move(0, 0);
    check(JSON.stringify(await page.locator('.run-label').allTextContents()) === JSON.stringify(labels), 'Inspection remains after lifting and leaving');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...inspectCenter, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: inspectCenter.x + 30, y: inspectCenter.y + 20, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(JSON.stringify(await page.locator('.run-label').allTextContents()) === JSON.stringify(labels), 'Finger pan preserves inspection');
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    check(JSON.stringify(await page.locator('.run-label').allTextContents()) === JSON.stringify(labels), 'Zoom preserves the inspected pixel');
    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    check((await page.locator('.run-label').nth(1).textContent()).includes('34'), 'Arrow keys move inspection');
    await page.getByRole('button', { name: 'Pencil', exact: true }).click();
    check(!await page.getByRole('region', { name: 'Row and column inspection' }).isVisible(), 'Leaving Inspect restores drawing space');
    check((await canvas.boundingBox()).height >= initialCanvasHeight, 'Drawing keeps the larger workspace');
    await page.getByRole('button', { name: 'Brush & layers', exact: true }).click();
    check(await page.locator('.stat-grid dd').first().textContent() === '1', 'Inspection does not paint');
    await page.getByRole('button', { name: 'Brush & layers', exact: true }).click();
    await page.getByRole('button', { name: 'Inspect pixels', exact: true }).click();
    check((await page.locator('.run-label').nth(1).textContent()).includes('34'), 'Returning to Inspect keeps its selection');
    await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Width', exact: true }).fill('80');
    await page.getByRole('button', { name: 'Resize canvas', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('.pixel-runs li').length === 0);
    check(await page.locator('.pixel-runs li').count() === 0, 'Resize clears the old inspection');
    await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
    await page.getByRole('button', { name: 'Pencil', exact: true }).click();
    for (const viewport of [{width: 1024, height: 768}, {width: 768, height: 1024}, {width: 390, height: 844}]) {
      await page.setViewportSize(viewport);
      for (const panel of ['Canvas size', 'Custom color', 'Brush & layers']) {
        await page.getByRole('button', { name: panel, exact: true }).click();
        const layout = await page.evaluate(() => {
          const canvas = document.querySelector('canvas').getBoundingClientRect();
          return { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, viewportWidth: innerWidth, viewportHeight: innerHeight, canvasHeight: canvas.height };
        });
        check(layout.width === layout.viewportWidth && layout.height === layout.viewportHeight && layout.canvasHeight > 100, `${panel} fits ${viewport.width}px with usable canvas space`);
        await page.getByRole('button', { name: panel, exact: true }).click();
      }
    }
    await cdp.detach();
    check(errors.length === 0, `No runtime errors: ${errors.join(', ')}`);
    return 'Feedback checks passed: quick colors, hex validation, typing, toolbar resize, persistent pen inspection, keyboard inspection, no painting and larger drawing space.';
  } finally {
    await context.close();
  }
}
