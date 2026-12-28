/** R8 and R10: picking a track, opening the next one, and the records. */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { PALETTE } from '../src/render/palette';
import {
  boxes,
  build,
  carSave,
  centre,
  control,
  distance,
  dragFor,
  driveToResults,
  expectApart,
  finger,
  freeze,
  open,
  openSaved,
  press,
  results,
  run,
  seed,
  startRace,
  state,
  stored,
  storedSave,
  touch,
  trackCard,
  value,
  waitForCards,
  type Box,
} from './helpers';

const IDS = ['meadow', 'hills', 'junkyard', 'canyon', 'cliffs', 'moon', 'beach', 'volcano', 'islands'];
const UPGRADE: [string, string, string] = ['wheel-t1', 'motor-t1', 'battery-small'];

const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);
const locked = (page: Page) =>
  page.locator('[data-track][data-locked]').evaluateAll((cards) =>
    cards.map((c) => (c as HTMLElement).dataset.track),
  );
/** The finish pays `coins` on an open card: pill and label. */
async function expectPay(page: Page, id: string, coins: number): Promise<void> {
  const pill = page.locator(`${trackCard(id)} .finish-pay`);
  await expect(pill).toBeVisible();
  await expect(pill).toHaveText(`+${coins}`);
  const label = new RegExp(`\\. Finish pays ${coins} coins$`);
  await expect(page.locator(trackCard(id))).toHaveAttribute('aria-label', label);
}
const opacity = (page: Page, id: string) =>
  page.locator(`${trackCard(id)} canvas`).evaluate((el) => Number(getComputedStyle(el).opacity));

test('track picker: a new game has nine cards and only the meadow open', async ({
  page,
  isMobile,
}) => {
  const problems = await open(page);
  await build(page, dragFor(isMobile));
  await press(page, '#race', isMobile);
  await expect(page.locator('[data-track]')).toHaveCount(9);
  expect(await locked(page)).toEqual(IDS.slice(1));
  for (const id of IDS.slice(1)) {
    await expect(page.locator(trackCard(id))).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator(`${trackCard(id)} .lock`)).toBeVisible();
    expect(await opacity(page, id)).toBeLessThan(await opacity(page, 'meadow'));
    await expect(page.locator(`${trackCard(id)} .finish-pay`)).toBeHidden();
    await expect(page.locator(trackCard(id))).not.toHaveAttribute('aria-label', /Finish pays/);
  }
  await expect(page.locator(`${trackCard('meadow')} .lock`)).toBeHidden();
  await expectPay(page, 'meadow', 50);
  await expect(page.locator(trackCard('meadow'))).toHaveAttribute('data-best-m', '');
  await expect(page.locator(trackCard('meadow'))).toHaveAttribute('data-best-s', '');

  await waitForCards(page);
  const at = await centre(page, trackCard('hills'));
  if (isMobile) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
  await expect(screen(page, 'tracks')).toBeVisible();
  await expect(screen(page, 'race')).toBeHidden();
  expect(problems).toEqual([]);
});

test('R12 track picker: the moon shows shallow craters, and the cliffs stay steep', async ({ page }) => {
  await open(page);
  /** Height between the highest and the lowest point of the drawn surface, as a share of the picture. */
  const spans = (id: string, light: string) =>
    page.locator(`${trackCard(id)} canvas`).evaluate((el, light) => {
      const { width, height } = el as HTMLCanvasElement;
      const { data } = (el as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, width, height);
      const rgb = [1, 3, 5].map((i) => parseInt(light.slice(i, i + 2), 16));
      const tops: number[] = [];
      for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
          const at = (y * width + x) * 4;
          if (rgb.some((c, k) => c !== data[at + k])) continue;
          tops.push(y);
          break;
        }
      }
      return { columns: tops.length / width, share: (Math.max(...tops) - Math.min(...tops)) / height };
    }, light);
  const moon = await spans('moon', PALETTE.moon.turf.light);
  expect(moon.columns).toBeGreaterThan(0.8);
  expect(moon.share).toBeGreaterThan(0.12);
  expect(moon.share).toBeLessThan(0.25);
  const cliffs = await spans('cliffs', PALETTE.cliffs.turf.light);
  expect(cliffs.columns).toBeGreaterThan(0.8);
  expect(cliffs.share).toBeGreaterThan(0.5);
  expect(cliffs.share).toBeLessThan(0.6);
});

