/** R18: shaded parts, buttons that go down, and the two motions of the garage. */
import { expect, test, type Page } from '@playwright/test';
import { build as bundle } from 'vite';
import { PARTS, type PartId } from '../src/data/parts';
import { tonesOf } from '../src/render/palette';
import {
  add,
  blueprint,
  boxes,
  build,
  card,
  cell,
  centre,
  control,
  dragFor,
  finger,
  freeze,
  gas,
  mouseDrag,
  open,
  openSaved,
  race,
  REF,
  resizeFrozen,
  run,
  gridSave,
  saveText,
  slot,
  startRace,
  distance,
  state,
  touch,
  touchDrag,
  touchMoves,
  trackCard,
  type Point,
} from './helpers';

// Parts: `drawPart` itself, on a canvas with room around the part.

let drawing: string;

test.beforeAll(async () => {
  const built = await bundle({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: { entry: 'src/render/draw-part.ts', name: 'drawing', formats: ['iife'] },
    },
  });
  const [{ output }] = built as unknown as [{ output: [{ code: string }] }];
  drawing = output[0].code;
});

interface Picture {
  /** Every opaque colour in it. */
  seen: string[];
  /** Painted pixels beyond the footprint, the studs or wheel around it, and one more px. */
  outside: number;
  /** The colours at the points asked for, CSS px from the footprint's top-left corner. */
  at: number[][];
}

const picture = (
  page: Page,
  id: PartId,
  side: number,
  points: [number, number][] = [],
): Promise<Picture> =>
  page.evaluate(
    ([part, side, points]) => {
      type Drawing = {
        drawPart(ctx: CanvasRenderingContext2D, part: unknown, x: number, y: number, cell: number): void;
        overhang(part: unknown): number;
      };
      const { drawPart, overhang } = (window as unknown as { drawing: Drawing }).drawing;
      const margin = side * 2;
      const size = margin * 2 + side * 3;
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: size, height: size });
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      drawPart(ctx, part, margin, margin, side);
      const { data } = ctx.getImageData(0, 0, size, size);
      const reach = overhang(part) * side + 1;
      // Only a wheel reaches out on every side; studs stand on top.
      const around = part.kind === 'wheel' ? reach : 1;
      const far = (at: number, cells: number, before: number) =>
        at + 1 <= margin - before || at >= margin + cells * side + around;
      const seen = new Set<string>();
      let outside = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const pixel = i / 4;
        if (far(pixel % size, part.w, around) || far(Math.floor(pixel / size), part.h, reach)) {
          outside++;
        }
        if (data[i + 3] !== 255) continue;
        const hex = (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;
        seen.add(`#${hex.toString(16).padStart(6, '0')}`);
      }
      const at = points.map(([x, y]) => {
        const i = ((margin + y) * size + margin + x) * 4;
        return [...data.slice(i, i + 3)];
      });
      return { seen: [...seen], outside, at };
    },
    [PARTS[id], side, points] as const,
  );

const light = (colour: number[]) => colour.reduce((sum, c) => sum + c, 0);

async function withDrawing(page: Page): Promise<void> {
  await page.goto('about:blank');
  await page.addScriptTag({ content: `${drawing};window.drawing = drawing;` });
}

test('R18 parts: a brick is lit from the top left and has a dark red outline', async ({ page }) => {
  await withDrawing(page);
  const { at } = await picture(page, 'brick-2x1', 64, [
    [64, 32], [64, 8], [121, 32], [64, 56],
    [1, 32], [126, 32], [64, 1], [64, 62],
    [22, -4], [42, -4],
  ]);
  const [middle, top, right, bottom] = at.map(light);
  expect(top).toBeGreaterThan(middle!);
  expect(right).toBeLessThan(middle!);
  expect(bottom).toBeLessThan(middle!);
  const edge = at.slice(4, 8);
  const [red, green, blue] = edge[0]!;
  expect(edge).toEqual(Array(4).fill(edge[0]));
  expect(light(edge[0]!)).toBeLessThan(Math.min(right!, bottom!));
  expect(red).toBeGreaterThan(2 * Math.max(green!, blue!));
  // A stud, from its left to its right.
  expect(light(at[8]!)).toBeGreaterThan(light(at[9]!));
});

