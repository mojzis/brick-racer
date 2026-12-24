/**
 * R14, C16: zoom and pan in the garage, building at every step, v1 saves on the bigger grid. Runs in
 * one project; the phone cases open a phone of their own.
 */
import { blockCar } from '../tests/big-cars';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import {
  add,
  blueprint,
  boxes,
  buy,
  card,
  cell,
  centre,
  expectApart,
  gridSave,
  KEY,
  mouseDrag,
  open,
  press,
  REF,
  resize,
  saveText,
  seed,
  slot,
  startRace,
  state,
  stored,
  touch,
  touchDrag,
  type Drag,
  type Point,
} from './helpers';

test.describe.configure({ mode: 'parallel' });

const CAR = REF.map(([id, x, y]) => ({ id, x, y }));

async function phone(browser: Browser, baseURL: string | undefined, viewport?: { width: number; height: number }) {
  const context = await browser.newContext({
    ...devices['Pixel 7 landscape'],
    ...(viewport && { viewport }),
    baseURL,
  });
  return context.newPage();
}

/** The garage with the starter car. */
async function withCar(page: Page, parts = REF): Promise<string[]> {
  const problems = await open(page);
  await seed(page, gridSave(500, {}, parts));
  return problems;
}

interface Grid {
  left: number;
  top: number;
  side: number;
  step: number;
}
const grid = (page: Page): Promise<Grid> =>
  page.locator('#stage').evaluate((el) => {
    const d = (el as HTMLElement).dataset;
    const [left, top, side, step] = [d.gridLeft, d.gridTop, d.gridCell, d.zoom].map(Number);
    return { left: left!, top: top!, side: side!, step: step! };
  });
const step = async (page: Page) => (await grid(page)).step;
const area = async (page: Page) => (await boxes(page, ['#grid-view']))[0]!;
/** What cell is at a point, fractional, rows from the top. */
const cellsAt = (g: Grid, p: Point) => ({ x: (p.x - g.left) / g.side, y: (p.y - g.top) / g.side });

/** By the buttons; they tell where the ends are. */
async function zoomTo(page: Page, to: number): Promise<void> {
  for (let i = 0; i < 2 && (await step(page)) !== to; i++) {
    await page.locator((await step(page)) < to ? '#zoom-in' : '#zoom-out').click();
  }
  expect(await step(page)).toBe(to);
}

/**
 * Two fingers left and right of a point, from one distance to others without lifting. Returns the
 * step at each of those.
 */
async function pinch(page: Page, at: Point, from: number, ...stops: number[]): Promise<number[]> {
  const two = (d: number) => [
    { x: at.x - d / 2, y: at.y, id: 1 },
    { x: at.x + d / 2, y: at.y, id: 2 },
  ] as const;
  const [first, second] = two(from);
  await touch(page, 'Start', first);
  await touch(page, 'Start', first, second);
  const seen: number[] = [];
  let d = from;
  for (const to of stops) {
    for (let i = 1; i <= 6; i++) await touch(page, 'Move', ...two(d + ((to - d) * i) / 6));
    d = to;
    seen.push(await step(page));
  }
  await touch(page, 'End', two(d)[0]);
  await touch(page, 'End', two(d)[1]);
  return seen;
}

test('C16 on a phone every cell is in the open zoomed out, and as large as before zoomed in', async ({
  browser,
  baseURL,
}) => {
  const page = await phone(browser, baseURL);
  const problems = await withCar(page);
  for (const [width, height, near] of [
    [863, 360, 41],
    [568, 320, 32],
  ] as const) {
    await resize(page, width, height);
    await zoomTo(page, 0);
    const g = await grid(page);
    const cells = { name: 'cells', x: g.left, y: g.top, width: 24 * g.side, height: 12 * g.side };
    expectApart([cells, ...(await boxes(page, ['.side', '#zoom-out', '#zoom-in']))], width, height);
    const view = await area(page);
    expect(g.left).toBeGreaterThanOrEqual(view.x);
    expect(g.top).toBeGreaterThanOrEqual(view.y);
    expect(g.left + cells.width).toBeLessThanOrEqual(view.x + view.width);
    expect(g.top + cells.height).toBeLessThanOrEqual(view.y + view.height);
    await zoomTo(page, 2);
    expect((await grid(page)).side).toBeGreaterThanOrEqual(near);
  }
  expect(problems).toEqual([]);
  await page.context().close();
});

