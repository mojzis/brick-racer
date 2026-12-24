/** R16: names, count, price and the panel of the shop fit at every size; bars and icons as drawn. */
import { expect, test, type Page } from '@playwright/test';
import {
  CHARGE_ICON,
  DRAIN_ICON,
  HEIGHT_ICON,
  POWER_ICON,
  SOFT_ICON,
  SPEED_ICON,
  STEADY_ICON,
  TIME_ICON,
  WEIGHT_ICON,
} from '../src/ui/icons';
import { boxes, buy, card, expectApart, iconsApart, openSaved, resizeFrozen, run, saveText } from './helpers';

const INSETS = { left: 44, right: 44, bottom: 21 };
const NONE = { left: 0, right: 0, bottom: 0 };
const SIZES = [
  { width: 1280, height: 720, insets: NONE },
  { width: 1000, height: 700, insets: NONE },
  { width: 701, height: 640, insets: NONE },
  { width: 501, height: 900, insets: NONE },
  { width: 863, height: 360, insets: NONE },
  { width: 667, height: 375, insets: NONE },
  { width: 568, height: 320, insets: NONE },
  { width: 568, height: 320, insets: INSETS },
  { width: 390, height: 844, insets: NONE },
];
/** One of each kind; the motor and the rocket have the longest prices. */
const CHOSEN = [
  'brick-2x1', 'wheel-t3', 'motor-t3', 'battery-t2', 'spring-t2', 'wing-t2', 'bumper-t2', 'rocket-t3',
];
/** 98 can still be bought and is as wide as 99. */
const MANY = Object.fromEntries(
  ['wheel', 'motor', 'battery', 'spring', 'wing', 'bumper', 'rocket']
    .flatMap((kind) => [1, 2, 3].map((tier) => `${kind}-t${tier}`))
    .concat('brick-2x1')
    .map((id) => [id, 98]),
);

const pick = (page: Page, id: string) =>
  page.locator(`${card(id)} .pick`).evaluate((el) => (el as HTMLElement).click());

/** What is wrong with the shop as it stands: texts cut, outside or over each other. */
const faults = (page: Page, chosen: string | null) =>
  page.evaluate((chosen) => {
    const found: string[] = [];
    const visible = (el: Element) => el.checkVisibility({ visibilityProperty: true });
    /** Of the text itself, not of the box it is in. */
    const lines = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].filter((r) => r.width > 0);
    };
    type Edges = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
    const inside = (a: Edges, b: Edges) =>
      a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
    const meet = (a: Edges, b: Edges) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    /** Font boxes are taller than their digits and letters. */
    const ink = (r: DOMRect): Edges => {
      const spare = r.height * 0.2;
      return { left: r.left, right: r.right, top: r.top + spare, bottom: r.bottom - spare };
    };

    const cards = [...document.querySelectorAll<HTMLElement>('[data-shop]')];
    for (const el of cards) {
      const id = el.dataset.shop!;
      const box = el.getBoundingClientRect();
      const canvas = el.querySelector('canvas')!.getBoundingClientRect();
      if (!inside(canvas, box)) found.push(`${id}: picture sticks out`);
      const names = [...el.querySelectorAll('.name')].filter(visible);
      if (names.length !== 1) found.push(`${id}: ${names.length} names`);
      if (window.innerHeight > 350) {
        for (const name of names) {
          if (name.closest('.pick') && name.getBoundingClientRect().bottom > canvas.top - 1.9) {
            found.push(`${id}: name touches the picture`);
          }
        }
        // Inside the border of 3 px.
        if (id === chosen && canvas.top < box.top + 3 + 1.9) found.push(`${id}: picture at the border`);
      }
      const price = [...el.querySelectorAll('.price')].filter(visible);
      if (price.length !== 1) found.push(`${id}: ${price.length} prices`);
      const nameLines = names.flatMap(lines);
      const rows = new Set(nameLines.map((r) => Math.round(r.top)));
      if (rows.size < 1 || rows.size > 2) found.push(`${id}: name on ${rows.size} rows`);
      const count = lines(el.querySelector('.owned')!).map(ink);
      const priceBox = price.map((p) => p.getBoundingClientRect());
      for (const r of [...nameLines.map(ink), ...count, ...priceBox]) {
        if (!inside(r, box)) found.push(`${id}: text sticks out`);
      }
      for (const c of count) {
        if (nameLines.map(ink).some((r) => meet(c, r))) found.push(`${id}: count meets name`);
        if (priceBox.some((r) => meet(c, r))) found.push(`${id}: count meets price`);
      }
      for (const p of priceBox) {
        if (nameLines.map(ink).some((r) => meet(p, r))) found.push(`${id}: name meets price`);
      }
    }

    const panel = document.querySelector<HTMLElement>('#shop-info')!;
    const box = panel.getBoundingClientRect();
    if (chosen) {
      const line = panel.querySelector('.line')!;
      const text = lines(line);
      if (text.length !== 1) found.push(`line in ${text.length} rows`);
      for (const r of text.map(ink)) if (!inside(r, box)) found.push(`line sticks out: ${r.right - box.right}`);
      for (const el of panel.querySelectorAll('svg, canvas, .track, .stat')) {
        if (!inside(el.getBoundingClientRect(), box)) found.push(`${el.className || el.tagName} sticks out`);
      }
      for (const el of panel.querySelectorAll('.stat svg')) {
        if (el.getBoundingClientRect().width < 24) found.push('small icon');
      }
      for (const el of panel.querySelectorAll('.key canvas')) {
        if (el.getBoundingClientRect().height < 16) found.push('small key picture');
      }
      const selected = document.querySelector(`[data-shop="${chosen}"]`)!;
      const picture = selected.querySelector('canvas')!.getBoundingClientRect();
      const button = selected.querySelector('[data-buy]')!.getBoundingClientRect();
      if (button.height < 48 || button.width < 48) found.push('small buy button');
      if (picture.bottom > button.top) found.push(`picture ${picture.bottom - button.top} px under buy`);
    }
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth || root.scrollHeight > root.clientHeight) found.push('page scrolls');
    return found;
  }, chosen);