test('R18 parts: every part has its light, shade and outline tone and stays inside', async ({
  page,
}) => {
  await withDrawing(page);
  const ids = Object.keys(PARTS) as PartId[];
  expect(ids).toHaveLength(26);
  for (const id of ids) {
    // The garage on a desktop and a phone, and the race in the smallest window.
    for (const side of [64, 38, 12]) {
      const { seen, outside } = await picture(page, id, side);
      expect(outside, `${id} at ${side}`).toBe(0);
      if (side < 64) continue;
      const { light, base, shade, line } = tonesOf(PARTS[id]);
      for (const tone of [light, base, shade, line]) expect(seen, id).toContain(tone);
    }
  }
});

// Buttons.

const box = async (page: Page, selector: string) => (await boxes(page, [selector]))[0]!;
const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate((el) => getComputedStyle(el).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number));

/** Every button has come back up. */
const settled = (page: Page) =>
  page.evaluate(async () => void (await Promise.all(document.getAnimations().map((a) => a.finished))));

const POINTERS = {
  mouse: {
    down: async (page: Page, at: Point) => {
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
    },
    move: (page: Page, at: Point) => page.mouse.move(at.x, at.y),
    up: (page: Page) => page.mouse.up(),
  },
  finger: {
    down: (page: Page, at: Point) => touch(page, 'Start', at),
    move: (page: Page, at: Point) => touch(page, 'Move', at),
    up: (page: Page) => touch(page, 'End'),
  },
};

const RICH = saveText(300, { 'wheel-t1': 1 }, REF);

test('R18 buttons: held ones go down 2 px and darken, by mouse and by finger', async ({ page }) => {
  await open(page);
  await page.evaluate((text) => localStorage.setItem('brick-racer:save', text), RICH);
  await page.reload();
  const check = async (selector: string) => {
    for (const [name, pointer] of Object.entries(POINTERS)) {
      await settled(page);
      const rest = await box(page, selector);
      const colour = await background(page, selector);
      const at = await centre(page, selector);
      await pointer.down(page, at);
      const note = `${selector} by ${name}`;
      expect(await box(page, selector), note).toEqual({ ...rest, y: rest.y + 2 });
      expect(light(await background(page, selector)), note).toBeLessThan(light(colour));
      // Sliding off lifts it, and coming back presses it again.
      await pointer.move(page, { x: rest.x + rest.width / 2, y: rest.y - 30 });
      await expect.poll(() => box(page, selector), note).toEqual(rest);
      expect(await background(page, selector), note).toEqual(colour);
      await pointer.move(page, at);
      await expect(page.locator(selector), note).toHaveAttribute('data-pressed');
      await pointer.move(page, { x: rest.x + rest.width / 2, y: rest.y - 30 });
      await pointer.up(page);
      await expect.poll(() => box(page, selector), note).toEqual(rest);
    }
  };
  await check('#to-settings');
  await check('#to-shop');
  await page.locator('#to-shop').click();
  await check(`${card('bumper-t1')} .pick`);
  // Too dear to buy, but it can be looked at.
  await expect(page.locator(card('motor-t3'))).toHaveAttribute('aria-disabled', 'true');
  await check(`${card('motor-t3')} .pick`);
  await expect(page.locator('[data-selected]')).toHaveCount(0);
  // Let go on it: back up and selected.
  const pick = `${card('bumper-t1')} .pick`;
  const rest = await box(page, pick);
  await page.locator(pick).click();
  await expect(page.locator(card('bumper-t1'))).toHaveAttribute('data-selected');
  await expect.poll(() => box(page, pick)).toEqual(rest);
  await page.locator('#shop-back').click();
  await page.locator('#race').click();
  await check(trackCard('meadow'));
});