test('R14 a part can be placed in each corner', async ({ page }) => {
  const problems = await open(page);
  await zoomTo(page, 0);
  for (const [x, y] of [[0, 0], [23, 0], [0, 11], [23, 11]] as const) {
    await add(page, mouseDrag, 'motor-small', x, y);
    expect(await blueprint(page)).toEqual([{ id: 'motor-small', x, y }]);
    await mouseDrag(page, await cell(page, x, y, 'motor-small'), await slot(page, 'seat'));
    expect(await blueprint(page)).toEqual([]);
  }
  expect(problems).toEqual([]);
});

for (const [name, mobile] of [['mouse', false], ['finger', true]] as const) {
  test(`R14 the buttons go through three steps and are off at the ends, by ${name}`, async ({
    page: desktop,
    browser,
    baseURL,
  }) => {
    const page = mobile ? await phone(browser, baseURL) : desktop;
    const problems = await withCar(page);
    const [out, nearer] = [page.locator('#zoom-out'), page.locator('#zoom-in')];
    const home = await grid(page);
    expect(home.step).toBe(2);
    await expect(nearer).toBeDisabled();
    const seen = [home.step];
    for (const button of ['#zoom-out', '#zoom-out', '#zoom-in', '#zoom-in']) {
      await press(page, button, mobile);
      seen.push(await step(page));
      if (seen.length === 3) await expect(out).toBeDisabled();
      else await expect(out).toBeEnabled();
    }
    expect(seen).toEqual([2, 1, 0, 1, 2]);
    // The car is where it was.
    expect(await grid(page)).toEqual(home);
    expect(await blueprint(page)).toEqual(CAR);
    expect(problems).toEqual([]);
    if (mobile) await page.context().close();
  });
}

test('R14 a wheel notch is one step at the pointer, a swipe one step, and ctrl does not zoom the page', async ({
  page,
}) => {
  const problems = await withCar(page);
  const at = await cell(page, 12, 3, 'motor-small');
  await page.mouse.move(at.x, at.y);
  const wheel = async (deltaY: number) => {
    const before = await grid(page);
    await page.mouse.wheel(0, deltaY);
    // The event comes with a frame.
    await page.waitForTimeout(60);
    return { before, after: await grid(page) };
  };
  const steps: number[] = [];
  for (const deltaY of [120, 120, 120, -120, -120, -120]) {
    const { before, after } = await wheel(deltaY);
    steps.push(after.step);
    // Across, the grid is wide enough to keep the cell; down, its edge is near.
    if (after.step > 0) {
      expect(Math.abs(cellsAt(after, at).x - cellsAt(before, at).x)).toBeLessThan(before.step === 0 ? 0.1 : 1);
    }
  }
  expect(steps).toEqual([1, 0, 0, 1, 2, 2]);

  // Many small deltas of one swipe.
  await page.waitForTimeout(250);
  for (let i = 0; i < 25; i++) await page.mouse.wheel(0, 9);
  await page.waitForTimeout(60);
  expect(await step(page)).toBe(1);

  await page.waitForTimeout(250);
  await page.keyboard.down('Control');
  expect((await wheel(120)).after.step).toBe(0);
  expect((await wheel(-120)).after.step).toBe(1);
  await page.keyboard.up('Control');
  expect(await page.evaluate(() => [window.visualViewport!.scale, window.innerWidth])).toEqual([1, 1280]);

  // Not over the tray, and not while a part is held.
  const tray = await slot(page, 'seat');
  await page.mouse.move(tray.x, tray.y);
  expect((await wheel(120)).after.step).toBe(1);
  const seat = await cell(page, 12, 2, 'seat');
  await page.mouse.move(seat.x, seat.y);
  await page.mouse.down();
  expect((await wheel(120)).after.step).toBe(1);
  await page.mouse.up();
  expect(await blueprint(page)).toEqual(CAR);
  expect(problems).toEqual([]);
});

