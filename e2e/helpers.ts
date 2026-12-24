/** Shared by the browser tests: opening the app, building a car, mouse and touch. */
import { expect, type CDPSession, type Page } from '@playwright/test';

/**
 * The starter car, in an order the garage accepts; literals, like `tests/cars.ts`. It stands where a
 * v1 save of it lands, and in view when the garage opens.
 */
export const REF: [string, number, number][] = [
  ['brick-2x1', 9, 1],
  ['brick-2x1', 11, 1],
  ['brick-2x1', 13, 1],
  ['wheel-small', 9, 0],
  ['wheel-small', 14, 0],
  ['motor-small', 10, 2],
  ['battery-small', 14, 2],
  ['seat', 12, 2],
];
const SIZES: Record<string, [number, number]> = {
  seat: [1, 2],
  'brick-2x1': [2, 1],
  'bumper-t2': [1, 2],
  'bumper-t3': [1, 3],
};
export const STARTER = { 'brick-2x1': 6, seat: 1, 'wheel-small': 2, 'motor-small': 1, 'battery-small': 1 };
export const GRID_HEIGHT = 12;

export interface Point {
  x: number;
  y: number;
}
type Part = { id: string; x: number; y: number };
export type Drag = (page: Page, from: Point, to: Point) => Promise<void>;

/**
 * Listens before navigating, so errors during load are caught. `Math.random` gives 0, also after a
 * reload: every race is on the track as declared (seed 0), so distances and times stay the same.
 */
export async function open(page: Page, url = './'): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  return problems;
}

/** Screen point in the middle of the cells a part would take. */
export async function cell(page: Page, x: number, y: number, id = 'brick-2x1'): Promise<Point> {
  const [w, h] = SIZES[id] ?? [1, 1];
  const d = await page.locator('#stage').evaluate((el) => ({ ...(el as HTMLElement).dataset }));
  const side = Number(d.gridCell);
  return {
    x: Number(d.gridLeft) + (x + w / 2) * side,
    y: Number(d.gridTop) + (GRID_HEIGHT - y - h / 2) * side,
  };
}