test('R18 buttons: disabled ones and empty slots stay up', async ({ page }) => {
  await open(page);
  const check = async (selector: string) => {
    for (const [name, pointer] of Object.entries(POINTERS)) {
      await settled(page);
      const rest = await box(page, selector);
      const colour = await background(page, selector);
      await pointer.down(page, await centre(page, selector));
      expect(await box(page, selector), `${selector} by ${name}`).toEqual(rest);
      expect(await background(page, selector), `${selector} by ${name}`).toEqual(colour);
      await pointer.up(page);
    }
  };
  await check('#race');
  await add(page, mouseDrag, 'seat', 12, 2);
  await check('[data-tray="seat"]');
});

test('R18 buttons: nothing stays pressed after a cancel, a blur, a screen change or disabling', async ({
  page,
}) => {
  await open(page);
  await build(page, mouseDrag);
  const pressed = page.locator('[data-pressed]');
  const settings = await finger(page, '#to-settings', 1);

  await touch(page, 'Start', settings);
  await expect(pressed).toHaveCount(1);
  await touch(page, 'Cancel');
  await expect(pressed).toHaveCount(0);

  await touch(page, 'Start', settings);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(pressed).toHaveCount(0);
  await touch(page, 'Cancel');

  // The screen goes away under a finger that stays.
  const shop = await finger(page, '#to-shop', 2);
  await touch(page, 'Start', shop);
  await touch(page, 'Start', shop, settings);
  await touch(page, 'End', settings);
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await expect(pressed).toHaveCount(0);
  await page.locator('#settings-back').press('Enter');
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await expect(pressed).toHaveCount(0);
  await touch(page, 'Cancel');

  // Race is disabled, and enabled again, while a finger is on it.
  const go = await finger(page, '#race', 3);
  await touch(page, 'Start', go);
  await expect(pressed).toHaveCount(1);
  await mouseDrag(page, await cell(page, 12, 2, 'seat'), await slot(page, 'seat'));
  await expect(page.locator('#race')).toBeDisabled();
  await expect(pressed).toHaveCount(0);
  await add(page, mouseDrag, 'seat', 12, 2);
  await expect(page.locator('#race')).toBeEnabled();
  await expect(pressed).toHaveCount(0);
  await touch(page, 'Cancel');
});

test('R18 buttons: a race control goes down 2 px and is back at once', async ({ page, isMobile }) => {
  const problems = await race(page, dragFor(isMobile));
  const pointer = isMobile ? POINTERS.finger : POINTERS.mouse;
  const selector = control('gas');
  const rest = await box(page, selector);
  for (let i = 0; i < 3; i++) {
    await pointer.down(page, await centre(page, selector));
    await expect(gas(page)).toHaveAttribute('data-on');
    expect(await box(page, selector)).toEqual({ ...rest, y: rest.y + 2 });
    await expect(gas(page)).toHaveCSS('background-color', 'rgb(255, 210, 63)');
    await pointer.up(page);
    expect(await box(page, selector)).toEqual(rest);
  }
  expect(problems).toEqual([]);
});

test('R18 buttons: no press is lost half a pixel inside an edge', async ({ page }) => {
  const problems = await open(page);
  const { x, y, width, height } = await box(page, '#to-settings');
  const [cx, cy] = [x + width / 2, y + height / 2];
  for (const [name, pointer] of Object.entries(POINTERS)) {
    for (const [edge, at] of Object.entries({
      top: { x: cx, y: y + 0.5 },
      bottom: { x: cx, y: y + height - 0.5 },
      left: { x: x + 0.5, y: cy },
      right: { x: x + width - 0.5, y: cy },
    })) {
      for (const hold of [0, 300]) {
        await pointer.down(page, at);
        if (hold) await page.waitForTimeout(hold);
        await pointer.up(page);
        await expect(
          page.locator('[data-screen="settings"]'),
          `${name}, ${edge}, ${hold} ms`,
        ).toBeVisible();
        await page.locator('#settings-back').click();
        await expect(page.locator('[data-screen="garage"]')).toBeVisible();
      }
    }
  }
  expect(problems).toEqual([]);
});