test('R14 two fingers zoom in steps, also on a part, and move none', async ({ browser, baseURL }) => {
  const page = await phone(browser, baseURL);
  const problems = await withCar(page);
  // On the bricks, high enough for the bottom edge not to matter much.
  const at = await cell(page, 11, 1);
  const seen = [await step(page)];
  for (const [from, to] of [[200, 140], [200, 140], [200, 140], [140, 200], [140, 200], [140, 200]] as const) {
    const before = await grid(page);
    await pinch(page, at, from, to);
    const after = await grid(page);
    seen.push(after.step);
    if (after.step > before.step) {
      expect(Math.abs(cellsAt(after, at).x - cellsAt(before, at).x)).toBeLessThan(1);
    }
    expect(await blueprint(page)).toEqual(CAR);
    await expect(page.locator('#ghost')).toBeHidden();
  }
  expect(seen).toEqual([2, 1, 0, 0, 1, 2, 2]);
  // A wide one goes through all of them.
  await pinch(page, at, 300, 100);
  expect(await step(page)).toBe(0);
  // Just the wobble of two resting fingers.
  await pinch(page, at, 200, 170);
  await pinch(page, at, 170, 200);
  expect(await step(page)).toBe(0);
  // Past the last step, turning back takes a factor of 1.3 from the farthest, not more.
  for (const [stops, steps] of [
    [[60, 200, 180, 200, 148], [2, 2, 2, 1]],
    [[60, 130, 98], [2, 1]],
    [[60, 85, 63], [1, 1]],
  ] as const) {
    await zoomTo(page, 0);
    expect(await pinch(page, at, ...(stops as unknown as [number, ...number[]])), `${stops}`).toEqual(steps);
  }
  await zoomTo(page, 2);
  expect(await pinch(page, at, 200, 60, 66, 60, 80)).toEqual([0, 0, 0, 1]);
  expect(await blueprint(page)).toEqual(CAR);
  expect(problems).toEqual([]);
  await page.context().close();
});

test('R14 a second finger only pinches on the stage and before a part has moved', async ({
  browser,
  baseURL,
}) => {
  const page = await phone(browser, baseURL);
  const problems = await withCar(page);
  await zoomTo(page, 1);
  const motor = await cell(page, 10, 2, 'motor-small');
  const at = { ...motor, id: 1 };
  const other = { x: motor.x + 60, y: motor.y - 60, id: 2 };

  // Moved by 30 px first: the part goes on, whatever the other finger does.
  await touch(page, 'Start', at);
  await touch(page, 'Move', { ...at, y: at.y - 30 });
  await touch(page, 'Start', { ...at, y: at.y - 30 }, other);
  const away = { x: other.x + 200, y: other.y - 60, id: 2 };
  await touch(page, 'Move', { ...at, y: at.y - 30 }, away);
  expect(await step(page)).toBe(1);
  const to = { ...(await cell(page, 11, 2, 'motor-small')), id: 1 };
  await touch(page, 'Move', to, away);
  await touch(page, 'End', to);
  await touch(page, 'End', away);
  const moved = CAR.map((p) => (p.id === 'motor-small' ? { ...p, x: 11 } : p));
  expect(await blueprint(page)).toEqual(moved);

  // On the tray, with the first on empty grid.
  const empty = { ...(await cell(page, 8, 8, 'motor-small')), id: 1 };
  const tray = { ...(await slot(page, 'brick-2x1')), id: 2 };
  await touch(page, 'Start', empty);
  await touch(page, 'Start', empty, tray);
  await touch(page, 'Move', empty, { ...tray, x: tray.x - 250 });
  expect(await step(page)).toBe(1);
  await touch(page, 'End', { ...tray, x: tray.x - 250 });
  await touch(page, 'End', empty);
  expect(await blueprint(page)).toEqual(moved);

  // One finger of a pinch lifts: the other does nothing until it is up as well.
  const two = [empty, { ...empty, x: empty.x + 100, id: 2 }] as const;
  await touch(page, 'Start', two[0]);
  await touch(page, 'Start', ...two);
  await touch(page, 'End', two[1]);
  const before = await grid(page);
  await touch(page, 'Move', { ...two[0], x: two[0].x + 90 });
  expect(await grid(page)).toEqual(before);
  await touch(page, 'End', { ...two[0], x: two[0].x + 90 });
  await add(page, touchDrag, 'brick-2x1', 9, 2);
  expect(await blueprint(page)).toHaveLength(CAR.length + 1);
  expect(problems).toEqual([]);
  await page.context().close();
});