test('R16 shop captions layout: names, counts, prices and the panel fit at nine sizes', async ({ page }) => {
  await page.setViewportSize(SIZES[0]!);
  const problems = await openSaved(page, saveText(99999, MANY));
  await page.locator('#to-shop').click();
  const session = await page.context().newCDPSession(page);
  const ids = await page
    .locator('[data-shop]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.shop!));
  expect(ids).toHaveLength(22);
  const selectors = ['#shop-back', '#shop-info', '#shop-coins', ...ids.map(card)];
  for (const { width, height, insets } of SIZES) {
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await resizeFrozen(page, width, height);
    // Without a selection first.
    await page.locator('#shop-back').click();
    await page.locator('#to-shop').click();
    const note = `${width}x${height}${insets === INSETS ? ' with insets' : ''}`;
    const before = await boxes(page, selectors);
    expectApart(before, width, height);
    expect(Math.min(...before.map((b) => b.x)), note).toBeGreaterThanOrEqual(insets.left);
    expect(Math.max(...before.map((b) => b.x + b.width)), note).toBeLessThanOrEqual(width - insets.right);
    expect(Math.max(...before.map((b) => b.y + b.height)), note).toBeLessThanOrEqual(height - insets.bottom);
    expect(await faults(page, null), note).toEqual([]);
    for (const id of CHOSEN) {
      await pick(page, id);
      await expect(page.locator(buy(id))).toBeVisible();
      expect(await faults(page, id), `${note} ${id}`).toEqual([]);
      expect(await boxes(page, selectors), `${note} ${id}`).toEqual(before);
      const onButton = height <= 500 || width <= 500;
      await expect(page.locator(`${buy(id)} .name`)).toBeVisible({ visible: onButton });
    }
    if (width === 1280) {
      // Large cards for a large window.
      const at = page.locator(card('wheel-t2'));
      await expect(at.locator('.pick .name')).toHaveCSS('font-size', '18px');
      await expect(at.locator('.pick .price')).toHaveCSS('font-size', '20px');
      await expect(at.locator('canvas')).toHaveCSS('width', '96px');
    }
  }
  expect(problems).toEqual([]);
});

test('R16 shop captions layout: a selected card and the panel stay through a rotation', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  // 99 cannot be bought, so the card keeps its name and price.
  const problems = await openSaved(page, saveText(99999, { ...MANY, 'motor-t3': 99 }));
  await page.locator('#to-shop').click();
  await pick(page, 'motor-t3');
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [568, 320],
  ] as const) {
    await resizeFrozen(page, width, height);
    await expect(page.locator(card('motor-t3'))).toHaveAttribute('data-selected');
    await expect(page.locator('#shop-info')).toHaveAttribute('data-for', 'motor-t3');
    await expect(page.locator('[data-buy]:visible')).toHaveCount(0);
    expect(await faults(page, null), `${width}`).toEqual([]);
  }
  await run(page, 450);
  await page.locator(`${card('motor-t3')} .pick`).press('Enter');
  await expect(page.locator(card('motor-t3'))).toHaveAttribute('data-owned', '99');
  expect(problems).toEqual([]);
});

