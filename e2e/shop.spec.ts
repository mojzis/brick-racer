/** R7: buying parts, and the loop from a race to a new part. */
import { expect, test, type Page } from '@playwright/test';
import {
  add,
  blueprint,
  build,
  buy,
  card,
  cell,
  centre,
  coins,
  control,
  counts,
  dragFor,
  finger,
  freeze,
  open,
  openSaved,
  press,
  purchase,
  REF,
  result,
  resize,
  results,
  run,
  saveText,
  seed,
  slot,
  stored,
  touch,
  value,
  startRace,
} from './helpers';

const PRICES: Record<string, number> = {
  'brick-2x1': 20,
  'wheel-t1': 90,
  'wheel-t2': 250,
  'wheel-t3': 600,
  'motor-t1': 180,
  'motor-t2': 450,
  'motor-t3': 1000,
  'battery-t1': 120,
  'battery-t2': 300,
  'battery-t3': 700,
  'spring-t1': 80,
  'spring-t2': 220,
  'spring-t3': 550,
  'wing-t1': 100,
  'wing-t2': 260,
  'wing-t3': 650,
  'bumper-t1': 60,
  'bumper-t2': 180,
  'bumper-t3': 500,
  'rocket-t1': 200,
  'rocket-t2': 500,
  'rocket-t3': 1200,
};

async function shop(page: Page, money: number, isMobile: boolean): Promise<string[]> {
  const problems = await openSaved(page, saveText(money));
  await press(page, '#to-shop', isMobile);
  await expect(page.locator('[data-screen="shop"]')).toBeVisible();
  return problems;
}

const owned = (page: Page, id: string) =>
  page.locator(card(id)).getAttribute('data-owned').then(Number);

/** How opaque an element looks: its own opacity times that of everything around it. */
const opacity = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    let product = 1;
    for (let at: Element | null = el; at; at = at.parentElement) {
      product *= Number(getComputedStyle(at).opacity);
    }
    return product;
  });

test('shop cards: 22 parts with their prices, dimmed above the coins', async ({ page, isMobile }) => {
  const problems = await shop(page, 200, isMobile);
  await expect(page.locator('[data-shop]')).toHaveCount(22);
  expect(await coins(page)).toBe(200);
  for (const [id, price] of Object.entries(PRICES)) {
    const dear = price > 200;
    await expect(page.locator(card(id))).toHaveAttribute('data-price', String(price));
    await expect(page.locator(card(id))).toHaveAttribute('data-refused', String(dear));
    await expect(page.locator(`${card(id)} .pick .price`)).toHaveText(String(price));
    expect(await opacity(page, `${card(id)} .picture`), id).toBeCloseTo(dear ? 0.35 : 1);
    expect(await opacity(page, `${card(id)} .pick .price`), id).toBe(1);
  }
  expect(await owned(page, 'brick-2x1')).toBe(6);
  expect(await owned(page, 'wheel-t1')).toBe(0);
  expect(problems).toEqual([]);
});

