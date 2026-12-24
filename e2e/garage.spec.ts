import { devices, expect, test, type Page } from '@playwright/test';
import {
  STARTER,
  GRID_HEIGHT,
  open,
  cell,
  slot,
  mouseDrag,
  touch,
  touchMoves,
  touchDrag,
  dragFor,
  blueprint,
  counts,
  state,
  add,
  build,
  resize,
  type Point,
  type Drag,
  startRace,
} from './helpers';

async function looseNames(page: Page): Promise<string[]> {
  const parts = await blueprint(page);
  const loose: number[] = JSON.parse((await page.locator('#stage').getAttribute('data-loose'))!);
  return loose.map((i) => `${parts[i]!.id} ${parts[i]!.x},${parts[i]!.y}`).sort();
}

const needs = (page: Page) =>
  page
    .locator('#race [data-missing]')
    .evaluateAll((icons) => icons.map((i) => (i as HTMLElement).dataset.missing));

/** A picture of a few pixels in the upper left part of a cell. */
async function pixel(page: Page, x: number, y: number): Promise<string> {
  const at = await cell(page, x, y, 'motor-small');
  const shot = await page.screenshot({ clip: { x: at.x - 8, y: at.y - 8, width: 1, height: 1 } });
  return shot.toString('base64');
}