test('track picker: a quick double tap starts nothing, and back leaves the garage as it was', async ({
  page,
  isMobile,
}) => {
  await page.clock.install();
  const problems = await open(page);
  await build(page, dragFor(isMobile));
  await freeze(page);
  const before = await state(page);

  await press(page, '#race', isMobile);
  await run(page, 100);
  await press(page, trackCard('meadow'), isMobile);
  // The second tap where the first one was.
  await press(page, '#tracks-back', isMobile);
  expect(await state(page)).toEqual(before);
  await press(page, '#race', isMobile);
  await run(page, 100);
  const race = await centre(page, trackCard('meadow'));
  if (isMobile) await page.touchscreen.tap(race.x, race.y);
  else await page.mouse.click(race.x, race.y);
  await expect(screen(page, 'tracks')).toBeVisible();
  await run(page, 350);
  await press(page, trackCard('meadow'), isMobile);
  await expect(screen(page, 'race')).toBeVisible();
  expect(problems).toEqual([]);
});

test('track picker: a held Enter opens the picker and no race', async ({ page, isMobile }) => {
  await page.clock.install();
  const problems = await open(page);
  await build(page, dragFor(isMobile));
  await freeze(page);
  await page.locator('#race').focus();
  await page.keyboard.down('Enter');
  await run(page, 600);
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(screen(page, 'tracks')).toBeVisible();
  await expect(screen(page, 'race')).toBeHidden();
  expect(problems).toEqual([]);
});

test('track unlock: finishing the meadow opens the hills, also after a quick reload', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  const problems = await openSaved(page, carSave(UPGRADE, { best_m: { meadow: 199 } }));
  await press(page, '#race', isMobile);
  expect(await locked(page)).toEqual(IDS.slice(1));
  await waitForCards(page);
  await press(page, trackCard('meadow'), isMobile);
  await page.keyboard.down('ArrowRight');
  await run(page, 19_000);
  for (let i = 0; i < 40 && !(await storedSave(page)).best_s?.meadow; i++) await run(page, 200);
  await page.keyboard.up('ArrowRight');
  const saved = await storedSave(page);
  expect(saved.best_m.meadow).toBe(200);
  // Still in the second before the results.
  await expect(results(page)).toBeHidden();
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(saved.coins));
  await press(page, '#race', isMobile);
  expect(await locked(page)).toEqual(IDS.slice(2));
  await expect(page.locator(trackCard('meadow'))).toHaveAttribute(
    'data-best-s',
    String(saved.best_s.meadow),
  );
  await expectPay(page, 'meadow', 20);
  await expectPay(page, 'hills', 50);

  // The hills are longer: the same car passes 200 m there and does not finish.
  await waitForCards(page);
  await press(page, trackCard('hills'), isMobile);
  await driveToResults(page);
  await expect(results(page)).toHaveAttribute('data-end', 'battery');
  expect(await value(page, '[data-result="distance"]')).toBeGreaterThan(200);
  expect(problems).toEqual([]);
});

test('track unlock: an older save with a finished meadow opens the hills without a time', async ({
  page,
  isMobile,
}) => {
  const problems = await openSaved(page, carSave(UPGRADE, { best_m: { meadow: 200 } }));
  await press(page, '#race', isMobile);
  expect(await locked(page)).toEqual(IDS.slice(2));
  await expect(page.locator(trackCard('meadow'))).toHaveAttribute('data-best-m', '200');
  await expect(page.locator(trackCard('meadow'))).toHaveAttribute('data-best-s', '');
  await expect(page.locator(trackCard('meadow'))).toContainText('–');
  await expectPay(page, 'meadow', 20);
  await expectPay(page, 'hills', 50);
  expect(problems).toEqual([]);
});

test('record times: the time is kept, and the star marks only what improved', async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const problems = await openSaved(
    page,
    carSave(UPGRADE, { best_m: { meadow: 200 }, best_s: { meadow: 99 } }),
  );
  const finishOnce = async () => {
    await startRace(page, (selector) => press(page, selector, isMobile));
    await driveToResults(page);
    await expect(results(page)).toHaveAttribute('data-end', 'finish');
  };

  await finishOnce();
  const time = await value(page, '[data-result="time"]');
  expect(time).toBeLessThan(30);
  expect(await value(page, '[data-result="best-time"]')).toBe(time);
  await expect(page.locator('[data-result="time"] .value')).toHaveText(`${time.toFixed(1)} s`);
  await expect(page.locator('#new-best-time')).toBeVisible();
  await expect(page.locator('#new-best')).toBeHidden();

  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  await press(page, '#race', isMobile);
  await expect(page.locator(trackCard('meadow'))).toHaveAttribute('data-best-s', String(time));
  await expect(page.locator(trackCard('meadow'))).toContainText(`${time.toFixed(1)} s`);
  await press(page, '#tracks-back', isMobile);

  // The same drive again is no faster.
  await finishOnce();
  await expect(page.locator('#new-best-time')).toBeHidden();
  await expect(page.locator('#new-best')).toBeHidden();
  expect(await value(page, '[data-result="best-time"]')).toBe(time);
  expect(problems).toEqual([]);
});