test('R16 shop captions: a tick marks the row of the owned part, and pictures are level with their bars', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const problems = await openSaved(page, saveText(99999, { 'wheel-t2': 1, 'motor-t1': 1 }));
  await page.locator('#to-shop').click();
  const session = await page.context().newCDPSession(page);
  for (const [width, height, insets, picture] of [
    [1280, 720, NONE, 24],
    [863, 360, NONE, 16],
    [568, 320, INSETS, 16],
  ] as const) {
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await resizeFrozen(page, width, height);
    for (const [id, rows] of [
      ['wheel-t1', 2],
      ['motor-t2', 2],
      ['rocket-t3', 1],
    ] as const) {
      const note = `${width}x${height} ${id}`;
      await pick(page, id);
      // Redrawn when the window's size class changes, which may come a frame late.
      await expect(page.locator('.key canvas').first(), note).toHaveCSS('height', `${picture}px`);
      const { pictures, bars, ticks, widths } = await page.locator('#shop-info').evaluate((panel) => {
        const of = (selector: string) =>
          [...panel.querySelectorAll(selector)].map((el) => el.getBoundingClientRect());
        const middles = (selector: string) => of(selector).map((r) => r.top + r.height / 2);
        return {
          pictures: middles('.key canvas'),
          bars: middles('.stat:nth-child(2) .track'),
          ticks: of('.mine svg').map((r) => ({ top: r.top, bottom: r.bottom, width: r.width })),
          widths: of('.track').map((r) => r.width),
        };
      });
      expect(pictures, note).toHaveLength(rows);
      expect(bars, note).toHaveLength(rows);
      pictures.forEach((y, i) => expect(Math.abs(y - bars[i]!), `${note} row ${i}`).toBeLessThanOrEqual(1));
      expect(Math.min(...widths), note).toBeGreaterThan(40);
      expect(ticks, note).toHaveLength(rows - 1);
      for (const tick of ticks) {
        expect(tick.width, note).toBeGreaterThanOrEqual(12);
        expect(tick.top, note).toBeGreaterThanOrEqual(bars[1]! - picture / 2);
        expect(tick.bottom, note).toBeLessThanOrEqual(bars[1]! + picture / 2);
      }
    }
  }
  expect(problems).toEqual([]);
});

test('R16 shop captions: bars are as long as their shares and stand out from the track', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const problems = await openSaved(page, saveText(99999, { 'motor-t2': 1, 'bumper-t1': 1, 'wheel-t3': 1 }));
  await page.locator('#to-shop').click();
  const colours: Record<string, string> = {};
  for (const id of ['motor-t1', 'bumper-t3', 'wheel-t1', 'spring-t2']) {
    await pick(page, id);
    const bars = await page.locator('#shop-info [data-stat]').evaluateAll((stats) =>
      stats.flatMap((el) => {
        const { share, best } = (el as HTMLElement).dataset;
        const wanted = [share, best].filter((s) => s !== undefined).map(Number);
        const tracks = [...el.querySelectorAll('.track')];
        if (tracks.length !== wanted.length) throw new Error('a bar without its share');
        return tracks.map((track, i) => {
          const fill = track.firstElementChild!;
          return {
            wanted: wanted[i]!,
            full: track.getBoundingClientRect().width,
            drawn: fill.getBoundingClientRect().width,
            kind: fill.className,
            fill: getComputedStyle(fill).backgroundColor,
            track: getComputedStyle(track).backgroundColor,
          };
        });
      }),
    );
    expect(bars.length, id).toBeGreaterThan(0);
    for (const bar of bars) {
      expect(bar.full, id).toBeGreaterThan(40);
      // 1 px, and the track's border of 1 px at each end.
      expect(Math.abs(bar.drawn - bar.wanted * bar.full), `${id} ${bar.kind}`).toBeLessThanOrEqual(3);
      expect(contrast(bar.fill, bar.track), bar.kind).toBeGreaterThanOrEqual(3);
      colours[bar.kind] = bar.fill;
    }
  }
  expect(Object.keys(colours).sort()).toEqual(['fill best', 'fill cost', 'fill good']);
  expect(new Set(Object.values(colours)).size).toBe(3);
  expect(problems).toEqual([]);
});

/** WCAG contrast of two `rgb()` colours. */
function contrast(a: string, b: string): number {
  const luminance = (colour: string) => {
    const [r, g, b] = colour.match(/[\d.]+/g)!.map((c) => {
      const v = Number(c) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

test('R18 shop captions: no two stat icons look alike', async ({ page }) => {
  const icons = Object.entries({
    speed: SPEED_ICON,
    power: POWER_ICON,
    drain: DRAIN_ICON,
    battery: CHARGE_ICON,
    softness: SOFT_ICON,
    steadiness: STEADY_ICON,
    height: HEIGHT_ICON,
    burn: TIME_ICON,
    weight: WEIGHT_ICON,
  });
  const pairs: { pair: string; share: number }[] = [];
  for (const [i, [name, icon]] of icons.slice(0, -1).entries()) {
    const others = icons.slice(i + 1);
    const shares = await iconsApart(page, [icon, ...others.map(([, other]) => other)]);
    shares.forEach((share, k) => pairs.push({ pair: `${name}, ${others[k]![0]}`, share }));
  }
  expect(pairs).toHaveLength(36);
  const closest = pairs.sort((a, b) => a.share - b.share)[0]!;
  test.info().annotations.push({ type: 'closest', description: `${closest.pair}: ${closest.share}` });
  expect(closest.share, closest.pair).toBeGreaterThan(0.5);
});