test('shop cards: two taps buy one part, which can be built in', async ({ page, isMobile }) => {
  const problems = await shop(page, 200, isMobile);
  await press(page, card('wheel-t1'), isMobile);
  await expect(page.locator(card('wheel-t1'))).toHaveAttribute('data-selected');
  const box = (await page.locator(buy('wheel-t1')).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(48);
  expect(await coins(page)).toBe(200);

  // Another card takes the selection.
  await press(page, card('bumper-t1'), isMobile);
  await expect(page.locator('[data-buy]:visible')).toHaveCount(1);
  await expect(page.locator(buy('bumper-t1'))).toBeVisible();

  await purchase(page, 'wheel-t1', isMobile);
  expect(await coins(page)).toBe(110);
  expect(await owned(page, 'wheel-t1')).toBe(1);
  // One more is affordable, so the card stays selected.
  await expect(page.locator(buy('wheel-t1'))).toBeVisible();
  expect(JSON.parse((await stored(page))!)).toMatchObject({ coins: 110, owned: { 'wheel-t1': 1 } });

  await press(page, '#shop-back', isMobile);
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', '110');
  expect((await counts(page))['wheel-t1']).toBe(1);
  await add(page, dragFor(isMobile), 'wheel-t1', 9, 0);
  expect(await blueprint(page)).toEqual([{ id: 'wheel-t1', x: 9, y: 0 }]);

  // Leaving the shop forgot the selection.
  await press(page, '#to-shop', isMobile);
  await expect(page.locator('[data-buy]:visible')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('shop cards: one tap, a quick double tap and a dimmed card buy nothing', async ({
  page,
  isMobile,
}) => {
  const problems = await shop(page, 100, isMobile);
  const unchanged = async (note: string) => {
    await run(page, 1000);
    expect(await coins(page), note).toBe(100);
    await page.reload({ waitUntil: 'networkidle' });
    await freeze(page);
    await press(page, '#to-shop', isMobile);
    expect(await coins(page), `${note}, after a reload`).toBe(100);
    expect(await owned(page, 'wheel-t1'), note).toBe(0);
  };
  const tap = async (at: { x: number; y: number }) => {
    if (isMobile) {
      await touch(page, 'Start', at);
      await touch(page, 'End');
    } else {
      await page.mouse.click(at.x, at.y);
    }
  };

  await press(page, card('wheel-t1'), isMobile);
  await unchanged('one tap');

  await press(page, card('wheel-t1'), isMobile);
  const onBuy = await centre(page, buy('wheel-t1'));
  await run(page, 100);
  await tap(onBuy);
  await expect(page.locator(buy('wheel-t1'))).toBeVisible();
  expect(await coins(page)).toBe(100);
  // A press that began inside the guard time does not count when it ends later.
  if (isMobile) await touch(page, 'Start', onBuy);
  else {
    await page.mouse.move(onBuy.x, onBuy.y);
    await page.mouse.down();
  }
  await run(page, 600);
  if (isMobile) await touch(page, 'End');
  else await page.mouse.up();
  await unchanged('a quick double tap');

  await tap(await centre(page, card('motor-t1')));
  await expect(page.locator('[data-buy]:visible')).toHaveCount(0);
  await run(page, 450);
  await tap(await centre(page, card('motor-t1')));
  await unchanged('a dimmed card');
  expect(problems).toEqual([]);
});

test('shop cards: Enter buys once however long it is held, down to 0 coins', async ({
  page,
  isMobile,
}) => {
  const problems = await shop(page, 270, isMobile);
  await page.locator(`${card('wheel-t1')} .pick`).press('Enter');
  await run(page, 450);
  await page.locator(buy('wheel-t1')).focus();
  await page.keyboard.press('Enter');
  expect(await coins(page)).toBe(180);
  // Not yet: the guard starts again after each purchase.
  await page.keyboard.press('Enter');
  expect(await coins(page)).toBe(180);
  await run(page, 450);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.down('Enter');
    await run(page, 500);
  }
  await page.keyboard.up('Enter');
  expect(await coins(page)).toBe(90);
  await page.keyboard.press('Enter');
  expect(await coins(page)).toBe(0);
  expect(await owned(page, 'wheel-t1')).toBe(3);
  await expect(page.locator('[data-buy]:visible')).toHaveCount(0);
  await expect(page.locator(card('wheel-t1'))).toHaveAttribute('data-refused', 'true');
  expect(problems).toEqual([]);
});

test('shop pair: two wheels in one visit, and both are built in', async ({ page, isMobile }) => {
  const problems = await shop(page, 200, isMobile);
  await purchase(page, 'wheel-t1', isMobile);
  await run(page, 450);
  await press(page, buy('wheel-t1'), isMobile);
  expect(await coins(page)).toBe(20);
  expect(await owned(page, 'wheel-t1')).toBe(2);

  await press(page, '#shop-back', isMobile);
  await add(page, dragFor(isMobile), 'wheel-t1', 9, 0);
  await add(page, dragFor(isMobile), 'wheel-t1', 10, 0);
  expect((await blueprint(page)).map((p) => p.id)).toEqual(['wheel-t1', 'wheel-t1']);
  expect(problems).toEqual([]);
});

test('shop pair: two fingers on the buy button at once buy one', async ({ page, isMobile }) => {
  const problems = await shop(page, 500, isMobile);
  await press(page, card('wheel-t1'), isMobile);
  await run(page, 450);
  const one = await finger(page, buy('wheel-t1'), 1);
  const two = { ...one, x: one.x + 8, id: 2 };
  await touch(page, 'Start', one);
  await touch(page, 'Start', one, two);
  await touch(page, 'End', one);
  expect(await coins(page)).toBe(410);
  // The second finger went down before that purchase: not even later does it count.
  await run(page, 600);
  await touch(page, 'End', two);
  expect(await coins(page)).toBe(410);
  expect(await owned(page, 'wheel-t1')).toBe(1);
  expect(problems).toEqual([]);
});

test('other finger shop: buying and paging while the gas is still held', async ({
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
  // Seven slots: the tray has a second page.
  const problems = await openSaved(page, saveText(100, { 'wheel-t1': 1, 'motor-t1': 1 }, tall));
  await startRace(page, (selector) => press(page, selector, isMobile));
  const held = await finger(page, control('gas'), 1);
  await touch(page, 'Start', held);
  for (let i = 0; i < 20 && !(await results(page).isVisible()); i++) await run(page, 500);
  await expect(results(page)).toBeVisible();
  await run(page, 900);

  const tap = async (selector: string) => {
    const at = await finger(page, selector, 2);
    await touch(page, 'Start', held, at);
    await touch(page, 'End', at);
  };
  await tap('#to-garage');
  const money = await value(page, '#to-shop');
  await tap('#to-shop');
  await tap(card('brick-2x1'));
  await run(page, 450);
  await tap(buy('brick-2x1'));
  expect(await coins(page)).toBe(money - 20);
  await tap('#shop-back');
  await expect(page.locator('[data-screen="garage"]')).toBeVisible();
  await expect(page.locator('#tray')).toHaveAttribute('data-page', '0');
  await tap('#tray-next');
  await expect(page.locator('#tray')).toHaveAttribute('data-page', '1');
  await touch(page, 'End', held);
  expect(problems).toEqual([]);
});

test('shop cards: the picture of a selected card stays in place and clear of buy', async ({
  page,
  isMobile,
}) => {
  const problems = await open(page);
  await seed(page, saveText(600));
  await press(page, '#to-shop', isMobile);
  const picture = page.locator(`${card('wheel-t2')} canvas`);
  await resize(page, 1280, 720);
  const before = (await picture.boundingBox())!;
  await press(page, card('wheel-t2'), isMobile);
  await expect(page.locator(buy('wheel-t2'))).toBeVisible();
  expect((await picture.boundingBox())!.y).toBe(before.y);
  for (const [width, height] of [
    [1280, 720],
    [1280, 520],
    [863, 360],
    [667, 375],
    [568, 320],
    [390, 844],
  ] as const) {
    await resize(page, width, height);
    const shown = (await picture.boundingBox())!;
    const button = (await page.locator(buy('wheel-t2')).boundingBox())!;
    expect(shown.y + shown.height, `${width}x${height}`).toBeLessThanOrEqual(button.y);
  }
  expect(problems).toEqual([]);
});

test('whole loop: build, race, buy, build in, reload and race again', async ({ page, isMobile }) => {
  test.setTimeout(180_000);
  const drag = dragFor(isMobile);
  // With what one starter run pays, just enough for a wheel.
  const problems = await openSaved(page, saveText(30));
  await build(page, drag);
  const raceUntilEmpty = async () => {
    await startRace(page, (selector) => press(page, selector, isMobile));
    await page.keyboard.down('ArrowRight');
    for (let i = 0; i < 100 && !(await results(page).isVisible()); i++) await run(page, 1000);
    await page.keyboard.up('ArrowRight');
    await expect(results(page)).toBeVisible();
    const won = await result(page, 'coins');
    await run(page, 600);
    await press(page, '#to-garage', isMobile);
    return won;
  };

  const won = await raceUntilEmpty();
  expect(won).toBeGreaterThanOrEqual(60);
  await press(page, '#to-shop', isMobile);
  await purchase(page, 'wheel-t1', isMobile);
  await press(page, '#shop-back', isMobile);

  await drag(page, await cell(page, 9, 0, 'wheel-small'), await slot(page, 'seat'));
  await add(page, drag, 'wheel-t1', 9, 0);
  const built = await blueprint(page);
  expect(built).toHaveLength(REF.length);

  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await blueprint(page)).toEqual(built);
  await expect(page.locator('#to-shop')).toHaveAttribute('data-value', String(30 + won - 90));
  await raceUntilEmpty();
  expect(await value(page, '#to-shop')).toBeGreaterThan(30 + won - 90);
  expect(problems).toEqual([]);
});

/** What the panel says of the selected part. */
const info = (page: Page) =>
  page.locator('#shop-info').evaluate((panel) => ({
    part: panel.dataset.for,
    line: panel.querySelector('.line')?.textContent,
    pictures: panel.querySelectorAll('.key canvas').length,
    stats: [...panel.querySelectorAll<HTMLElement>('[data-stat]')].map(({ dataset }) => [
      dataset.stat,
      Number(dataset.share).toFixed(3),
      dataset.best === undefined ? null : Number(dataset.best).toFixed(3),
    ]),
    bars: panel.querySelectorAll('.fill').length,
  }));
const EMPTY = { part: undefined, line: undefined, pictures: 0, stats: [], bars: 0 };

/** Taps the middle of a part of the page, whether it can be bought or not. */
async function tapAt(page: Page, at: { x: number; y: number }, isMobile: boolean): Promise<void> {
  if (isMobile) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
}

test('C17 R16 shop captions: the first tap shows name, bars, best owned and line, and buys nothing', async ({
  page,
  isMobile,
}) => {
  const problems = await shop(page, 1000, isMobile);
  await expect(page.locator(`${card('motor-t1')} .pick .name`)).toHaveText('Motor');
  expect(await info(page)).toEqual(EMPTY);
  const before = await stored(page);

  await press(page, card('motor-t1'), isMobile);
  expect(await info(page)).toEqual({
    part: 'motor-t1',
    line: 'Faster, but uses more battery',
    pictures: 2,
    stats: [
      ['speed', '0.714', '0.524'],
      ['power', '0.486', '0.286'],
      ['drain', '0.650', '0.500'],
    ],
    bars: 6,
  });
  await expect(page.locator('#shop-info .line')).toBeVisible();
  await expect(page.locator(`${card('motor-t1')} .name:visible`)).toHaveText('Motor');
  await expect(page.locator('[data-stat="drain"]')).toHaveAttribute(
    'aria-label',
    'Battery use: 65 %, your best: 50 %',
  );
  expect(await coins(page)).toBe(1000);
  expect(await owned(page, 'motor-t1')).toBe(0);
  expect(await stored(page)).toBe(before);

  await page.reload({ waitUntil: 'networkidle' });
  await freeze(page);
  expect(await stored(page)).toBe(before);
  await press(page, '#to-shop', isMobile);
  expect(await coins(page)).toBe(1000);
  expect(await owned(page, 'motor-t1')).toBe(0);
  expect(await info(page)).toEqual(EMPTY);
  expect(problems).toEqual([]);
});

test('C17 R16 shop captions: one row of bars with none of the kind owned', async ({ page, isMobile }) => {
  const problems = await shop(page, 1000, isMobile);
  await press(page, card('spring-t2'), isMobile);
  expect(await info(page)).toEqual({
    part: 'spring-t2',
    line: 'Put a wheel under for a soft ride',
    pictures: 1,
    stats: [['softness', '0.740', null]],
    bars: 1,
  });
  // Leaving forgets it.
  await press(page, '#shop-back', isMobile);
  await press(page, '#to-shop', isMobile);
  expect(await info(page)).toEqual(EMPTY);
  expect(problems).toEqual([]);
});

test('C17 R16 shop captions: a dear card can be looked at but not bought', async ({ page, isMobile }) => {
  const problems = await shop(page, 0, isMobile);
  const dear = page.locator(card('motor-t3'));
  const box = (await dear.boundingBox())!;
  const pick = page.locator(`${card('motor-t3')} .pick`);
  // It works, so nothing may call it disabled; its name tells the state.
  await expect(pick).toBeEnabled();
  await expect(pick).toHaveAccessibleName("Super motor, 1000 coins, 0 owned, can't be bought now");
  await press(page, `${card('motor-t3')} .pick`, isMobile);
  await expect(dear).toHaveAttribute('data-selected');
  await expect(dear).toHaveAttribute('data-refused', 'true');
  expect((await info(page)).part).toBe('motor-t3');
  await expect(page.locator(`${card('motor-t3')} .pick .price`)).toBeVisible();
  await expect(page.locator(`${card('motor-t3')} .pick .name`)).toBeVisible();
  const border = (id: string) =>
    page.locator(`${card(id)} .pick`).evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await border('motor-t3')).toBe('rgb(61, 125, 232)');

  await run(page, 450);
  await expect(page.locator('[data-buy]:visible')).toHaveCount(0);
  await tapAt(page, { x: box.x + box.width / 2, y: box.y + box.height - 24 }, isMobile);
  await run(page, 450);
  await page.locator(`${card('motor-t3')} .pick`).focus();
  await page.keyboard.press('Enter');
  expect(await coins(page)).toBe(0);
  expect(await owned(page, 'motor-t3')).toBe(0);
  await expect(dear).toHaveAttribute('data-selected');
  expect(problems).toEqual([]);
});

test('C17 R16 shop captions: a purchase updates the best owned bars and the panel stays', async ({
  page,
  isMobile,
}) => {
  // Enough for one.
  const problems = await shop(page, 200, isMobile);
  await purchase(page, 'motor-t1', isMobile);
  expect(await coins(page)).toBe(20);
  const after = await info(page);
  expect(after.part).toBe('motor-t1');
  expect(after.stats).toEqual([
    ['speed', '0.714', '0.714'],
    ['power', '0.486', '0.486'],
    ['drain', '0.650', '0.650'],
  ]);
  await expect(page.locator(card('motor-t1'))).toHaveAttribute('data-selected');
  await expect(page.locator('[data-buy]:visible')).toHaveCount(0);
  await expect(page.locator(`${card('motor-t1')} .pick .price`)).toBeVisible();
  expect(problems).toEqual([]);
});