const SIZES = [
  { width: 1280, height: 720 },
  { width: 863, height: 360 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
];
/** A desktop window taller than wide, with a mouse. */
const NARROW = { width: 390, height: 844 };

async function narrow(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({
    viewport: NARROW,
    hasTouch: false,
    isMobile: false,
    baseURL,
  });
  return { context, page: await context.newPage() };
}

/** Inside the viewport, apart, big enough, no scrolling and no gesture for the browser. */
async function expectFits(page: Page, targets: string[], others: string[] = []): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const all = await boxes(page, [...targets, ...others]);
  expectApart(all, width, height);
  for (const box of all.slice(0, targets.length) as Box[]) {
    expect(Math.min(box.width, box.height), `${box.name} at ${width}`).toBeGreaterThanOrEqual(48);
  }
  for (const target of targets) {
    await expect(page.locator(target)).toHaveCSS('touch-action', 'none');
  }
  const overflow = await page.evaluate(() => [
    document.documentElement.scrollWidth - window.innerWidth,
    document.documentElement.scrollHeight - window.innerHeight,
  ]);
  expect(Math.max(...overflow), `overflow at ${width}`).toBeLessThanOrEqual(0);
}

/** Runs `check` at all five sizes; the last one in a window of its own. */
async function atEverySize(
  { page, browser, baseURL }: { page: Page; browser: Browser; baseURL: string | undefined },
  reach: (page: Page) => Promise<void>,
  check: (page: Page) => Promise<void>,
): Promise<void> {
  await reach(page);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForFunction(([w]) => window.innerWidth === w, [size.width]);
    await check(page);
  }
  const tall = await narrow(browser, baseURL);
  await reach(tall.page);
  await check(tall.page);
  await tall.context.close();
}

/** The pill of each of these cards lies inside its picture, left of the drawn finish flag. */
async function expectPills(page: Page, ids: string[]): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await expect(page.locator('.finish-pay:visible')).toHaveCount(ids.length);
  for (const id of ids) {
    const note = `pill of ${id} at ${width} x ${height}`;
    const view = (await page.locator(`${trackCard(id)} canvas`).boundingBox())!;
    const pill = (await page.locator(`${trackCard(id)} .finish-pay`).boundingBox())!;
    expect(pill.x, note).toBeGreaterThanOrEqual(view.x);
    expect(pill.y, note).toBeGreaterThanOrEqual(view.y);
    expect(pill.y + pill.height, note).toBeLessThanOrEqual(view.y + view.height);
    // The flag ends 10 m before the right edge and is an eighth of the picture wide.
    expect(pill.x + pill.width, note).toBeLessThanOrEqual(view.x + view.width * 0.8);
  }
}

/** Every track open; the islands are not finished yet. */
const ALL_OPEN = carSave(UPGRADE, {
  best_m: { meadow: 200, hills: 250, junkyard: 350, canyon: 400, cliffs: 420, moon: 500, beach: 450, volcano: 480 },
});

test('track screens layout: the picker', async ({ page, browser, baseURL }) => {
  const save = carSave(UPGRADE, {
    best_m: { meadow: 200, hills: 224.4 },
    best_s: { meadow: 20.6 },
  });
  await atEverySize(
    { page, browser, baseURL },
    async (on) => {
      await open(on);
      await seed(on, save);
      await on.locator('#race').click();
    },
    async (on) => {
      await expectFits(on, ['#tracks-back', ...IDS.map(trackCard)]);
      for (const id of IDS) {
        const card = (await on.locator(trackCard(id)).boundingBox())!;
        const view = (await on.locator(`${trackCard(id)} canvas`).boundingBox())!;
        const off = view.x + view.width / 2 - (card.x + card.width / 2);
        expect(Math.abs(off), `picture of ${id}`).toBeLessThan(2);
      }
      await expectPills(on, ['meadow', 'hills']);
    },
  );
});

