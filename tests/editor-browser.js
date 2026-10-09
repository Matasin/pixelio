async (hostPage) => {
  // A new browser context has separate, initially empty localStorage.
  // The test never writes to the user's open page or saved artwork.
  const context = await hostPage.context().browser().newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  try {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('http://127.0.0.1:5173');
  await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');
    return canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 0;
  });
  const painted = () => page.locator('.stat-grid dd').first().textContent().then(Number);
  check(await painted() === 0, 'Isolated test starts with a blank document');
  let box = await page.locator('canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  check(await painted() === 1, 'Mouse draws one pixel');
  await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Width', exact: true }).fill('513');
  await page.getByRole('button', { name: 'Resize canvas', exact: true }).click();
  check(await page.getByRole('alert').textContent() === 'Enter whole numbers from 1 to 512.', 'Invalid size has an inline error');
  await page.getByRole('spinbutton', { name: 'Width', exact: true }).fill('512');
  await page.getByRole('spinbutton', { name: 'Height', exact: true }).fill('180');
  await page.getByRole('button', { name: 'Resize canvas', exact: true }).click();
  await page.waitForFunction(() => { const saved = localStorage.getItem('pixelio.document.v1'); return saved && JSON.parse(saved).width === 512; });
  check(await painted() === 1, 'Resize preserves pixels');
  await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
  await page.reload();
  check((await page.getByRole('button', { name: 'Canvas size', exact: true }).textContent()).includes('512 x 180'), '512px rectangular image survives reload');
  check(await painted() === 1, 'Saved pixels survive reload');

  // These are browser-generated touch and pen events, not mocked React handlers.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  box = await page.locator('canvas').boundingBox();
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const touches = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id, radiusX: 4, radiusY: 4 })) });
  const beforePan = await page.locator('canvas').evaluate((canvas) => canvas.toDataURL());
  await touches('touchStart', [center]);
  await touches('touchMove', [{ x: center.x + 60, y: center.y + 20 }]);
  await touches('touchEnd', []);
  check(await painted() === 1, 'Finger drag never draws pixels');
  await page.waitForFunction((before) => document.querySelector('canvas').toDataURL() !== before, beforePan);
  const beforePinch = Number.parseFloat(await page.locator('.zoom-readout').textContent());
  await touches('touchStart', [{ x: center.x - 60, y: center.y }, { x: center.x + 60, y: center.y }]);
  await touches('touchMove', [{ x: center.x - 110, y: center.y }, { x: center.x + 110, y: center.y }]);
  await touches('touchEnd', []);
  const afterPinch = Number.parseFloat(await page.locator('.zoom-readout').textContent());
  check(afterPinch > beforePinch, 'Two-finger pinch increases zoom');
  check(await painted() === 1, 'Pinch never paints');
  await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
  const penIndicesBeforeStroke = await page.evaluate(() => JSON.parse(localStorage.getItem('pixelio.document.v1')).layers[0].pixels.flatMap((color, index) => color ? [index] : []));
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...center, pointerType: 'pen' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...center, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
  await page.waitForFunction(() => {
    const saved = JSON.parse(localStorage.getItem('pixelio.document.v1'));
    return saved.layers[0].pixels.filter(Boolean).length === Number(document.querySelector('.stat-grid dd').textContent);
  });
  const penIndicesBeforeTouch = await page.evaluate(() => JSON.parse(localStorage.getItem('pixelio.document.v1')).layers[0].pixels.flatMap((color, index) => color ? [index] : []));
  await touches('touchStart', [{ x: center.x - 40, y: center.y }]);
  await touches('touchMove', [{ x: center.x - 80, y: center.y + 30 }]);
  await touches('touchEnd', []);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: center.x + 20, y: center.y, buttons: 1, pointerType: 'pen' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: center.x + 20, y: center.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
  const strokeDocument = await page.evaluate(() => document.querySelector('.stat-grid dd').textContent);
  check(Number(strokeDocument) > 1, 'Pen draws a continuous stroke despite concurrent touch');
  await page.waitForFunction(() => {
    const saved = JSON.parse(localStorage.getItem('pixelio.document.v1'));
    return saved.layers[0].pixels.filter(Boolean).length === Number(document.querySelector('.stat-grid dd').textContent);
  });
  const newPenIndices = await page.evaluate((previous) => JSON.parse(localStorage.getItem('pixelio.document.v1')).layers[0].pixels.flatMap((color, index) => color && !previous.includes(index) ? [index] : []), penIndicesBeforeTouch);
  const penStartIndex = penIndicesBeforeTouch.find((index) => !penIndicesBeforeStroke.includes(index));
  check(penStartIndex !== undefined && newPenIndices.length > 0 && newPenIndices.every((index) => Math.floor(index / 512) === Math.floor(penStartIndex / 512)), 'Resting palm does not shift the row during a horizontal pen stroke');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  check(await painted() === 1, 'Pen stroke undoes as one operation');

  await page.getByRole('button', { name: 'Pan canvas', exact: true }).click();
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 50, center.y + 20);
  await page.mouse.up();
  check(await painted() === 1, 'Hand tool does not draw');
  await page.getByRole('button', { name: 'Pencil', exact: true }).click();
  await page.keyboard.down('Space');
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 20, center.y + 10);
  await page.mouse.up();
  await page.keyboard.up('Space');
  check(await painted() === 1, 'Space-drag does not draw');
  const beforeWheel = Number.parseFloat(await page.locator('.zoom-readout').textContent());
  await page.mouse.move(center.x, center.y);
  await page.mouse.wheel(0, -200);
  await page.waitForFunction((previous) => Number.parseFloat(document.querySelector('.zoom-readout').textContent) > previous, beforeWheel);

  // Losing the image edge must not leave a stroke open or stop later input.
  await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...center, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: center.x, y: box.y + 5, buttons: 1, pointerType: 'pen' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: center.x + 40, y: center.y, buttons: 1, pointerType: 'pen' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: center.x + 40, y: center.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
  check(await painted() > 1, 'Pen resumes after leaving and re-entering the image');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  check(await painted() === 1, 'Edge-crossing stroke completes one Undo operation');

  await page.getByRole('button', { name: 'Canvas size', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Width', exact: true }).fill('8');
  await page.getByRole('spinbutton', { name: 'Height', exact: true }).fill('8');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Resize canvas', exact: true }).click();
  check((await page.getByRole('button', { name: 'Canvas size', exact: true }).textContent()).includes('512 x 180'), 'Cancelling crop preserves the canvas');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Resize canvas', exact: true }).click();
  check(await painted() === 0, 'Confirmed crop removes pixels outside the new bounds');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  check(await painted() === 1 && (await page.getByRole('button', { name: 'Canvas size', exact: true }).textContent()).includes('512 x 180'), 'Undo restores cropped dimensions and pixels');
  await page.getByRole('button', { name: 'Canvas size', exact: true }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PNG', exact: true }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const bytes = [];
  for await (const chunk of stream) bytes.push(...chunk);
  const png = new DataView(Uint8Array.from(bytes).buffer);
  check(png.getUint32(16) === 2048 && png.getUint32(20) === 720, 'Large PNG export has bounded bitmap dimensions');

  for (const viewport of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    for (const isExpanded of [false, true]) {
      const toggle = page.getByRole('button', { name: 'Brush & layers', exact: true });
      if ((await toggle.getAttribute('aria-expanded')) !== String(isExpanded)) await toggle.click();
      const layout = await page.evaluate(() => {
        const canvas = document.querySelector('canvas').getBoundingClientRect();
        return { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, viewportWidth: innerWidth, viewportHeight: innerHeight, canvas: { top: canvas.top, bottom: canvas.bottom, height: canvas.height } };
      });
      check(layout.width === layout.viewportWidth && layout.height === layout.viewportHeight, 'No document scroll in either iPad orientation');
      check(layout.canvas.height > 100 && layout.canvas.top >= 0 && layout.canvas.bottom <= layout.viewportHeight, 'Canvas remains visible with the dock open or closed');
    }
  }
  await page.screenshot({ path: '/private/tmp/pixelio-ipad-portrait.png', scale: 'css' });
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByRole('button', { name: 'Brush & layers', exact: true }).click();
  await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
  await page.screenshot({ path: '/private/tmp/pixelio-ipad-landscape.png', scale: 'css' });
  check(errors.length === 0, `No runtime errors: ${errors.join(', ')}`);
  await cdp.detach();
  return 'Editor browser checks passed: resize, reload, touch pan, pinch, pen, palm routing, edge crossing, undo, crop protection, export, wheel, Hand, Space, portrait and landscape.';
  } finally {
    await context.close();
  }
}