test('R14 dragging empty grid moves it as far as its edges and no part', async ({
  page: desktop,
  browser,
  baseURL,
}) => {
  const mobile = await phone(browser, baseURL);
  for (const [page, drag] of [[desktop, mouseDrag], [mobile, touchDrag]] as const) {
    const problems = await withCar(page);
    const view = await area(page);
    const from = await cell(page, 8, 5, 'motor-small');
    const start = await grid(page);
    await drag(page, from, { x: from.x + 50, y: from.y + 30 });
    const moved = await grid(page);
    expect(Math.abs(moved.left - start.left - 50)).toBeLessThanOrEqual(1);
    expect(Math.abs(moved.top - start.top - 30)).toBeLessThanOrEqual(1);
    // Back, and against the bottom edge.
    await drag(page, from, { x: from.x - 50, y: from.y - 90 });
    const back = await grid(page);
    expect(Math.abs(back.left - start.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.top - start.top)).toBeLessThanOrEqual(1);

    // Far more than there is.
    const margin = 0.65 * start.side;
    const right = (g: Grid) => g.left + 24 * g.side;
    for (let i = 0; i < 4; i++) await drag(page, { x: view.x + 15, y: view.y + 15 }, { x: view.x + 600, y: view.y + 340 });
    let g = await grid(page);
    expect(Math.abs(g.left - view.x - margin)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(g.top - view.y - margin)).toBeLessThanOrEqual(1.5);
    for (let i = 0; i < 4; i++) {
      const low = { x: view.x + view.width - 5, y: view.y + 15 };
      await drag(page, low, { x: low.x - 600, y: low.y });
    }
    g = await grid(page);
    expect(Math.abs(view.x + view.width - margin - right(g))).toBeLessThanOrEqual(1.5);

    await zoomTo(page, 0);
    // The first movement after a button counts whole, though the wished middle lay past the edge.
    await seed(page, gridSave(500, {}, REF));
    await press(page, '#zoom-out', page === mobile);
    const out = await grid(page);
    const free = await cell(page, 6, 6, 'motor-small');
    const down = Math.min(40, view.y + 0.65 * out.side - out.top);
    expect(down).toBeGreaterThan(20);
    if (page === mobile) {
      await touch(page, 'Start', free);
      await touch(page, 'Move', { x: free.x, y: free.y + 40 });
      await touch(page, 'End');
    } else await mouseDrag(page, free, { x: free.x, y: free.y + 40 });
    expect(Math.abs((await grid(page)).top - out.top - down)).toBeLessThanOrEqual(1);

    await zoomTo(page, 0);
    const whole = await grid(page);
    await drag(page, await cell(page, 4, 9), await cell(page, 12, 5));
    expect(await grid(page)).toEqual(whole);
    expect(await blueprint(page)).toEqual(CAR);
    expect(problems).toEqual([]);
  }
  await mobile.context().close();
});