// The garage's motions, on a stopped clock.

const FRAME = 17;
const motion = (page: Page) => page.locator('#stage').getAttribute('data-motion');
const ghost = (page: Page) => page.locator('#ghost');

async function frozenGarage(page: Page, parts: typeof REF = []): Promise<string[]> {
  return openSaved(page, gridSave(0, {}, parts));
}

/** Left and right end of what is drawn in the red of a brick, device px. */
const red = (page: Page) =>
  page.locator('#stage').evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    const copy = document.createElement('canvas');
    Object.assign(copy, { width: canvas.width, height: canvas.height });
    const ctx = copy.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(canvas, 0, 0);
    const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let [left, right] = [Infinity, -Infinity];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 0xe8 || data[i + 1] !== 0x55 || data[i + 2] !== 0x3d) continue;
      const x = (i / 4) % width;
      [left, right] = [Math.min(left, x), Math.max(right, x)];
    }
    return { left, right };
  });

/** The motion ends in time, everything is at rest and no more frames are asked for. */
async function expectEnds(page: Page): Promise<void> {
  await run(page, 250 + FRAME);
  expect(await motion(page)).toBeNull();
  await expect(ghost(page)).toBeHidden();
  await page.evaluate(() => {
    const seen = window as unknown as { frames: number };
    const real = window.requestAnimationFrame;
    seen.frames = 0;
    window.requestAnimationFrame = (callback) => {
      seen.frames++;
      return real(callback);
    };
  });
  await run(page, 500);
  expect(await page.evaluate(() => (window as unknown as { frames: number }).frames)).toBe(0);
}

test('R18 motion: a placed and a moved part snap in', async ({ page, isMobile }) => {
  const drag = dragFor(isMobile);
  const problems = await frozenGarage(page);
  await add(page, drag, 'brick-2x1', 11, 1);
  expect(await motion(page)).toBe('snap');
  // The build is there before the motion is over.
  expect(await blueprint(page)).toEqual([{ id: 'brick-2x1', x: 11, y: 1 }]);
  await run(page, 50);
  const large = await red(page);
  await expectEnds(page);
  const rest = await red(page);
  expect(large.left).toBeLessThan(rest.left);
  expect(large.right).toBeGreaterThan(rest.right);

  await drag(page, await cell(page, 11, 1), await cell(page, 13, 1));
  expect(await motion(page)).toBe('snap');
  expect(await blueprint(page)).toEqual([{ id: 'brick-2x1', x: 13, y: 1 }]);
  await expectEnds(page);
  expect(problems).toEqual([]);
});

test('R18 motion: a refused drop on the grid wobbles', async ({ page, isMobile }) => {
  const drag = dragFor(isMobile);
  const problems = await frozenGarage(page, [['brick-2x1', 11, 1], ['motor-small', 11, 2]]);
  const before = await state(page);

  // From the tray: the ghost, where it was dropped.
  const at = await cell(page, 16, 6);
  await add(page, drag, 'brick-2x1', 16, 6);
  expect(await motion(page)).toBe('wobble');
  await expect(ghost(page)).toBeVisible();
  const middles: number[] = [];
  for (let i = 0; i < 10; i++) {
    const { x, width } = (await ghost(page).boundingBox())!;
    middles.push(x + width / 2 - at.x);
    await run(page, 20);
  }
  const side = Number(await page.locator('#stage').getAttribute('data-grid-cell'));
  expect(Math.max(...middles)).toBeGreaterThan(0.05 * side);
  expect(Math.min(...middles)).toBeLessThan(-0.03 * side);
  expect(Math.max(...middles.map(Math.abs))).toBeLessThan(0.13 * side);
  await expectEnds(page);

  // A placed part: at its old place, without a ghost.
  const rest = await red(page);
  await drag(page, await cell(page, 11, 1), await cell(page, 16, 6));
  expect(await motion(page)).toBe('wobble');
  await expect(ghost(page)).toBeHidden();
  await run(page, 34);
  const moved = await red(page);
  expect(moved.left).toBeGreaterThan(rest.left);
  expect(moved.right).toBeGreaterThan(rest.right);
  await expectEnds(page);
  expect(await red(page)).toEqual(rest);
  expect(await state(page)).toEqual(before);
  expect(problems).toEqual([]);
});

