/** R18: the order in which a car was built doesn't show, in the garage and in a race. */
import { expect, test, type Page } from '@playwright/test';
import { QA_URL } from '../playwright.config';
import { blueprint, build, dragFor, freeze, open, REF, run, startRace } from './helpers';

const BRICKS: typeof REF = [['brick-2x1', 9, 1], ['brick-2x1', 11, 1], ['brick-2x1', 13, 1]];
/** In a row on the bricks, each beside the next. */
const TOP: typeof REF = [['motor-t1', 10, 2], ['battery-t2', 11, 2], ['seat', 12, 2]];
const WHEELS: typeof REF = [['wheel-small', 9, 0], ['wheel-small', 14, 0]];
const BOTTOM_UP: typeof REF = [...BRICKS, ...TOP, ...WHEELS];
/** Wheels under a brick that is there first, bricks under parts that are. */
const MIXED: typeof REF = [...TOP, BRICKS[1]!, BRICKS[0]!, ...WHEELS.slice(0, 1), BRICKS[2]!, WHEELS[1]!];

/** The whole stage, once every motion is over. */
const picture = (page: Page) =>
  page.locator('#stage').evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    // A copy, so that reading doesn't make the browser warn about the stage.
    const copy = document.createElement('canvas');
    Object.assign(copy, { width: canvas.width, height: canvas.height });
    copy.getContext('2d')!.drawImage(canvas, 0, 0);
    return copy.toDataURL();
  });

test('R18 draw order: parts placed before the ones under them look as if placed after', async ({
  page,
  isMobile,
}, info) => {
  await page.clock.install();
  const problems = await open(page, `${QA_URL}?own=brick-2x1:3,wheel-small:2,seat:1,motor-t1:1,battery-t2:1`);
  await freeze(page);
  const seen: { garage: string; race: string }[] = [];
  for (const car of [BOTTOM_UP, MIXED]) {
    await build(page, dragFor(isMobile), car);
    await run(page, 300);
    // The parts are kept in the order of placing.
    expect((await blueprint(page)).map((p) => [p.id, p.x, p.y])).toEqual(car);
    const garage = await picture(page);
    await page.screenshot({ path: info.outputPath(`garage-${seen.length}.png`) });
    await startRace(page);
    await run(page, 17);
    seen.push({ garage, race: await picture(page) });
    // The QA build keeps nothing.
    await page.reload({ waitUntil: 'networkidle' });
    await freeze(page);
  }
  expect.soft(seen[1]!.garage === seen[0]!.garage, 'garage').toBe(true);
  expect.soft(seen[1]!.race === seen[0]!.race, 'race').toBe(true);
  expect(problems).toEqual([]);
});
