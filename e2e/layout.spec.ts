/** R10: the tray's pages, and that every screen holds together at every size. */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { QA_URL } from '../playwright.config';
import {
  add,
  blueprint,
  boxes,
  buy,
  card,
  cell,
  centre,
  control,
  expectApart,
  freeze,
  mouseDrag,
  open,
  openSaved,
  resize,
  run,
  saveText,
  slot,
  touch,
  touchDrag,
  touchMoves,
  type Box,
} from './helpers';

/** Every part, in the order of the tray. */
const IDS = [
  'brick-2x1', 'seat', 'wheel-small', 'wheel-t1', 'wheel-t2', 'wheel-t3', 'motor-small',
  'motor-t1', 'motor-t2', 'motor-t3', 'battery-small', 'battery-t1', 'battery-t2', 'battery-t3',
  'spring-t1', 'spring-t2', 'spring-t3', 'wing-t1', 'wing-t2', 'wing-t3', 'bumper-t1',
  'bumper-t2', 'bumper-t3', 'rocket-t1', 'rocket-t2', 'rocket-t3',
];
const own = (ids: string[]) => `${QA_URL}?own=${ids.map((id) => `${id}:1`).join(',')}`;

const SIZES = [
  { width: 1280, height: 720, cell: 64 },
  { width: 863, height: 360, cell: 38 },
  { width: 667, height: 375, cell: 32 },
  { width: 568, height: 320, cell: 32 },
];

const shown = (page: Page) =>
  page
    .locator('[data-tray]:visible')
    .evaluateAll((slots) => slots.map((s) => (s as HTMLElement).dataset.tray!));

/** Walks to the last page and returns what each page showed. */
async function walk(page: Page): Promise<string[][]> {
  const pages = [await shown(page)];
  await expect(page.locator('#tray-prev')).toBeDisabled();
  while (await page.locator('#tray-next').isEnabled()) {
    await page.locator('#tray-next').click();
    pages.push(await shown(page));
    expect(pages.length).toBeLessThan(20);
  }
  return pages;
}

async function toFirst(page: Page): Promise<void> {
  while (await page.locator('#tray-prev').isEnabled()) await page.locator('#tray-prev').click();
}

test('tray pages: the arrows show every kind exactly once', async ({ page }) => {
  const problems = await open(page, own(IDS));
  for (const [width, height, size] of [
    [1280, 720, 6],
    [863, 360, 6],
    [568, 320, 4],
  ] as const) {
    await resize(page, width, height);
    await toFirst(page);
    const pages = await walk(page);
    expect(pages.flat(), `${width}`).toEqual(IDS);
    expect(pages, `${width}`).toHaveLength(Math.ceil(IDS.length / size));
    for (const onPage of pages.slice(0, -1)) expect(onPage).toHaveLength(size);
    await expect(page.locator('#tray')).toHaveAttribute('data-pages', String(pages.length));
    await expect(page.locator('#tray-next')).toBeDisabled();
    await expect(page.locator('#tray-next')).toBeVisible();
  }
  expect(problems).toEqual([]);
});

test('tray pages: a part from the last page is dragged in by mouse and finger', async ({ page }) => {
  const problems = await open(page, own(IDS));
  await walk(page);
  await add(page, mouseDrag, 'rocket-t3', 0, 0);
  await add(page, touchDrag, 'rocket-t2', 1, 0);
  expect((await blueprint(page)).map((p) => p.id)).toEqual(['rocket-t3', 'rocket-t2']);
  // A used-up kind keeps its slot.
  expect(await shown(page)).toEqual(['rocket-t2', 'rocket-t3']);
  expect(problems).toEqual([]);
});

test('tray pages: six kinds have no arrows, and a resize keeps the page valid', async ({ page }) => {
  const six = IDS.slice(0, 6);
  const problems = await open(page, own(six));
  for (const [width, height] of [
    [1280, 720],
    [568, 320],
  ] as const) {
    await resize(page, width, height);
    expect(await shown(page)).toEqual(six);
    await expect(page.locator('#tray-arrows')).toBeHidden();
  }

  // Thirteen kinds: three pages of 6, four of 4.
  await resize(page, 1280, 720);
  await open(page, own(IDS.slice(0, 13)));
  await walk(page);
  expect(await shown(page)).toEqual(IDS.slice(12, 13));
  for (const [width, height] of [
    [568, 320],
    [1280, 720],
  ] as const) {
    await resize(page, width, height);
    const tray = page.locator('#tray');
    const at = Number(await tray.getAttribute('data-page'));
    expect(at).toBeLessThan(Number(await tray.getAttribute('data-pages')));
    expect(await shown(page)).toContain(IDS[12]);
  }
  expect(problems).toEqual([]);
});

