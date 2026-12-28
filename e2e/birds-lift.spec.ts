/** Rockets that point up: turned by a tap in the garage, with a button of their own. And the birds. */
import { expect, test, type Page } from '@playwright/test';
import {
  blueprint,
  boxes,
  cell,
  control,
  distance,
  expectApart,
  finger,
  gridSave,
  openSaved,
  RACE_SIZES,
  REF,
  resizeFrozen,
  run,
  startRace,
  storedSave,
  touch,
  value,
} from './helpers';

const OPEN = { meadow: 200, hills: 250, junkyard: 350, canyon: 400, cliffs: 420, moon: 500, beach: 450, volcano: 480 };
const OWNED = { 'rocket-t1': 1, 'rocket-t2': 1 };
/** One rocket at the back, one at the front. */
const CAR: [string, number, number][] = [...REF, ['rocket-t1', 8, 1], ['rocket-t2', 15, 1]];
const FRONT = [15, 1, 'rocket-t2'] as const;

const saved = () => gridSave(0, OWNED, CAR, OPEN);
const ways = async (page: Page) =>
  (await blueprint(page)).filter((p) => p.id.startsWith('rocket')).map((p) => [p.id, 'up' in p]);

/** A tap by a finger or a click on a placed part. */
async function tapPart(page: Page, isMobile: boolean, [x, y, id]: readonly [number, number, string]): Promise<void> {
  const at = await cell(page, x, y, id);
  if (isMobile) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
  await run(page, 400);
}

test('lift: a tap on a rocket turns it up and back, and the save keeps it', async ({ page, isMobile }) => {
  const problems = await openSaved(page, saved());
  await tapPart(page, isMobile, FRONT);
  expect(await ways(page)).toEqual([['rocket-t1', false], ['rocket-t2', true]]);
  expect((await storedSave(page)).blueprint.parts).toEqual(await blueprint(page));
  await tapPart(page, isMobile, FRONT);
  expect(await ways(page)).toEqual([['rocket-t1', false], ['rocket-t2', false]]);
  // Any other part stays as it is.
  const before = await blueprint(page);
  await tapPart(page, isMobile, [10, 2, 'motor-small']);
  expect(await blueprint(page)).toEqual(before);
  expect(problems).toEqual([]);
});

test('lift: a drag moves a rocket without turning it', async ({ page, isMobile }) => {
  const problems = await openSaved(page, saved());
  await tapPart(page, isMobile, FRONT);
  const [from, to] = [await cell(page, ...FRONT), await cell(page, 13, 2, 'rocket-t2')];
  if (isMobile) {
    await touch(page, 'Start', from);
    await touch(page, 'Move', { x: from.x, y: from.y - 20 });
    await touch(page, 'Move', to);
    await touch(page, 'End');
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
  }
  expect((await blueprint(page)).at(-1)).toEqual({ id: 'rocket-t2', x: 13, y: 2, up: true });
  expect(problems).toEqual([]);
});

test('lift: two buttons, each with its own fuel, held by fingers', async ({ page, isMobile }) => {
  const problems = await openSaved(page, saved());
  await tapPart(page, isMobile, FRONT);
  await startRace(page);
  const [ahead, up] = [control('rocket'), control('lift')];
  if (!isMobile) {
    for (const { width, height, min } of RACE_SIZES) {
      await resizeFrozen(page, width, height);
      const all = await boxes(page, ['tilt-up', 'tilt-down', 'brake', 'gas', 'rocket', 'lift'].map(control).concat('#back', '#hud'));
      expectApart(all, width, height);
      for (const box of all.slice(0, 6)) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(min);
    }
  }
  const [first, second] = [await finger(page, ahead, 1), await finger(page, up, 2)];
  await touch(page, 'Start', second);
  await run(page, 500);
  expect(await value(page, up)).toBeLessThan(0.9);
  expect(await value(page, ahead)).toBe(1);
  await touch(page, 'Start', second, first);
  await run(page, 300);
  expect(await value(page, ahead)).toBeLessThan(0.95);
  expect(problems).toEqual([]);
});

test('lift: the up key fires the one that points up, W the other; without one it fires what there is', async ({ page, isMobile }) => {
  const problems = await openSaved(page, saved());
  await startRace(page);
  await expect(page.locator(control('lift'))).toBeHidden();
  await page.keyboard.down('ArrowUp');
  await run(page, 300);
  expect(await value(page, control('rocket'))).toBeLessThan(1);
  await page.keyboard.up('ArrowUp');
  await page.locator('#back').click();
  await run(page, 600);
  await page.locator('#to-garage').click();

  await tapPart(page, isMobile, FRONT);
  await startRace(page);
  await page.keyboard.down('ArrowUp');
  await run(page, 300);
  await page.keyboard.up('ArrowUp');
  const left = await value(page, control('lift'));
  expect(left).toBeLessThan(1);
  expect(await value(page, control('rocket'))).toBe(1);
  await page.keyboard.down('KeyW');
  await run(page, 300);
  expect(await value(page, control('rocket'))).toBeLessThan(1);
  expect(await value(page, control('lift'))).toBe(left);
  expect(problems).toEqual([]);
});

test('birds: they fly on the beach and not on the meadow', async ({ page }) => {
  const problems = await openSaved(page, saved());
  const birds = async () => JSON.parse((await page.locator('#stage').getAttribute('data-birds')) ?? 'null') as { x: number; y: number }[] | null;
  await startRace(page);
  await run(page, 100);
  expect(await birds()).toBeNull();
  await page.locator('#back').click();
  await run(page, 600);
  await page.locator('#to-garage').click();
  await startRace(page, undefined, 'beach');
  await run(page, 100);
  const before = (await birds())!;
  expect(before).toHaveLength(7);
  await run(page, 500);
  expect(await distance(page)).toBe(0);
  const after = (await birds())!;
  before.forEach((bird, i) => expect(Math.hypot(after[i]!.x - bird.x, after[i]!.y - bird.y)).toBeGreaterThan(5));
  expect(problems).toEqual([]);
});