test('R14 parts are placed, moved, refused and removed at every step and after a pan', async ({
  page: desktop,
  browser,
  baseURL,
}) => {
  const mobile = await phone(browser, baseURL);
  const work = async (page: Page, drag: Drag) => {
    const place = (x: number, y: number) => cell(page, x, y, 'motor-small');
    const at = async () => (await blueprint(page)).filter((p) => p.id === 'motor-small');
    await add(page, drag, 'motor-small', 10, 2);
    expect(await at()).toEqual([{ id: 'motor-small', x: 10, y: 2 }]);
    await drag(page, await place(10, 2), await place(13, 2));
    expect(await at()).toEqual([{ id: 'motor-small', x: 13, y: 2 }]);
    // Onto the battery, then into the air.
    for (const [x, y] of [[14, 2], [10, 4]] as const) {
      await drag(page, await place(13, 2), await place(x, y));
      expect(await at()).toEqual([{ id: 'motor-small', x: 13, y: 2 }]);
    }
    await drag(page, await place(13, 2), await slot(page, 'seat'));
    expect(await at()).toEqual([]);
  };
  for (const [page, drag] of [[desktop, mouseDrag], [mobile, touchDrag]] as const) {
    const problems = await withCar(page, REF.filter(([id]) => id !== 'motor-small'));
    for (const to of [2, 1, 0]) {
      await zoomTo(page, to);
      const before = await grid(page);
      await work(page, drag);
      // A drop doesn't move the view.
      expect(await grid(page)).toEqual(before);
    }
    await zoomTo(page, 2);
    const from = await cell(page, 9, 5, 'motor-small');
    await drag(page, from, { x: from.x - 43, y: from.y - 27 });
    await drag(page, from, { x: from.x + 11, y: from.y + 20 });
    await work(page, drag);
    expect(problems).toEqual([]);
  }
  await mobile.context().close();
});

test('R14 nothing is dropped on or taken from cells under the tray and the buttons', async ({
  browser,
  baseURL,
}) => {
  const page = await phone(browser, baseURL);
  const problems = await withCar(page);
  const view = await area(page);
  /** Moves the grid so that the left edge of a column is at `x`. */
  const bring = async (column: number, x: number) => {
    const g = await grid(page);
    const dx = x - (g.left + column * g.side);
    const from = { x: dx < 0 ? view.x + view.width - 10 : view.x + 10, y: view.y + 20 };
    await touchDrag(page, from, { x: from.x + dx, y: from.y });
    const now = await grid(page);
    expect(Math.abs(now.left + column * now.side - x)).toBeLessThanOrEqual(1);
  };

  // The cells right of the car, which would take a part, lie under the tray.
  await bring(15, view.x + view.width - 5);
  const hidden = await cell(page, 15, 1, 'motor-small');
  const [side] = await boxes(page, ['.side']);
  expect(hidden.x).toBeGreaterThan(side!.x);
  await touchDrag(page, await slot(page, 'brick-2x1'), hidden);
  expect(await blueprint(page)).toEqual(CAR);
  await expect(page.locator('#stage')).not.toHaveAttribute('data-motion');
  await touchDrag(page, await cell(page, 14, 2, 'battery-small'), { x: hidden.x, y: hidden.y - 41 });
  expect(await blueprint(page)).toEqual(CAR.filter((p) => p.id !== 'battery-small'));

  // In view the same cells take them.
  await bring(15, view.x + view.width - 100);
  await add(page, touchDrag, 'battery-small', 15, 1);
  expect((await blueprint(page)).at(-1)).toEqual({ id: 'battery-small', x: 15, y: 1 });

  // Another car, its rear under the zoom buttons: a press between them takes nothing.
  await seed(page, gridSave(0, {}, REF.map(([id, x, y]) => [id, x - 7, y])));
  await bring(2, view.x - 50);
  const before = await state(page);
  const [out, nearer] = await boxes(page, ['#zoom-out', '#zoom-in']);
  const gap = { x: out!.x + 24, y: (nearer!.y + nearer!.height + out!.y) / 2 };
  const drop = await slot(page, 'seat');
  await touchDrag(page, gap, drop);
  await touchDrag(page, { x: out!.x + 24, y: view.y + view.height - 30 }, drop);
  expect(await state(page)).toEqual(before);
  await touchDrag(page, await slot(page, 'brick-2x1'), { x: out!.x + 24, y: view.y + view.height - 100 });
  expect(await state(page)).toEqual(before);
  expect(problems).toEqual([]);
  await page.context().close();
});