test('tray pages: the arrows do nothing during a drag', async ({ page }) => {
  const problems = await open(page, own(IDS));
  const from = { ...(await slot(page, 'brick-2x1')), id: 1 };
  const arrow = { ...(await centre(page, '#tray-next')), id: 2 };
  await touch(page, 'Start', from);
  await touch(page, 'Start', from, arrow);
  await touch(page, 'End', arrow);
  await expect(page.locator('#tray')).toHaveAttribute('data-page', '0');
  const to = await cell(page, 4, 1);
  await touchMoves(page, from, to);
  await touch(page, 'End', { ...to, id: 1 });
  expect(await blueprint(page)).toHaveLength(1);
  expect(problems).toEqual([]);
});

test('tray pages: after buying, the garage opens on the page of that part', async ({ page }) => {
  const owned = Object.fromEntries(IDS.slice(0, 13).map((id) => [id, 1]));
  const problems = await openSaved(page, saveText(2000, owned));
  await page.locator('#to-shop').click();
  await page.locator(`${card('rocket-t1')} .pick`).click();
  await run(page, 450);
  await page.locator(buy('rocket-t1')).click();
  await page.locator('#shop-back').click();
  expect(await shown(page)).toContain('rocket-t1');
  expect(problems).toEqual([]);
});

/** Each box is at least 48 px both ways, inside the window and apart from the others. */
function expectTargets(all: Box[], width: number, height: number): void {
  for (const box of all) {
    expect(Math.min(box.width, box.height), `${box.name} at ${width}`).toBeGreaterThanOrEqual(48);
  }
  expectApart(all, width, height);
}

async function expectStill(page: Page, selector: string): Promise<void> {
  const actions = await page
    .locator(selector)
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).touchAction));
  expect(actions.length, selector).toBeGreaterThan(0);
  expect(new Set(actions), selector).toEqual(new Set(['none']));
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
}

/** Nothing in these elements sticks out of them. */
async function expectContained(page: Page, selector: string): Promise<void> {
  const out = await page.locator(selector).evaluateAll((els) =>
    els.flatMap((el) => {
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll('svg, .value, .price, canvas, .owned')]
        .filter((child) => child.checkVisibility({ visibilityProperty: true }))
        .filter((child) => {
          const c = child.getBoundingClientRect();
          return (
            c.left < box.left - 0.5 ||
            c.right > box.right + 0.5 ||
            c.top < box.top - 0.5 ||
            c.bottom > box.bottom + 0.5
          );
        })
        .map((child) => `${el.id || (el as HTMLElement).dataset.shop}: ${child.outerHTML}`);
    }),
  );
  expect(out).toEqual([]);
}

const names = async (page: Page, selector: string, attribute: string) =>
  (await page.locator(selector).evaluateAll((els, a) => els.map((el) => el.getAttribute(a)!), attribute))
    .map((value) => `[${attribute}="${value}"]`);

/** The garage with its fullest Race button: every missing part and a loose one. */
async function expectGarage(page: Page, width: number, height: number, minCell: number) {
  const slots = await names(page, '[data-tray]:visible', 'data-tray');
  const arrows = (await page.locator('#tray-arrows').isVisible()) ? ['#tray-prev', '#tray-next'] : [];
  const all = await boxes(page, [...slots, ...arrows, '#to-shop', '#to-settings', '#race']);
  const d = await page.locator('#stage').evaluate((el) => ({ ...(el as HTMLElement).dataset }));
  const side = Number(d.gridCell);
  expect(side, `cell at ${width}`).toBeGreaterThanOrEqual(minCell);
  const grid = { x: Number(d.gridLeft), y: Number(d.gridTop), width: side * 12, height: side * 8 };
  expectTargets(all, width, height);
  expectApart([{ name: 'grid', ...grid }, ...all], width, height);
  await expectStill(page, '[data-screen="garage"] .side button');
  await expectContained(page, '#to-shop, #race');
}

for (const [pages, kinds] of [
  ['one page', 6],
  ['several pages', 26],
] as const) {
  test(`new screens layout: the garage with ${pages} of parts`, async ({ page }) => {
    const owned = Object.fromEntries(IDS.slice(0, kinds).map((id) => [id, 99]));
    const problems = await openSaved(page, saveText(99999, owned, [['brick-2x1', 0, 0]]));
    for (const size of SIZES) {
      await resize_(page, size.width, size.height);
      await expectGarage(page, size.width, size.height, size.cell);
    }
    expect(problems).toEqual([]);
  });
}

/** `resize` waits for frames, which a stopped clock does not give by itself. */
async function resize_(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await run(page, 100);
}

async function expectShop(page: Page, width: number, height: number): Promise<void> {
  const cards = await names(page, '[data-shop]', 'data-shop');
  expect(cards).toHaveLength(22);
  expectTargets(await boxes(page, ['#shop-back', '#shop-coins', ...cards]), width, height);
  const [chosen, button] = await boxes(page, [card('motor-t3'), buy('motor-t3')]);
  expect(Math.min(button!.width, button!.height), `buy at ${width}`).toBeGreaterThanOrEqual(48);
  expect(button!.x).toBeGreaterThanOrEqual(chosen!.x);
  expect(button!.y).toBeGreaterThanOrEqual(chosen!.y);
  expect(button!.x + button!.width).toBeLessThanOrEqual(chosen!.x + chosen!.width);
  expect(button!.y + button!.height).toBeLessThanOrEqual(chosen!.y + chosen!.height);
  await expectStill(page, '[data-screen="shop"], [data-screen="shop"] *');
  await expectContained(page, '#shop-coins, [data-shop]');
}