/** The red of the refusal on the stage, device px: of the cross at the cells' corner, and of the dashes. */
const refusal = (page: Page, x: number, y: number, w = 2) =>
  page.locator('#stage').evaluate(
    (el, [x, y, w]) => {
      const canvas = el as HTMLCanvasElement;
      const copy = document.createElement('canvas');
      Object.assign(copy, { width: canvas.width, height: canvas.height });
      const ctx = copy.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(canvas, 0, 0);
      const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const ratio = canvas.width / canvas.clientWidth;
      const side = Number(canvas.dataset.gridCell);
      const corner = [
        Number(canvas.dataset.gridLeft) + (x + w) * side,
        Number(canvas.dataset.gridTop) + (12 - y - 1) * side,
      ] as const;
      let [cross, dashes] = [0, 0];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] !== 0xb3 || data[i + 1] !== 0x00 || data[i + 2] !== 0x1b) continue;
        const px = ((i / 4) % width) / ratio;
        const py = Math.floor(i / 4 / width) / ratio;
        if (Math.hypot(px - corner[0], py - corner[1]) < side * 0.3) cross++;
        else dashes++;
      }
      return { cross, dashes };
    },
    [x, y, w] as const,
  );
const NO_REFUSAL = { cross: 0, dashes: 0 };

test('R18 motion: a refused drop stays marked while it wobbles', async ({ page, isMobile }) => {
  const problems = await frozenGarage(page, [['brick-2x1', 11, 1], ['motor-small', 11, 2]]);
  const pointer = isMobile ? POINTERS.finger : POINTERS.mouse;
  const target = await cell(page, 11, 1);
  /** From the tray, and the placed motor; each onto the brick. */
  for (const [from, w] of [
    [await slot(page, 'brick-2x1'), 2],
    [await cell(page, 11, 2, 'motor-small'), 1],
  ] as const) {
    const tray = w === 2;
    // In the middle of the cells it would take.
    const to = tray ? target : await cell(page, 11, 1, 'motor-small');
    await pointer.down(page, from);
    await pointer.move(page, to);
    const dragged = await refusal(page, 11, 1, w);
    expect(dragged.cross).toBeGreaterThan(20);
    expect(dragged.dashes).toBeGreaterThan(20);
    await expect(ghost(page)).toHaveCSS('opacity', '0.7');
    await pointer.up(page);
    for (let at = 0; at < 200; at += 50) {
      expect(await motion(page)).toBe('wobble');
      const still = await refusal(page, 11, 1, w);
      // But for soft edge pixels: under the cross lies the part's pale origin, then the part itself.
      expect(Math.abs(still.cross - dragged.cross), `${at} ms`).toBeLessThanOrEqual(3);
      // The wobbling part is drawn under the frame, so its dashes are all there.
      expect(still.dashes, `${at} ms`).toBe(dragged.dashes);
      if (tray) await expect(ghost(page)).toHaveCSS('opacity', '1');
      else await expect(ghost(page)).toBeHidden();
      await run(page, 50);
    }
    await expectEnds(page);
    expect(await refusal(page, 11, 1, w)).toEqual(NO_REFUSAL);
  }

  // Dropped up and to the right the ghost lies over the cross, which shows on it, and stands still.
  const onGhost = () =>
    ghost(page).evaluate((el) => {
      const { width, height } = el as HTMLCanvasElement;
      const ratio = window.devicePixelRatio;
      const copy = document.createElement('canvas');
      Object.assign(copy, { width, height });
      const ctx = copy.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(el as HTMLCanvasElement, 0, 0);
      const { data } = ctx.getImageData(0, 0, width, height);
      let [right, count] = [-Infinity, 0];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] !== 0xb3 || data[i + 1] !== 0x00 || data[i + 2] !== 0x1b) continue;
        [right, count] = [Math.max(right, (i / 4) % width), count + 1];
      }
      return { right: el.getBoundingClientRect().left + right / ratio, count };
    });
  const side = Number(await page.locator('#stage').getAttribute('data-grid-cell'));
  await pointer.down(page, await slot(page, 'brick-2x1'));
  await pointer.move(page, { x: target.x + 0.4 * side, y: target.y - 0.4 * side });
  expect((await onGhost()).count).toBe(0);
  await pointer.up(page);
  const rights: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { right, count } = await onGhost();
    expect(count).toBeGreaterThan(side);
    rights.push(right);
    await run(page, 40);
  }
  expect(Math.max(...rights) - Math.min(...rights)).toBeLessThan(1.5);
  await expectEnds(page);

  // A drag begun in mid-wobble: nothing is left over.
  await add(page, dragFor(isMobile), 'brick-2x1', 11, 1);
  expect(await motion(page)).toBe('wobble');
  await pointer.down(page, await slot(page, 'wheel-small'));
  await pointer.move(page, await slot(page, 'seat'));
  expect(await refusal(page, 11, 1)).toEqual(NO_REFUSAL);
  await expect(ghost(page)).toHaveCSS('opacity', '0.7');
  expect((await onGhost()).count).toBe(0);
  await pointer.up(page);

  // Cut short, and no wobble at all.
  await add(page, dragFor(isMobile), 'brick-2x1', 11, 1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await refusal(page, 11, 1)).toEqual(NO_REFUSAL);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await add(page, dragFor(isMobile), 'brick-2x1', 11, 1);
  expect(await refusal(page, 11, 1)).toEqual(NO_REFUSAL);
  expect(problems).toEqual([]);
});

