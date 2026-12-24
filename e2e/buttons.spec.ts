/** R18: what is on the buttons can be seen: colours, gaps and room, as they come out on screen. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { QA_URL } from '../playwright.config';
import { PALETTE } from '../src/render/palette';
import {
  boxes,
  buy,
  card,
  centre,
  coins,
  control,
  dragFor,
  open,
  openSaved,
  press,
  race,
  REF,
  resize,
  run,
  saveText,
  startRace,
  touch,
} from './helpers';

/** Where a colour is, exactly, in a screenshot of an element: device px from its left, and how many. */
async function find(page: Page, element: Locator, colours: Record<string, string>) {
  const shot = await element.screenshot();
  return page.evaluate(
    async ([src, colours]) => {
      const picture = new Image();
      picture.src = src;
      await picture.decode();
      const canvas = document.createElement('canvas');
      const { naturalWidth: width, naturalHeight: height } = picture;
      Object.assign(canvas, { width, height });
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(picture, 0, 0);
      const { data } = ctx.getImageData(0, 0, width, height);
      return Object.fromEntries(
        Object.entries(colours).map(([name, hex]) => {
          const rgb = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
          let [left, right, count] = [Infinity, -Infinity, 0];
          for (let i = 0; i < data.length; i += 4) {
            if (rgb.some((c, k) => data[i + k] !== c)) continue;
            const x = (i / 4) % width;
            [left, right, count] = [Math.min(left, x), Math.max(right, x), count + 1];
          }
          return [name, { left, right, count }];
        }),
      );
    },
    [`data:image/png;base64,${shot.toString('base64')}`, colours] as const,
  );
}

test('R18 buttons: the rocket icon keeps its colours over a full tank', async ({ page, isMobile }) => {
  const own = 'brick-2x1:3,wheel-small:2,motor-small:1,battery-small:1,seat:1,rocket-t1:1';
  const problems = await race(page, dragFor(isMobile), [...REF, ['rocket-t1', 15, 1]], `${QA_URL}?own=${own}`);
  await run(page, 100);
  const rocket = page.locator(control('rocket'));
  await expect(rocket).toHaveAttribute('data-value', '1');
  const { metal, brick } = PALETTE;
  const seen = await find(page, rocket, { body: metal.base, fins: brick.base, outline: metal.line });
  // The fins are 2 px wide inside their outline at DPR 1. Under the veil there is none of these.
  for (const [name, { count }] of Object.entries(seen)) expect(count, name).toBeGreaterThan(4);
  expect(problems).toEqual([]);
});

test('R18 buttons: a held race control is lit and shaded in gold', async ({ page, isMobile }) => {
  const problems = await openSaved(page, saveText(0, {}, REF));
  await startRace(page);
  const gas = page.locator(control('gas'));
  const shadow = () => gas.evaluate((el) => getComputedStyle(el).boxShadow);
  const rest = await shadow();
  const at = await centre(page, control('gas'));
  if (isMobile) await touch(page, 'Start', at);
  else {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
  }
  await expect(gas).toHaveAttribute('data-on');
  const held = await shadow();
  expect(held).toContain('rgb(255, 232, 143)');
  expect(held).toContain('rgb(217, 165, 20)');
  expect(held).not.toContain('rgb(255, 255, 255)');
  expect(held).not.toContain('rgb(211, 220, 228)');
  await (isMobile ? touch(page, 'End') : page.mouse.up());
  await expect(gas).not.toHaveAttribute('data-on');
  expect(await shadow()).toBe(rest);
  expect(problems).toEqual([]);
});

test('R18 buttons: flag and missing parts lie inside the Race button', async ({ page }) => {
  const problems = await open(page);
  const own = page.viewportSize()!;
  for (const { width, height } of [own, { width: 1280, height: 720 }, { width: 568, height: 320 }]) {
    await resize(page, width, height);
    const [button] = await boxes(page, ['#race']);
    const inside = await page.locator('#race .flag, #race .flag svg, #race .need').evaluateAll((all) =>
      all.map((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        return { top, bottom };
      }),
    );
    // The flag and its picture, and four chips.
    expect(inside).toHaveLength(6);
    for (const { top, bottom } of inside) {
      expect(top - button!.y, `at ${width}`).toBeGreaterThanOrEqual(2);
      expect(button!.y + button!.height - bottom, `at ${width}`).toBeGreaterThanOrEqual(3);
    }
    // 73 with the flag at its full size.
    expect(button!.height, `at ${width}`).toBeGreaterThanOrEqual(72);
    expect(button!.height, `at ${width}`).toBeLessThanOrEqual(73);
  }
  expect(problems).toEqual([]);
});

test('R18 buttons: the blue car is clear of the tick box, on and off', async ({ page, isMobile }) => {
  const problems = await open(page);
  await press(page, '#to-settings', isMobile);
  const toggle = page.locator('#computer-cars');
  const ratio = await page.evaluate(() => window.devicePixelRatio);
  for (const on of ['false', 'true']) {
    await expect(toggle).toHaveAttribute('aria-pressed', on);
    const [button, mark] = await boxes(page, ['#computer-cars', '#computer-cars .mark']);
    const { blue, red } = await find(page, toggle, { blue: PALETTE.seat.line, red: PALETTE.brick.line });
    expect(blue!.count).toBeGreaterThan(50);
    // One px more for its soft edge.
    const gap = (mark!.x - button!.x) * ratio - (blue!.right + 2);
    expect(gap / ratio, `on: ${on}`).toBeGreaterThanOrEqual(2);
    // Nothing is cut off on the left.
    expect(red!.left / ratio).toBeGreaterThan(10);
    await press(page, '#computer-cars', isMobile);
  }
  expect(problems).toEqual([]);
});

test('R18 buttons: the coin stands out on the green buy button', async ({ page, isMobile }) => {
  const problems = await openSaved(page, saveText(400));
  await press(page, '#to-shop', isMobile);
  await press(page, `${card('wing-t1')} .pick`, isMobile);
  await run(page, 450);
  const button = page.locator(buy('wing-t1'));
  await expect(button).toHaveCSS('background-color', 'rgb(185, 227, 198)');
  const { coin } = await find(page, button, { coin: PALETTE.gold.base });
  expect(coin!.count).toBeGreaterThan(30);
  // A disc of 16 px and not the whole face.
  const ratio = await page.evaluate(() => window.devicePixelRatio);
  expect((coin!.right - coin!.left) / ratio).toBeLessThan(16);

  const at = await centre(page, buy('wing-t1'));
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await expect(button).toHaveCSS('background-color', 'rgb(143, 199, 161)');
  expect(await coins(page)).toBe(400);
  await page.mouse.up();
  expect(await coins(page)).toBeLessThan(400);
  expect(problems).toEqual([]);
});