test('new screens layout: the shop with a card selected', async ({ page }) => {
  const problems = await openSaved(page, saveText(99999, { 'motor-t3': 99, 'wheel-t1': 98 }));
  await page.locator('#to-shop').click();
  // 99 is the most that can be owned.
  await expect(page.locator(card('motor-t3'))).toHaveAttribute('aria-disabled', 'true');
  await openSaved_(page, saveText(99999));
  await page.locator('#to-shop').click();
  await page.locator(`${card('motor-t3')} .pick`).click();
  for (const size of SIZES) {
    await resize_(page, size.width, size.height);
    await expectShop(page, size.width, size.height);
  }
  expect(problems).toEqual([]);
});

/** Another save into an open page. */
async function openSaved_(page: Page, text: string): Promise<void> {
  await page.evaluate((value) => localStorage.setItem('brick-racer:save', value), text);
  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
}

async function expectSettings(page: Page, width: number, height: number, confirm: boolean) {
  const buttons = confirm ? ['#start-over-hold', '#start-over-cancel'] : ['#start-over'];
  expectTargets(await boxes(page, ['#settings-back', ...buttons]), width, height);
  await expectStill(page, '[data-screen="settings"], [data-screen="settings"] *');
}

test('new screens layout: settings and the confirmation', async ({ page }) => {
  const problems = await open(page);
  await page.locator('#to-settings').click();
  for (const confirm of [false, true]) {
    if (confirm) await page.locator('#start-over').click();
    for (const size of SIZES) {
      await resize(page, size.width, size.height);
      await expectSettings(page, size.width, size.height, confirm);
    }
  }
  expect(problems).toEqual([]);
});

/** A desktop window taller than wide, with a mouse; the same in both projects. */
async function narrow(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: false,
    isMobile: false,
    baseURL,
  });
  return { context, page: await context.newPage() };
}

/** Gas and rocket held, no tilt: finishes with air time and a flip. */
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
const STUNT_OWNED = { 'wheel-t1': 2, 'motor-t2': 1, 'battery-t1': 1, 'rocket-t1': 1, 'rocket-t3': 3 };

test('narrow window: race buttons and the coin split stay apart and inside', async ({
  browser,
  baseURL,
}) => {
  const { context, page } = await narrow(browser, baseURL);
  const problems = await openSaved(page, saveText(0, STUNT_OWNED, STUNT));
  await page.locator('#race').click();
  const controls = ['tilt-up', 'tilt-down', 'brake', 'gas', 'rocket'].map(control);
  expectTargets(await boxes(page, [...controls, '#back']), 390, 844);

  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowUp');
  const results = page.locator('[data-screen="results"]');
  for (let i = 0; i < 100 && !(await results.isVisible()); i++) await run(page, 1000);
  await expect(page.locator('#split [data-source]')).toHaveCount(4);
  const [box] = await boxes(page, ['#card']);
  expectApart([box!], 390, 844);
  const items = await boxes(page, await names(page, '#split [data-source]', 'data-source'));
  for (const item of items) {
    expect(item.x, item.name).toBeGreaterThanOrEqual(box!.x);
    expect(item.x + item.width, item.name).toBeLessThanOrEqual(box!.x + box!.width);
    expect(item.y, item.name).toBeGreaterThanOrEqual(box!.y);
    expect(item.y + item.height, item.name).toBeLessThanOrEqual(box!.y + box!.height);
  }
  expectApart(items, 390, 844);
  expect(problems).toEqual([]);
  await context.close();
});

test('narrow window: the garage fits its parts and buttons', async ({ browser, baseURL }) => {
  const { context, page } = await narrow(browser, baseURL);
  const owned = Object.fromEntries(IDS.map((id) => [id, 99]));
  const problems = await openSaved(page, saveText(99999, owned, [['brick-2x1', 0, 0]]));
  await expectGarage(page, 390, 844, 16);
  expect(problems).toEqual([]);
  await context.close();
});

test('narrow window: shop and settings fit', async ({ browser, baseURL }) => {
  const { context, page } = await narrow(browser, baseURL);
  const problems = await openSaved(page, saveText(99999));
  await page.locator('#to-shop').click();
  await page.locator(`${card('motor-t3')} .pick`).click();
  await expectShop(page, 390, 844);
  await page.locator('#shop-back').click();
  await page.locator('#to-settings').click();
  await page.locator('#start-over').click();
  await expectSettings(page, 390, 844, true);
  expect(problems).toEqual([]);
  await context.close();
});
