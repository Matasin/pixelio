async (hostPage) => {
  const context = await hostPage.context().browser().newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const page = await context.newPage();
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('http://127.0.0.1:5173');
    await page.evaluate(() => {
      const base = Array(1024).fill(null);
      const top = Array(1024).fill(null);
      base[528] = '#0000ff';
      top[528] = '#ff0000';
      top[0] = '#00ff00';
      localStorage.setItem('pixelio.document.v1', JSON.stringify({ width: 32, height: 32, activeLayerId: 'top', layers: [
        { id: 'base', name: 'Base', isVisible: true, pixels: base },
        { id: 'top', name: 'Top', isVisible: true, pixels: top },
      ] }));
    });
    await page.reload();
    const canvas = page.locator('canvas');
    const actions = page.getByRole('group', { name: 'Selection actions' });
    const select = async () => {
      await page.getByRole('button', { name: 'Select and move', exact: true }).click();
      await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas');
        return canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 0;
      });
      const box = await canvas.boundingBox();
      await page.mouse.click(box.x + box.width / 2 + 2, box.y + box.height / 2 + 2);
      await actions.waitFor();
    };
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pixelio.document.v1')));
    let pixelCheck = 0;
    const waitPixel = async (color) => {
      pixelCheck++;
      try { await page.waitForFunction((color) => JSON.parse(localStorage.getItem('pixelio.document.v1')).layers[1].pixels[528] === color, color, { timeout: 3000 }); }
      catch { throw new Error(`Pixel check ${pixelCheck}, expected ${color}, status ${await page.locator('.statusbar').textContent()}, redo enabled ${await page.getByRole('button', { name: 'Redo', exact: true }).isEnabled()}: ${JSON.stringify((await saved()).layers[1].pixels.flatMap((color, index) => color ? [{ index, color }] : []))}`); }
    };
    await select();
    await page.getByRole('button', { name: 'Deselect', exact: true }).click();
    check(await actions.count() === 0, 'Deselect removes the selection');
    check(!await page.getByRole('button', { name: 'Undo', exact: true }).isEnabled(), 'Deselect does not add image history');
    await select();
    await canvas.press('Escape');
    check(await actions.count() === 0, 'Escape deselects');
    await select();
    await page.getByRole('button', { name: 'Delete selection', exact: true }).click();
    await waitPixel(null);
    const document = await saved();
    check(document.layers[0].pixels[528] === '#0000ff' && document.layers[1].pixels[0] === '#00ff00', 'Delete preserves the underlying layer and pixels outside selection');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await waitPixel('#ff0000');
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await waitPixel(null);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await waitPixel('#ff0000');
    for (const key of ['Delete', 'Backspace']) {
      await canvas.press(key);
      await waitPixel(null);
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      await waitPixel('#ff0000');
    }
    await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
    await canvas.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const moveBox = await canvas.boundingBox();
    const scale = Math.min((moveBox.width - 40) / 32, (moveBox.height - 40) / 32, 24);
    await page.mouse.move(moveBox.x + moveBox.width / 2 + 2, moveBox.y + moveBox.height / 2 + 2);
    await page.mouse.down();
    await page.mouse.move(moveBox.x + moveBox.width / 2 + scale + 2, moveBox.y + moveBox.height / 2 + 2);
    await page.mouse.up();
    await waitPixel(null);
    check((await saved()).layers[1].pixels[529] === '#ff0000', 'Selection still moves pixels');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await waitPixel('#ff0000');
    // Selection controls remain reachable after switching tools.
    await page.getByRole('button', { name: 'Pencil', exact: true }).click();
    await page.getByRole('button', { name: 'Deselect', exact: true }).click();
    check(await actions.count() === 0, 'Switching tools does not trap the selection');
    await waitPixel('#ff0000');
    await select();
    // Escape during a move must cancel it before pointer release.
    let box = await canvas.boundingBox();
    await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
    await page.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2 + 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 2);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    check(await actions.count() === 0, 'Escape cancels an in-progress move');
    await waitPixel('#ff0000');
    const cdp = await context.newCDPSession(page);
    await page.getByRole('button', { name: 'Fit canvas', exact: true }).click();
    box = await canvas.boundingBox();
    const center = { x: box.x + box.width / 2 + 2, y: box.y + box.height / 2 + 2 };
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...center, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...center, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
    await actions.waitFor();
    for (const viewport of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const layout = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, viewportWidth: innerWidth, viewportHeight: innerHeight, canvasHeight: document.querySelector('canvas').getBoundingClientRect().height, buttons: [...document.querySelectorAll('.selection-actions button')].map((button) => button.getBoundingClientRect().height) }));
      check(layout.width === layout.viewportWidth && layout.height === layout.viewportHeight && layout.canvasHeight > 100 && layout.buttons.every((height) => height >= 44), 'Selection controls fit tablet and phone, with touch targets');
    }
    await page.screenshot({ path: '/private/tmp/pixelio-selection.png', scale: 'css' });
    await page.getByRole('button', { name: 'Deselect', exact: true }).tap();
    check(await actions.count() === 0, 'Touch button deselects a Pencil selection');
    await cdp.detach();
    check(errors.length === 0, `No runtime errors: ${errors.join(', ')}`);
    return 'Selection checks passed: Deselect, Escape, move and cancellation, Pencil, touch button, active-layer delete, Undo/Redo, keyboard deletion, tablet/phone layout.';
  } finally {
    await context.close();
  }
}