test('R14 a press and release on a part cut by the edge changes nothing', async ({ page }) => {
  const problems = await withCar(page);
  await resize(page, 568, 320);
  const view = await area(page);
  const [right, bottom] = [view.x + view.width, view.y + view.height];
  const tap = async (x: number, y: number) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(page.locator('#ghost')).toBeVisible();
    await page.mouse.up();
    expect(await blueprint(page), `${x},${y}`).toEqual(CAR);
  };
  const g = await grid(page);
  const from = { x: view.x + 100, y: view.y + 20 };
  // The bricks' row, cut by the right and then by the left edge.
  const y = g.top + 10.5 * g.side;
  await mouseDrag(page, from, { x: from.x + right - (g.left + 12.5 * g.side), y: from.y });
  await tap(right - 1, y);
  const now = await grid(page);
  await mouseDrag(page, from, { x: from.x + view.x - (now.left + 11.5 * g.side), y: from.y });
  await tap(view.x + 1, y);
  // The wheels, cut by the bottom edge, and the seat by the top one.
  const x = async (column: number) => (await grid(page)).left + (column + 0.5) * g.side;
  await mouseDrag(page, from, { x: from.x, y: from.y + 1.75 * g.side });
  await tap(await x(14), bottom - 1);
  await zoomTo(page, 2);
  expect(problems).toEqual([]);
});