/** The longest numbers on each card. */
async function fillPicker(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const card of document.querySelectorAll('#track-cards [data-track]')) {
      const [far, fast] = card.querySelectorAll('.record span');
      [far!.textContent, fast!.textContent] = ['500 m', '144.8 s'];
    }
  });
}

/** Nine open cards, each with its picture and both numbers whole inside it. */
async function expectAllCards(page: Page): Promise<void> {
  const ids = await page
    .locator('[data-track]')
    .evaluateAll((cards) => cards.map((card) => (card as HTMLElement).dataset.track!));
  expect(ids).toHaveLength(9);
  await expectFits(page, ['#tracks-back', ...ids.map(trackCard)]);
  await expectPills(page, ids);
  const { width, height } = page.viewportSize()!;
  for (const id of ids) {
    const note = `${id} at ${width} x ${height}`;
    const card = (await page.locator(trackCard(id)).boundingBox())!;
    const view = (await page.locator(`${trackCard(id)} canvas`).boundingBox())!;
    expect(view.height, note).toBeGreaterThanOrEqual(56);
    const texts = await page.locator(`${trackCard(id)} .record`).evaluateAll((rows) =>
      rows.map((row) => {
        const range = document.createRange();
        range.selectNodeContents(row);
        const { left, right, top, bottom } = range.getBoundingClientRect();
        return { left, right, top, bottom };
      }),
    );
    expect(texts).toHaveLength(2);
    for (const text of texts) {
      expect(text.left, note).toBeGreaterThanOrEqual(card.x + 2);
      expect(text.right, note).toBeLessThanOrEqual(card.x + card.width - 2);
      expect(text.top, note).toBeGreaterThanOrEqual(view.y + view.height - 1);
      expect(text.bottom, note).toBeLessThanOrEqual(card.y + card.height - 2);
    }
  }
}

test('R12 track screens layout: nine cards with the longest numbers', async ({ page, browser, baseURL }) => {
  await atEverySize(
    { page, browser, baseURL },
    async (on) => {
      await open(on);
      await seed(on, ALL_OPEN);
      await on.locator('#race').click();
      await fillPicker(on);
    },
    async (on) => {
      await expectAllCards(on);
      if (on.viewportSize()!.width !== NARROW.width) return;
      // Just wide enough for three columns: the narrowest pictures with the large font.
      await on.setViewportSize({ width: 501, height: 900 });
      await on.waitForFunction(() => window.innerWidth === 501);
      await expectPills(on, IDS);
    },
  );
});

test('R12 track screens layout: nine cards inside safe-area insets in a low window', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { left: 44, right: 44, bottom: 21 },
  });
  await open(page);
  await seed(page, ALL_OPEN);
  await page.locator('#race').click();
  await fillPicker(page);
  await expectAllCards(page);
  for (const card of await page.locator('[data-track]').all()) {
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(568 - 44);
    expect(box.y + box.height).toBeLessThanOrEqual(320 - 21);
  }
});

test('track screens layout: settings with the toggle and the confirmation', async ({
  page,
  browser,
  baseURL,
}) => {
  await atEverySize(
    { page, browser, baseURL },
    async (on) => {
      await open(on);
      await on.locator('#to-settings').click();
    },
    async (on) => {
      await expectFits(on, ['#settings-back', '#computer-cars', '#start-over']);
      await on.locator('#start-over').click();
      await expect(on.locator('#computer-cars')).toBeHidden();
      await expectFits(on, ['#settings-back', '#start-over-hold', '#start-over-cancel']);
      await on.locator('#start-over-cancel').click();
    },
  );
});

/** Gas and rocket held: finishes the meadow with air time and a flip. */
const STUNT: [string, number, number][] = [
  ['wheel-t1', 1, 0],
  ['brick-2x1', 1, 1],
  ['brick-2x1', 3, 1],
  ['brick-2x1', 5, 1],
  ['motor-t2', 3, 0],
  ['battery-t1', 3, 2],
  ['seat', 0, 1],
  ['rocket-t3', 1, 2],
  ['rocket-t1', 6, 2],
  ['rocket-t3', 4, 0],
  ['rocket-t3', 5, 0],
  ['wheel-t1', 3, 3],
];

const STUNT_SAVE = JSON.stringify({
  version: 1,
  coins: 98000,
  owned: { 'wheel-t1': 2, 'motor-t2': 1, 'battery-t1': 1, 'rocket-t1': 1, 'rocket-t3': 3 },
  blueprint: { parts: STUNT.map(([id, x, y]) => ({ id, x, y })) },
  best_m: {},
  computerCars: true,
});