export async function centre(page: Page, selector: string): Promise<Point> {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} has no box`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export const slot = (page: Page, id: string) => centre(page, `[data-tray="${id}"]`);

export const mouseDrag: Drag = async (page, from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
};

const sessions = new WeakMap<Page, CDPSession>();

/**
 * Real touch: `page.mouse` only ever sends mouse pointer events. A finger is numbered by
 * its `id`, else by its place in the list; the one listed in `End` is the one lifted.
 */
export async function touch(
  page: Page,
  type: 'Start' | 'Move' | 'End' | 'Cancel',
  ...points: (Point & { id?: number })[]
) {
  let session = sessions.get(page);
  if (!session) {
    session = await page.context().newCDPSession(page);
    sessions.set(page, session);
  }
  await session.send('Input.dispatchTouchEvent', {
    type: `touch${type}`,
    touchPoints: points.map((p, i) => ({ ...p, id: p.id ?? i })),
  });
}

export async function touchMoves(page: Page, from: Point, to: Point): Promise<void> {
  for (let i = 1; i <= 5; i++) {
    await touch(page, 'Move', {
      x: from.x + ((to.x - from.x) * i) / 5,
      y: from.y + ((to.y - from.y) * i) / 5,
    });
  }
}

export const touchDrag: Drag = async (page, from, to) => {
  await touch(page, 'Start', from);
  await touchMoves(page, from, to);
  await touch(page, 'End');
};

export const dragFor = (isMobile: boolean): Drag => (isMobile ? touchDrag : mouseDrag);

export async function blueprint(page: Page): Promise<Part[]> {
  return JSON.parse((await page.locator('#stage').getAttribute('data-blueprint')) ?? 'null');
}

export async function counts(page: Page): Promise<Record<string, number>> {
  return Object.fromEntries(
    await page
      .locator('[data-tray]')
      .evaluateAll((slots) =>
        slots.map((s) => [(s as HTMLElement).dataset.tray, Number((s as HTMLElement).dataset.count)]),
      ),
  );
}

export const state = async (page: Page) => ({
  parts: await blueprint(page),
  counts: await counts(page),
});

export async function add(page: Page, drag: Drag, id: string, x: number, y: number): Promise<void> {
  await drag(page, await slot(page, id), await cell(page, x, y, id));
}

export async function build(page: Page, drag: Drag, parts = REF): Promise<void> {
  for (const [id, x, y] of parts) await add(page, drag, id, x, y);
}

/** Resizes and waits for the page to have drawn the new layout. */
export async function resize(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(([w]) => window.innerWidth === w, [width]);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/**
 * `resize` for a stopped clock, which gives no frames by itself. The page hears of a new size on a
 * real frame, so wait until its own `resize` listeners, added before this one, have run.
 */
export async function resizeFrozen(page: Page, width: number, height: number): Promise<void> {
  const now = page.viewportSize();
  if (now?.width !== width || now.height !== height) {
    await page.evaluate(() => {
      delete document.documentElement.dataset.resized;
      window.addEventListener(
        'resize',
        () => (document.documentElement.dataset.resized = `${window.innerWidth}`),
        { once: true },
      );
    });
    await page.setViewportSize({ width, height });
    await expect(page.locator('html')).toHaveAttribute('data-resized', `${width}`);
  }
  await run(page, 100);
}

export const control = (name: string) => `[data-control="${name}"]`;
export const gas = (page: Page) => page.locator(control('gas'));
export const results = (page: Page) => page.locator('[data-screen="results"]');

export async function value(page: Page, selector: string): Promise<number> {
  return Number(await page.locator(selector).getAttribute('data-value'));
}
export const distance = (page: Page) => value(page, '[data-hud="distance"]');
export const result = (page: Page, name: string) => value(page, `[data-result="${name}"]`);

/** The seat on the screen, CSS px. */
export async function car(page: Page): Promise<{ x: number; y: number }> {
  const [x, y] = (await page.locator('#stage').getAttribute('data-car'))!.split(',').map(Number);
  return { x: x!, y: y! };
}

/** Pages whose clock stands still. */
const frozen = new WeakSet<Page>();

export const trackCard = (id: string) => `[data-track="${id}"]`;

/** Past the time in which the track cards ignore presses. */
export async function waitForCards(page: Page): Promise<void> {
  if (frozen.has(page)) await page.clock.runFor(450);
  else await page.waitForTimeout(450);
}

/** From the garage into a race: the Race button, then the card of a track. */
export async function startRace(
  page: Page,
  act: (selector: string) => Promise<void> = (selector) => page.locator(selector).click(),
  id = 'meadow',
): Promise<void> {
  await act('#race');
  await waitForCards(page);
  await act(trackCard(id));
}

/** Stops the page's clock: from here time passes only through `runFor`. */
export async function freeze(page: Page): Promise<void> {
  frozen.add(page);
  // By the page's clock: each pause has to lie after the one before.
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(now + 60_000));
}

/** Builds a car in the garage and races it, with the clock stopped. */
export async function race(page: Page, drag: Drag, parts = REF, url = './'): Promise<string[]> {
  await page.clock.install();
  const problems = await open(page, url);
  await build(page, drag, parts);
  await freeze(page);
  await startRace(page);
  await expect(page.locator('[data-screen="race"]')).toBeVisible();
  return problems;
}

export const run = (page: Page, ms: number) => page.clock.runFor(ms);

export const RACE_SIZES = [
  { width: 1280, height: 720, min: 72 },
  { width: 863, height: 360, min: 72 },
  { width: 568, height: 320, min: 56 },
];

export interface Box {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Everything inside the viewport and apart from each other. */
export function expectApart(boxes: Box[], width: number, height: number): void {
  boxes.forEach((a, i) => {
    expect(a.x, a.name).toBeGreaterThanOrEqual(0);
    expect(a.y, a.name).toBeGreaterThanOrEqual(0);
    expect(a.x + a.width, a.name).toBeLessThanOrEqual(width);
    expect(a.y + a.height, a.name).toBeLessThanOrEqual(height);
    for (const b of boxes.slice(i + 1)) {
      const apart =
        a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${a.name} meets ${b.name}`).toBe(true);
    }
  });
}

export async function boxes(page: Page, selectors: string[]): Promise<Box[]> {
  return Promise.all(
    selectors.map(async (name) => ({ name, ...(await page.locator(name).boundingBox())! })),
  );
}

/** A finger on the middle of an element; `id` tells the fingers apart. */
export const finger = async (page: Page, selector: string, id: number) => ({
  ...(await centre(page, selector)),
  id,
});