test('R14 the garage opens on the car, again when it is shown again, not after a drop', async ({
  page,
}) => {
  const problems = await withCar(page);
  const home = await grid(page);
  const from = await cell(page, 8, 5, 'motor-small');
  const leave = async () => {
    await mouseDrag(page, from, { x: from.x + 90, y: from.y });
    await zoomTo(page, 1);
    expect(await grid(page)).not.toEqual(home);
  };
  await leave();
  await page.locator('#to-settings').click();
  await page.locator('#settings-back').click();
  expect(await grid(page)).toEqual(home);

  // A car as wide as the grid opens with all of it in view.
  const long: typeof REF = Array.from({ length: 12 }, (_, i) => ['brick-2x1', 2 * i, 0]);
  await seed(page, gridSave(0, { 'brick-2x1': 12 }, long));
  expect(await blueprint(page)).toHaveLength(12);
  expect(await step(page)).toBe(0);
  // The middle one is grid middle after a start over: near, at the bottom.
  await page.locator('#to-settings').click();
  await page.locator('#start-over').click();
  const hold = await centre(page, '#start-over-hold');
  await page.mouse.move(hold.x, hold.y);
  await page.mouse.down();
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await page.mouse.up();
  const g = await grid(page);
  const view = await area(page);
  expect(g.step).toBe(2);
  expect(Math.abs(g.left + 12 * g.side - view.x - view.width / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(view.y + view.height - g.top - 12.65 * g.side)).toBeLessThanOrEqual(1);
  expect(problems).toEqual([]);
});

test('R14 blur, a turn and a cancel end a pan or a pinch, and the next drag works', async ({
  browser,
  baseURL,
}) => {
  const page = await phone(browser, baseURL);
  const problems = await withCar(page);
  const at = { ...(await cell(page, 8, 5, 'motor-small')), id: 1 };
  const other = { ...at, x: at.x + 120, id: 2 };
  const ends = [
    () => page.evaluate(() => window.dispatchEvent(new Event('blur'))),
    async () => {
      await resize(page, 360, 863);
      await resize(page, 863, 360);
    },
    () => touch(page, 'Cancel'),
  ];
  for (const [i, end] of ends.entries()) {
    for (const fingers of [[at], [at, other]]) {
      await touch(page, 'Start', at);
      if (fingers.length === 2) await touch(page, 'Start', ...fingers);
      await end();
      const before = await grid(page);
      if (i < 2) {
        await touch(page, 'Move', ...fingers.map((f) => ({ ...f, x: f.x + 80 * (f.id === 1 ? -1 : 1) })));
        expect(await grid(page), `${i}`).toEqual(before);
        for (const f of fingers) await touch(page, 'End', f);
      }
      // Without the number: the helper gives it to the moves as well.
      await touchDrag(page, { x: at.x, y: at.y }, { x: at.x + 20, y: at.y });
      expect(Math.abs((await grid(page)).left - before.left - 20), `${i}`).toBeLessThanOrEqual(1);
      expect(await blueprint(page)).toEqual(CAR);
    }
  }
  expect(problems).toEqual([]);
  await page.context().close();
});

test('R14 a quick pan or pinch swallows no tap after it', async ({ browser, baseURL }) => {
  const page = await phone(browser, baseURL);
  const problems = await withCar(page);
  const at = await cell(page, 8, 5, 'motor-small');
  /** Lifts while still moving, which Chrome may take for a fling. */
  const flick = async () => {
    await touch(page, 'Start', at);
    await touch(page, 'Move', { x: at.x + 40, y: at.y });
    await touch(page, 'Move', { x: at.x + 110, y: at.y });
    await touch(page, 'End');
  };
  const tap = async (selector: string) => {
    await touch(page, 'Start', await centre(page, selector));
    await touch(page, 'End');
  };
  await flick();
  await tap('#zoom-out');
  expect(await step(page)).toBe(1);
  await pinch(page, at, 200, 140);
  await tap('#zoom-in');
  expect(await step(page)).toBe(1);
  await flick();
  await add(page, touchDrag, 'brick-2x1', 11, 4);
  expect(await blueprint(page)).toHaveLength(CAR.length + 1);
  await flick();
  await tap('#race');
  await expect(page.locator('[data-screen="tracks"]')).toBeVisible();
  expect(problems).toEqual([]);
  await page.context().close();
});

/** A v1 car one row up and at the left: it moves to the bottom middle. */
const V1 = saveText(500, {}, REF.map(([id, x, y]) => [id, x, y + 1]));

for (const [name, change] of [
  ['a purchase', async (page: Page) => {
    await page.locator('#to-shop').click();
    await page.locator(`${card('brick-2x1')} .pick`).click();
    await page.waitForTimeout(450);
    await page.locator(buy('brick-2x1')).click();
  }],
  ['the computer-car toggle', async (page: Page) => {
    await page.locator('#to-settings').click();
    await page.locator('#computer-cars').click();
  }],
  ['a drop', (page: Page) => add(page, mouseDrag, 'brick-2x1', 11, 4)],
] as const) {
  test(`R14 a v1 save is untouched until ${name}, and the car then stays`, async ({ page }) => {
    const problems = await open(page);
    await seed(page, V1);
    for (let i = 0; i < 2; i++) {
      expect(await blueprint(page)).toEqual(CAR);
      expect(await stored(page)).toBe(V1);
      await page.reload({ waitUntil: 'networkidle' });
    }
    await change(page);
    await page.reload({ waitUntil: 'networkidle' });
    expect((await blueprint(page)).slice(0, CAR.length)).toEqual(CAR);
    const save = JSON.parse((await page.evaluate((key) => localStorage.getItem(key), KEY))!);
    expect(save).toMatchObject({ version: 1, grid: { width: 24, height: 12 } });
    expect(save.blueprint.parts.slice(0, CAR.length)).toEqual(CAR);
    expect(problems).toEqual([]);
  });
}

test('R14 with storage blocked zoom, pan and building work in memory', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('blocked');
      },
    });
  });
  const problems = await open(page);
  await zoomTo(page, 1);
  await add(page, mouseDrag, 'brick-2x1', 11, 1);
  const before = await grid(page);
  const from = await cell(page, 8, 5);
  await mouseDrag(page, from, { x: from.x + 40, y: from.y });
  expect((await grid(page)).left).toBe(before.left + 40);
  expect(await blueprint(page)).toEqual([{ id: 'brick-2x1', x: 11, y: 1 }]);
  expect(problems).toEqual([]);
});

test('R14 the race is seen as wide as the car needs, to its end', async ({ page }) => {
  const problems = await withCar(page);
  const across = async () => Number(await page.locator('#stage').getAttribute('data-across'));
  await startRace(page);
  await expect.poll(across).toBe(24);
  const { parts } = blockCar(24, 4, 23, 2);
  const owned = Object.fromEntries(parts.map(({ id }) => [id, 99]));
  await seed(page, gridSave(0, owned, parts.map(({ id, x, y }) => [id, x, y])));
  await startRace(page);
  await expect.poll(across).toBe(37.65);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1500);
  expect(await across()).toBe(37.65);
  expect(problems).toEqual([]);
});
