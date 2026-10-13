async (hostPage) => {
  const context = await hostPage.context().browser().newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true });
  const page = await context.newPage();
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto('http://127.0.0.1:5173');
    await page.getByRole('button', { name: 'Custom color', exact: true }).click();
    const hue = page.getByRole('slider', { name: 'Hue', exact: true });
    check(await hue.count() === 1, 'Custom colors include a hue ring');
    const hex = page.getByRole('textbox', { name: 'Hex color', exact: true });
    const apply = page.getByRole('button', { name: 'Apply color', exact: true });
    const checkHex = async (expected, message) => {
      await page.waitForFunction(value => document.querySelector('#custom-color-controls input[type=text]').value === value, expected, { timeout: 2000 }).catch(async () => {
        throw new Error(`${message}: expected ${expected}, got ${await hex.inputValue()}`);
      });
    };
    const setHex = async color => { await hex.fill(color); await apply.click(); };
    await setHex('#ff0000');
    const ring = await hue.boundingBox();
    await page.mouse.click(ring.x + ring.width * 0.91, ring.y + ring.height / 2);
    await checkHex('#80FF00', 'Right side of ring selects hue 90');
    const disc = page.locator('.shade-disc');
    const shade = await disc.boundingBox();
    await page.mouse.click(shade.x + shade.width / 2, shade.y + shade.height / 2);
    await checkHex('#608040', 'Disc center selects half saturation and brightness');
    await page.mouse.move(shade.x + shade.width / 2, shade.y + shade.height / 2);
    await page.mouse.down();
    await page.mouse.move(shade.x + shade.width / 2, shade.y + shade.height + 15);
    await page.mouse.up();
    await checkHex('#000000', 'Dragging below disc reaches black');
    await hue.focus();
    await page.keyboard.press('ArrowRight');
    await checkHex('#000000', 'Hue changes keep black brightness');
    await page.getByRole('slider', { name: 'Brightness', exact: true }).focus();
    await page.keyboard.press('End');
    await checkHex('#BDFF80', 'Lightening black preserves hue and saturation');
    await setHex('#ffffff');
    await hue.focus();
    await page.keyboard.press('ArrowRight');
    await checkHex('#FFFFFF', 'Hue changes preserve white');
    await page.getByRole('slider', { name: 'Saturation', exact: true }).focus();
    await page.keyboard.press('End');
    await checkHex('#77FF00', 'Saturating white restores the selected hue');
    await page.getByRole('button', { name: 'Use #2ec4b6', exact: true }).click();
    await checkHex('#2EC4B6', 'Quick palette synchronizes wheel and hex');
    const rememberedHue = await hue.getAttribute('aria-valuenow');
    await setHex('#000000');
    await page.getByRole('button', { name: 'Custom color', exact: true }).click();
    await page.getByRole('button', { name: 'Custom color', exact: true }).click();
    check(await hue.getAttribute('aria-valuenow') === rememberedHue, 'Closing and reopening black keeps the hue');
    await setHex('#ff0000');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ring.x + ring.width / 2, y: ring.y + ring.height * 0.91, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await checkHex('#00FFFF', 'Finger selects cyan on the ring');
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: shade.x + shade.width / 2, y: shade.y + shade.height / 2, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: shade.x + shade.width / 2, y: shade.y + shade.height / 2, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' });
    await checkHex('#408080', 'Pencil selects a shade');
    await cdp.detach();
    for (const viewport of [{ width: 1024, height: 768 }, { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      const layout = await page.evaluate(() => {
        const wheel = document.querySelector('.color-wheel').getBoundingClientRect();
        const canvas = document.querySelector('.pixel-canvas').getBoundingClientRect();
        return { fits: wheel.left >= 0 && wheel.right <= innerWidth && wheel.bottom <= innerHeight, canvasHeight: canvas.height };
      });
      check(layout.fits && layout.canvasHeight > 100, `Wheel fits ${viewport.width}px with usable drawing space`);
    }
    check(errors.length === 0, `No runtime errors: ${errors.join(', ')}`);
    return 'Color wheel checks passed: mouse, drag, touch, pen, keyboard, black/white hue memory, quick colors, hex and responsive layouts.';
  } finally {
    await context.close();
  }
}