test('a new game shows an empty grid, the starter parts and what the car needs', async ({ page }) => {
  const problems = await open(page);

  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await expect(page.locator('[data-screen="race"]')).toBeHidden();
  expect(await state(page)).toEqual({ parts: [], counts: STARTER });
  await expect(page.locator('#race')).toBeDisabled();
  expect(await needs(page)).toEqual(['seat', 'wheel', 'motor', 'battery']);
  await expect(page.locator('[data-problem]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

for (const [name, drag, type] of [
  ['mouse', mouseDrag, 'mouse'],
  ['touch', touchDrag, 'touch'],
] as const) {
  test(`a brick dragged from the tray by ${name} lands on the cell`, async ({ page }) => {
    const problems = await open(page);
    await page.evaluate(() => {
      window.addEventListener('pointerdown', (e) => (document.body.dataset.pointer = e.pointerType));
    });
    const before = await pixel(page, 11, 1);

    await add(page, drag, 'brick-2x1', 11, 1);

    await expect(page.locator('body')).toHaveAttribute('data-pointer', type);
    expect(await blueprint(page)).toEqual([{ id: 'brick-2x1', x: 11, y: 1 }]);
    expect((await counts(page))['brick-2x1']).toBe(5);
    expect(await pixel(page, 11, 1)).not.toBe(before);
    await expect(page.locator('#ghost')).toBeHidden();
    expect(problems).toEqual([]);
  });
}

test('a part that overlaps or only touches a corner is refused', async ({ page, isMobile }) => {
  const problems = await open(page);
  const drag = dragFor(isMobile);
  await add(page, drag, 'brick-2x1', 11, 1);
  const before = await state(page);

  for (const [x, y] of [[11, 1], [15, 5], [13, 2]] as const) {
    await add(page, drag, 'brick-2x1', x, y);
    expect(await state(page), `drop at ${x},${y}`).toEqual(before);
  }
  expect(problems).toEqual([]);
});

test('a placed part moves, stays on a refused move and goes back to the tray', async ({
  page,
  isMobile,
}) => {
  const problems = await open(page);
  const drag = dragFor(isMobile);
  await add(page, drag, 'brick-2x1', 11, 1);
  await add(page, drag, 'motor-small', 11, 2);
  const brick = { id: 'brick-2x1', x: 11, y: 1 };

  await drag(page, await cell(page, 11, 2, 'motor-small'), await cell(page, 13, 1, 'motor-small'));
  expect(await blueprint(page)).toEqual([brick, { id: 'motor-small', x: 13, y: 1 }]);
  const moved = await state(page);

  // Onto the brick, then onto nothing.
  for (const [x, y] of [[11, 1], [16, 6]] as const) {
    await drag(page, await cell(page, 13, 1, 'motor-small'), await cell(page, x, y, 'motor-small'));
    expect(await state(page)).toEqual(moved);
  }

  await drag(page, await cell(page, 13, 1, 'motor-small'), await slot(page, 'seat'));
  expect(await blueprint(page)).toEqual([brick]);
  expect((await counts(page))['motor-small']).toBe(1);
  expect(problems).toEqual([]);
});

test('nothing happens when dragging from an empty slot', async ({ page, isMobile }) => {
  const problems = await open(page);
  const drag = dragFor(isMobile);
  await add(page, drag, 'seat', 12, 2);
  const before = await state(page);

  await drag(page, await slot(page, 'seat'), await cell(page, 13, 2, 'seat'));

  expect(await state(page)).toEqual(before);
  await expect(page.locator('#ghost')).toBeHidden();
  expect(problems).toEqual([]);
});

test('Race needs every required part', async ({ page, isMobile }) => {
  const problems = await open(page);
  const drag = dragFor(isMobile);
  await build(page, drag);
  await expect(page.locator('#race')).toBeEnabled();
  await expect(page.locator('#race [data-missing], #race [data-problem]')).toHaveCount(0);

  const tray = () => slot(page, 'brick-2x1');
  for (const [kind, taken] of [
    ['seat', [['seat', 12, 2]]],
    ['motor', [['motor-small', 10, 2]]],
    ['battery', [['battery-small', 14, 2]]],
    ['wheel', [['wheel-small', 9, 0], ['wheel-small', 14, 0]]],
  ] as const) {
    for (const [id, x, y] of taken) await drag(page, await cell(page, x, y, id), await tray());
    await expect(page.locator('#race')).toBeDisabled();
    expect(await needs(page)).toEqual([kind]);
    for (const [id, x, y] of taken) await add(page, drag, id, x, y);
    await expect(page.locator('#race')).toBeEnabled();
  }
  expect(problems).toEqual([]);
});

test('taking out the middle brick leaves the rest loose', async ({ page, isMobile }) => {
  const problems = await open(page);
  const drag = dragFor(isMobile);
  await build(page, drag);
  const before = await pixel(page, 13, 1);

  await drag(page, await cell(page, 11, 1), await slot(page, 'brick-2x1'));

  expect(await blueprint(page)).toHaveLength(7);
  expect(await looseNames(page)).toEqual([
    'battery-small 14,2',
    'brick-2x1 13,1',
    'seat 12,2',
    'wheel-small 14,0',
  ]);
  expect(await pixel(page, 13, 1)).not.toBe(before);
  await expect(page.locator('#race')).toBeDisabled();
  await expect(page.locator('#race [data-problem="loose"]')).toHaveCount(1);
  expect(await needs(page)).toEqual([]);

  await add(page, drag, 'brick-2x1', 11, 1);
  expect(await looseNames(page)).toEqual([]);
  await expect(page.locator('#race')).toBeEnabled();
  expect(problems).toEqual([]);
});

test('Race shows the built car and back returns to the same garage', async ({ page, isMobile }) => {
  const problems = await open(page);
  await build(page, dragFor(isMobile));
  const before = await state(page);
  const press = (selector: string) =>
    isMobile ? page.locator(selector).tap() : page.locator(selector).click();

  await startRace(page, press);
  await expect(page.locator('[data-screen="race"]')).toBeVisible();
  await expect(page.locator('[data-screen="garage"]')).toBeHidden();
  expect(await blueprint(page)).toEqual(before.parts);

  await press('#back');
  await expect(page.locator('[data-screen="results"]')).toBeVisible();
  await expect(page.locator('#to-garage')).toBeEnabled();
  await press('#to-garage');
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await expect(page.locator('[data-screen="race"]')).toBeHidden();
  expect(await state(page)).toEqual(before);
  expect(problems).toEqual([]);
});

test('a tap just outside the grid keeps the part it grabs', async ({ page, isMobile }) => {
  const problems = await open(page);
  const drag = dragFor(isMobile);
  /** To the left edge of the grid: a resize keeps the middle. */
  const toLeft = async () => {
    const empty = await cell(page, 8, 5);
    const side = Number(await page.locator('#stage').getAttribute('data-grid-cell'));
    await drag(page, empty, { x: empty.x + 7 * side, y: empty.y });
  };
  await toLeft();
  await add(page, drag, 'wheel-small', 0, 0);
  const before = await state(page);
  const grid = () =>
    page.locator('#stage').evaluate((el) => {
      const d = (el as HTMLElement).dataset;
      return { left: Number(d.gridLeft), top: Number(d.gridTop), side: Number(d.gridCell) };
    });
  /** Press and release without moving. */
  const tap = async (at: Point) => {
    if (isMobile) {
      await touch(page, 'Start', at);
      await touch(page, 'End');
    } else {
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.mouse.up();
    }
  };

  for (const [width, height, below] of [
    [568, 320, [2, 4, 7]],
    [863, 360, [2]],
  ] as const) {
    await resize(page, width, height);
    await toLeft();
    const g = await grid();
    const at = await cell(page, 0, 0, 'wheel-small');
    for (const dy of below) {
      await tap({ x: at.x, y: g.top + GRID_HEIGHT * g.side + dy });
      expect(await state(page), `${width}: ${dy} px below`).toEqual(before);
    }
    await tap({ x: g.left - 2, y: at.y });
    expect(await state(page), `${width}: 2 px left`).toEqual(before);
  }

  // A short drag along the strip below the grid moves the part.
  await resize(page, 568, 320);
  await toLeft();
  const g = await grid();
  expect(g.left).toBeGreaterThan(0);
  const from = { x: g.left + g.side / 2, y: g.top + GRID_HEIGHT * g.side + 4 };
  await drag(page, from, { x: from.x + g.side, y: from.y });
  expect(await blueprint(page)).toEqual([{ id: 'wheel-small', x: 1, y: 0 }]);

  // Well outside the grid is still the way back to the tray.
  for (const to of [await slot(page, 'seat'), { x: -40, y: -40 }]) {
    await drag(page, await cell(page, 1, 0, 'wheel-small'), to);
    expect(await state(page)).toEqual({ parts: [], counts: STARTER });
    await add(page, drag, 'wheel-small', 1, 0);
  }
  expect(problems).toEqual([]);
});

test.describe('interrupted drags', () => {
  /** A brick on the grid; the state every interruption must leave alone. */
  async function start(page: Page) {
    const problems = await open(page);
    await add(page, mouseDrag, 'brick-2x1', 11, 1);
    return { problems, before: await state(page) };
  }

  /** The next drag works. */
  async function expectWorking(page: Page, drag: Drag): Promise<void> {
    await expect(page.locator('#ghost')).toBeHidden();
    await add(page, drag, 'motor-small', 11, 2);
    expect(await blueprint(page)).toHaveLength(2);
  }

  test('touchCancel changes nothing', async ({ page }) => {
    const { problems, before } = await start(page);
    for (const from of [await slot(page, 'brick-2x1'), await cell(page, 11, 1)]) {
      const to = await cell(page, 13, 1);
      await touch(page, 'Start', from);
      await touchMoves(page, from, to);
      await touch(page, 'Cancel');
      expect(await state(page)).toEqual(before);
    }
    await expectWorking(page, touchDrag);
    expect(problems).toEqual([]);
  });

  test('a second finger is ignored', async ({ page }) => {
    const { problems, before } = await start(page);
    const from = await cell(page, 11, 1);
    const other = await slot(page, 'seat');
    await touch(page, 'Start', from);
    await touch(page, 'Start', from, other);
    await touch(page, 'Move', from, await cell(page, 13, 1, 'seat'));
    await touch(page, 'End');
    expect(await state(page)).toEqual(before);
    await expectWorking(page, touchDrag);
    expect(problems).toEqual([]);
  });

  test('a resize cancels the drag', async ({ page }) => {
    const { problems, before } = await start(page);
    const size = page.viewportSize()!;
    const from = await cell(page, 11, 1);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(2, 2, { steps: 3 });
    await expect(page.locator('#ghost')).toBeVisible();

    await resize(page, size.width - 60, size.height - 20);
    await expect(page.locator('#ghost')).toBeHidden();
    await page.mouse.up();

    expect(await state(page)).toEqual(before);
    await expectWorking(page, mouseDrag);
    expect(problems).toEqual([]);
  });

  test('releasing outside the window counts as outside the grid', async ({ page }) => {
    const { problems } = await start(page);
    await mouseDrag(page, await cell(page, 11, 1), { x: -40, y: -40 });
    expect(await state(page)).toEqual({ parts: [], counts: STARTER });
    await expect(page.locator('#ghost')).toBeHidden();
    await add(page, mouseDrag, 'brick-2x1', 11, 1);
    expect(await blueprint(page)).toHaveLength(1);
    expect(problems).toEqual([]);
  });
});

test('a phone in portrait shows the turn hint and keeps the car', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL });
  const page = await context.newPage();
  const problems = await open(page);
  const hint = page.locator('#rotate');
  const viewport = page.viewportSize()!;

  await expect(hint).toBeVisible();
  expect(await hint.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  // A drag from where the tray is does nothing: the hint is on top.
  const tray = await slot(page, 'brick-2x1');
  await touchDrag(page, tray, { x: viewport.width / 4, y: viewport.height / 2 });
  expect(await blueprint(page)).toEqual([]);

  await resize(page, viewport.height, viewport.width);
  await expect(hint).toBeHidden();
  await add(page, touchDrag, 'brick-2x1', 11, 1);
  await resize(page, viewport.width, viewport.height);
  await expect(hint).toBeVisible();
  await resize(page, viewport.height, viewport.width);
  await expect(hint).toBeHidden();
  expect(await blueprint(page)).toEqual([{ id: 'brick-2x1', x: 11, y: 1 }]);
  expect(problems).toEqual([]);
  await context.close();
});

test('a narrow desktop window shows no turn hint', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 600, height: 900 },
    hasTouch: false,
    isMobile: false,
    baseURL,
  });
  const page = await context.newPage();
  const problems = await open(page);
  await expect(page.locator('#rotate')).toBeHidden();
  expect(problems).toEqual([]);
  await context.close();
});