test('R18 motion: removal, cancel, a miss and a drop in place stay calm', async ({ page }) => {
  const problems = await frozenGarage(page, [['brick-2x1', 11, 1], ['motor-small', 16, 6]]);
  await page.evaluate(() => {
    const seen = window as unknown as { motions: number };
    seen.motions = 0;
    new MutationObserver((records) => (seen.motions += records.length)).observe(
      document.querySelector('#stage')!,
      { attributeFilter: ['data-motion'] },
    );
  });
  const away = await slot(page, 'seat');
  const brick = await cell(page, 11, 1);
  // The motor is loose: not even its own cells would be allowed as a new place.
  const loose = await cell(page, 16, 6, 'motor-small');
  for (const drag of [mouseDrag, touchDrag]) {
    await drag(page, brick, { x: brick.x + 3, y: brick.y });
    await drag(page, loose, { x: loose.x + 3, y: loose.y });
    await drag(page, await slot(page, 'brick-2x1'), away);
  }
  await touch(page, 'Start', brick);
  await touchMoves(page, brick, await cell(page, 14, 5));
  await touch(page, 'Cancel');
  expect(await blueprint(page)).toHaveLength(2);
  await mouseDrag(page, brick, away);
  expect(await blueprint(page)).toHaveLength(1);
  await run(page, 100);
  expect(await page.evaluate(() => (window as unknown as { motions: number }).motions)).toBe(0);
  expect(problems).toEqual([]);
});

test('R18 motion: a reload during a snap keeps the part', async ({ page, isMobile }) => {
  const problems = await frozenGarage(page);
  await add(page, dragFor(isMobile), 'brick-2x1', 11, 1);
  expect(await motion(page)).toBe('snap');
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await blueprint(page)).toEqual([{ id: 'brick-2x1', x: 11, y: 1 }]);
  expect(problems).toEqual([]);
});