test('track screens layout: results with a place, times and five coin sources', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  await atEverySize(
    { page, browser, baseURL },
    async (on) => {
      await openSaved(on, STUNT_SAVE);
      await startRace(on);
      await on.keyboard.down('ArrowUp');
      await driveToResults(on);
      await on.keyboard.up('ArrowUp');
      await run(on, 600);
    },
    async (on) => {
      await run(on, 100);
      await expect(on.locator('#split [data-source]')).toHaveCount(5);
      await expect(on.locator('[data-result="place"]')).toBeVisible();
      const rows = ['distance', 'best', 'time', 'best-time', 'coins', 'total'];
      await expectFits(
        on,
        ['#to-garage'],
        [
          '#end-picture',
          '[data-result="place"]',
          ...rows.map((name) => `[data-result="${name}"]`),
          '#split',
        ],
      );
      const card = (await on.locator('#card').boundingBox())!;
      const { width, height } = on.viewportSize()!;
      expectApart([{ name: 'card', ...card }], width, height);
      for (const box of await boxes(on, ['#split', '#to-garage', '#numbers', '#result-head'])) {
        expect(box.x, box.name).toBeGreaterThanOrEqual(card.x);
        expect(box.x + box.width, box.name).toBeLessThanOrEqual(card.x + card.width);
      }
    },
  );
  expect(Number((await stored(page))!.match(/"coins":(\d+)/)![1])).toBeGreaterThan(98000);
});

test('track screens layout: results inside safe-area insets in a low window', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { left: 44, right: 44, bottom: 21 },
  });
  await openSaved(page, STUNT_SAVE);
  await startRace(page);
  await page.keyboard.down('ArrowUp');
  await driveToResults(page);
  await page.keyboard.up('ArrowUp');
  await run(page, 600);
  await expect(page.locator('#split [data-source]')).toHaveCount(5);
  await expect(page.locator('[data-result="place"]')).toBeVisible();
  const card = (await page.locator('#card').boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(44);
  expect(card.x + card.width).toBeLessThanOrEqual(568 - 44);
  expect(card.y).toBeGreaterThanOrEqual(0);
  expect(card.y + card.height).toBeLessThanOrEqual(320 - 21);
  const lines = await page.locator('#numbers .value, #split span').evaluateAll((values) =>
    values.map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      // Only the text: an icon beside it is not a second line.
      const texts = [...range.getClientRects()].filter((r) => r.width > 0);
      const middles = texts.map((r) => r.y + r.height / 2);
      return Math.max(...middles) - Math.min(...middles) < 8;
    }),
  );
  expect(lines.length).toBeGreaterThanOrEqual(10);
  expect(lines).not.toContain(false);
});

test('other finger track: a second finger picks a track while the gas is held', async ({
  page,
  isMobile,
}) => {
  /** Top-heavy: with the gas held it crashes after a few seconds. */
  const tall: [string, number, number][] = [
    ['brick-2x1', 2, 1],
    ['brick-2x1', 4, 1],
    ['brick-2x1', 4, 2],
    ['brick-2x1', 4, 3],
    ['wheel-small', 2, 0],
    ['wheel-small', 5, 0],
    ['battery-small', 3, 2],
    ['seat', 2, 2],
    ['motor-small', 4, 4],
  ];
  const save = JSON.stringify({
    version: 1,
    coins: 0,
    owned: {},
    blueprint: { parts: tall.map(([id, x, y]) => ({ id, x, y })) },
    best_m: {},
  });
  const problems = await openSaved(page, save);
  await startRace(page, (selector) => press(page, selector, isMobile));
  const held = await finger(page, control('gas'), 1);
  await touch(page, 'Start', held);
  for (let i = 0; i < 20 && !(await results(page).isVisible()); i++) await run(page, 500);
  await run(page, 900);
  const tap = async (selector: string) => {
    const at = await finger(page, selector, 2);
    await touch(page, 'Start', held, at);
    await touch(page, 'End', at);
  };
  await tap('#to-garage');
  await expect(screen(page, 'garage')).toBeVisible();
  await tap('#race');
  await waitForCards(page);
  await tap(trackCard('meadow'));
  await expect(screen(page, 'race')).toBeVisible();
  await expect(page.locator('[data-control][data-on]')).toHaveCount(0);
  await run(page, 1000);
  expect(await distance(page)).toBe(0);
  await touch(page, 'End', held);
  expect(problems).toEqual([]);
});