// Behaviour can't show this: with nothing to scroll, Chromium sends no `pointercancel`.
test('nothing a finger drags on lets the browser take the gesture', async ({ page }) => {
  const problems = await open(page);
  for (const [selector, count] of [
    ['#stage', 1],
    ['.side', 1],
    ['#zoom', 1],
    ['#zoom button', 2],
    ['[data-tray]', 5],
    ['#rotate', 1],
  ] as const) {
    const actions = await page
      .locator(selector)
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).touchAction));
    expect(actions, selector).toEqual(Array(count).fill('none'));
  }
  expect(problems).toEqual([]);
});

/** Boxes of the grid and the controls, and how far the page can scroll. */
function measure(page: Page) {
  return page.evaluate(() => {
    const side = Number(document.querySelector<HTMLElement>('#stage')!.dataset.gridCell);
    const grid = document.querySelector('#grid-view')!.getBoundingClientRect().toJSON();
    const controls = [...document.querySelectorAll('[data-tray], #race, #zoom button')].map((el) =>
      el.getBoundingClientRect().toJSON(),
    );
    const root = document.documentElement;
    return {
      side,
      boxes: [grid, ...controls] as { x: number; y: number; width: number; height: number }[],
      viewport: [window.innerWidth, window.innerHeight] as const,
      overflow: [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight],
    };
  });
}