test('R18 motion: a drag during a wobble shows and places the new part', async ({
  page,
  isMobile,
}) => {
  const problems = await frozenGarage(page, [['brick-2x1', 11, 1]]);
  await add(page, dragFor(isMobile), 'brick-2x1', 16, 6);
  expect(await motion(page)).toBe('wobble');
  const wide = (await ghost(page).boundingBox())!;

  const pointer = isMobile ? POINTERS.finger : POINTERS.mouse;
  const to = await cell(page, 11, 0, 'wheel-small');
  await pointer.down(page, await slot(page, 'wheel-small'));
  await pointer.move(page, to);
  expect(await motion(page)).toBeNull();
  const small = (await ghost(page).boundingBox())!;
  const side = Number(await page.locator('#stage').getAttribute('data-grid-cell'));
  expect(small.width).toBeCloseTo(side, 0);
  expect(small.width).toBeLessThan(wide.width);
  // The old motion doesn't pull at the new ghost.
  await run(page, 100);
  expect(await ghost(page).boundingBox()).toEqual(small);
  await pointer.up(page);
  expect(await blueprint(page)).toContainEqual({ id: 'wheel-small', x: 11, y: 0 });
  await expectEnds(page);
  expect(problems).toEqual([]);
});

test('R18 motion: a tap, a resize or a blur during a wobble ends it', async ({ page }) => {
  const problems = await frozenGarage(page, [['brick-2x1', 11, 1]]);
  const size = page.viewportSize()!;
  const wobble = async () => {
    const from = await slot(page, 'brick-2x1');
    const to = await cell(page, 16, 6);
    await touch(page, 'Start', from);
    // Lifts while still moving, which Chrome may take for a fling.
    await touch(page, 'Move', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    await touch(page, 'Move', to);
    await touch(page, 'End');
    expect(await motion(page)).toBe('wobble');
  };
  const calm = async () => {
    expect(await motion(page)).toBeNull();
    await expect(ghost(page)).toBeHidden();
  };

  await wobble();
  await touch(page, 'Start', await centre(page, '#to-settings'));
  await touch(page, 'End');
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await calm();
  await page.locator('#settings-back').click();
  await calm();

  await wobble();
  await resizeFrozen(page, size.width - 60, size.height - 20);
  await calm();
  await wobble();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await calm();
  expect(await blueprint(page)).toHaveLength(1);
  expect(problems).toEqual([]);
});

test('R18 reduced motion: no snap, wobble or transition, and the garage works', async ({
  page,
  isMobile,
}) => {
  const drag = dragFor(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await frozenGarage(page);
  await add(page, drag, 'brick-2x1', 9, 1);
  expect(await motion(page)).toBeNull();
  await add(page, drag, 'brick-2x1', 16, 6);
  expect(await motion(page)).toBeNull();
  await expect(ghost(page)).toBeHidden();

  const durations = await page
    .locator('button')
    .evaluateAll((all) => all.map((el) => getComputedStyle(el).transitionDuration));
  expect(durations.length).toBeGreaterThan(20);
  expect(new Set(durations)).toEqual(new Set(['0s']));
  // A pressed button still moves, at once both ways.
  const rest = await box(page, '#to-settings');
  await page.mouse.move(rest.x + 9, rest.y + 9);
  await page.mouse.down();
  expect((await box(page, '#to-settings')).y).toBe(rest.y + 2);
  await page.mouse.move(rest.x + 9, rest.y - 30);
  expect(await box(page, '#to-settings')).toEqual(rest);
  await page.mouse.up();

  await build(page, drag, REF.slice(1));
  await startRace(page);
  await page.keyboard.down('ArrowRight');
  await run(page, 2000);
  expect(await distance(page)).toBeGreaterThan(3);
  await page.keyboard.up('ArrowRight');

  // Read when a motion starts, not once at the start.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('#back').click();
  await run(page, 600);
  await page.locator('#to-garage').click();
  await add(page, drag, 'brick-2x1', 16, 6);
  expect(await motion(page)).toBe('wobble');
  expect(problems).toEqual([]);
});