/** The one storage key of the game. */
export const KEY = 'brick-racer:save';

/**
 * The text of a v1 save, written out here and not through the code under test. It has no `grid`: the
 * game moves the parts to the bottom middle, so they are written from column 0 of the old grid.
 */
export const saveText = (
  coins: number,
  owned: Record<string, number> = {},
  parts: [string, number, number][] = [],
  best_m: Record<string, number> = {},
) =>
  JSON.stringify({
    version: 1,
    coins,
    owned,
    blueprint: {
      parts: parts.map(([id, x, y]) => ({ id, x: x - Math.min(...parts.map((p) => p[1])), y })),
    },
    best_m,
  });

/** The text of a save from the 24 x 12 grid: the parts stay where they are. */
export const gridSave = (...of: Parameters<typeof saveText>) =>
  JSON.stringify({
    ...JSON.parse(saveText(...of)),
    blueprint: { parts: (of[2] ?? []).map(([id, x, y]) => ({ id, x, y })) },
    grid: { width: 24, height: 12 },
  });

/** `REF` with other wheels, motor and battery. */
export const carOf = (wheel: string, motor: string, battery: string): [string, number, number][] =>
  REF.map(([id, x, y]) => [
    id.replace('wheel-small', wheel).replace('motor-small', motor).replace('battery-small', battery),
    x,
    y,
  ]);

/** A save with such a car built and owned, and whatever else is to be in it. */
export function carSave(
  [wheel, motor, battery]: [string, string, string],
  more: Record<string, unknown> = {},
): string {
  const owned: Record<string, number> = { [wheel]: 2 };
  owned[motor] = 1;
  owned[battery] = 1;
  return JSON.stringify({
    ...JSON.parse(saveText(0, owned, carOf(wheel, motor, battery))),
    ...more,
  });
}

export const storedSave = async (page: Page) => JSON.parse((await stored(page)) ?? 'null');

/** Holds the gas until the results show. */
export async function driveToResults(page: Page): Promise<void> {
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 80 && !(await results(page).isVisible()); i++) await run(page, 1000);
  await page.keyboard.up('ArrowRight');
  await expect(results(page)).toBeVisible();
}

/** Once, not by an init script: that would overwrite the save again on every reload. */
export async function seed(page: Page, text: string): Promise<void> {
  await page.evaluate(([key, value]) => localStorage.setItem(key!, value!), [KEY, text]);
  await page.reload({ waitUntil: 'networkidle' });
}

export const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);

/** A finger on the phone, the mouse on the desktop. */
export const press = (page: Page, selector: string, isMobile: boolean) =>
  isMobile ? page.locator(selector).tap() : page.locator(selector).click();

export const card = (id: string) => `[data-shop="${id}"]`;
export const buy = (id: string) => `${card(id)} [data-buy]`;
export const coins = (page: Page) => value(page, '#shop-coins');

/** Selects a card, waits out the guard time and buys, on the page's paused clock. */
export async function purchase(page: Page, id: string, isMobile: boolean): Promise<void> {
  await press(page, card(id), isMobile);
  await run(page, 450);
  await press(page, buy(id), isMobile);
}

/** Opens a build with a save in it and the clock stopped. */
export async function openSaved(page: Page, text: string, url = './'): Promise<string[]> {
  await page.clock.install();
  const problems = await open(page, url);
  await seed(page, text);
  await freeze(page);
  return problems;
}

/** The share of the first icon's pixels that differ from those of each other one, at the size of the results. */
export const iconsApart = (page: Page, icons: string[]) =>
  page.evaluate(async (icons) => {
    const drawn = await Promise.all(
      icons.map(async (icon) => {
        const image = new Image();
        const sized = icon.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"');
        image.src = `data:image/svg+xml,${encodeURIComponent(sized)}`;
        await image.decode();
        const ctx = new OffscreenCanvas(48, 48).getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, 48, 48).data;
      }),
    );
    const [first, ...others] = drawn;
    return others.map((other) => {
      let [differ, painted] = [0, 0];
      for (let i = 0; i < other.length; i += 4) {
        if (!first![i + 3] && !other[i + 3]) continue;
        painted++;
        if ([0, 1, 2, 3].some((k) => Math.abs(first![i + k]! - other[i + k]!) > 60)) differ++;
      }
      return differ / painted;
    });
  }, icons);