async function expectFits(page: Page, minCell: number): Promise<void> {
  // A button still on its way up has a height like 47.99999.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)).then(() => {}));
  const m = await measure(page);
  expect(m.side).toBeGreaterThanOrEqual(minCell);
  expect(m.overflow).toEqual([0, 0]);
  expect(m.boxes).toHaveLength(9);
  m.boxes.forEach((a, i) => {
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.y).toBeGreaterThanOrEqual(0);
    expect(a.x + a.width).toBeLessThanOrEqual(m.viewport[0]);
    expect(a.y + a.height).toBeLessThanOrEqual(m.viewport[1]);
    if (i > 0) expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(48);
    for (const b of m.boxes.slice(i + 1)) {
      const apart =
        a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${JSON.stringify(a)} meets ${JSON.stringify(b)}`).toBe(true);
    }
  });
}

test('everything fits and is big enough to touch', async ({ page, isMobile }) => {
  const problems = await open(page);
  await expectFits(page, isMobile ? 38 : 64);

  await resize(page, 568, 320);
  await expectFits(page, 32);
  // The fullest Race button: every icon at once.
  await add(page, mouseDrag, 'wheel-small', 7, 0);
  await add(page, mouseDrag, 'wheel-small', 8, 0);
  await expect(page.locator('#race [data-problem]')).toHaveCount(1);
  await expectFits(page, 32);

  await build(page, mouseDrag, [['brick-2x1', 9, 0]]);
  await resize(page, 863, 360);
  await expectFits(page, 38);
  expect(problems).toEqual([]);
});

test('the back button is big enough to touch', async ({ page, isMobile }) => {
  const problems = await open(page);
  await build(page, dragFor(isMobile));
  await startRace(page);
  const box = (await page.locator('#back').boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  expect(problems).toEqual([]);
});
