/** R18: which presses of a button count, and that each counts once. */
import { expect, test, type Page } from '@playwright/test';
import { centre, finger, open, touch, type Point } from './helpers';

const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);
const blur = (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event('blur')));

/** The page has handled what was sent, and its timers have run. */
const handled = (page: Page) => page.evaluate(() => new Promise((done) => setTimeout(done, 30)));

/** A click as assistive tech or a script may send it, without a press. */
const bareClick = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate((el) => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));

async function pressAndLeave(page: Page, selector: string): Promise<void> {
  const at = await centre(page, selector);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y + 120);
  await page.mouse.up();
  await handled(page);
}

test('R18 press: a click of its own counts after a press that was let go elsewhere', async ({ page }) => {
  const problems = await open(page);
  await pressAndLeave(page, '#to-settings');
  await expect(screen(page, 'garage')).toBeVisible();
  await bareClick(page, '#to-settings');
  await expect(screen(page, 'settings')).toBeVisible();

  // The same after a press at the top edge, whose click goes to what is behind the button.
  await page.locator('#settings-back').click();
  const box = (await page.locator('#to-settings').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 0.5);
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(screen(page, 'settings')).toBeVisible();
  await handled(page);
  await page.locator('#settings-back').click();
  await bareClick(page, '#to-settings');
  await expect(screen(page, 'settings')).toBeVisible();
  expect(problems).toEqual([]);
});

test('R18 press: a click, two fast ones, keys and scripts count once each', async ({ page }) => {
  const problems = await open(page);
  await page.locator('#to-settings').click();
  const toggle = page.locator('#computer-cars');
  await toggle.evaluate((el) => {
    const seen = window as unknown as { toggled: number };
    seen.toggled = 0;
    new MutationObserver((records) => (seen.toggled += records.length)).observe(el, {
      attributeFilter: ['aria-pressed'],
    });
  });
  const toggled = async () => {
    await handled(page);
    return page.evaluate(() => (window as unknown as { toggled: number }).toggled);
  };
  let count = 0;
  for (const [name, times, act] of [
    ['click', 1, () => toggle.click()],
    ['double click', 2, () => toggle.dblclick()],
    ['Enter', 1, () => toggle.press('Enter')],
    ['Space', 1, () => toggle.press('Space')],
    ['el.click()', 1, () => toggle.evaluate((el: HTMLElement) => el.click())],
    ['slid off', 0, () => pressAndLeave(page, '#computer-cars')],
    ['click after it', 1, () => toggle.click()],
  ] as const) {
    await act();
    count += times;
    expect(await toggled(), name).toBe(count);
  }
  // Pressed beside it and let go on it.
  const at = await centre(page, '#computer-cars');
  await page.mouse.move(at.x, at.y + 200);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y);
  await page.mouse.up();
  expect(await toggled(), 'slid on').toBe(count);
  expect(problems).toEqual([]);
});

const HELD: Record<string, [down: (page: Page, at: Point) => Promise<unknown>, up: (page: Page) => Promise<unknown>]> = {
  finger: [(page, at) => touch(page, 'Start', at), (page) => touch(page, 'End')],
  mouse: [(page, at) => page.mouse.move(at.x, at.y).then(() => page.mouse.down()), (page) => page.mouse.up()],
};

for (const [name, [down, up]] of Object.entries(HELD)) {
  test(`R18 press: a ${name} held through a blur or a hidden tab doesn't act`, async ({ page }) => {
    const problems = await open(page);
    const at = await centre(page, '#to-settings');
    const hide = () =>
      page.evaluate(() => {
        for (const hidden of [true, false]) {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
          document.dispatchEvent(new Event('visibilitychange'));
        }
      });
    for (const leave of [() => blur(page), hide]) {
      await down(page, at);
      await leave();
      await up(page);
      await handled(page);
      await expect(screen(page, 'garage')).toBeVisible();
      // The next press is a new one.
      await down(page, at);
      await up(page);
      await expect(screen(page, 'settings')).toBeVisible();
      await page.locator('#settings-back').press('Enter');
      await expect(screen(page, 'garage')).toBeVisible();
    }
    expect(problems).toEqual([]);
  });
}

test("R18 press: a finger held through another screen doesn't act", async ({ page }) => {
  const problems = await open(page);
  const shop = await finger(page, '#to-shop', 2);
  const settings = await finger(page, '#to-settings', 1);
  await touch(page, 'Start', shop);
  await touch(page, 'Start', shop, settings);
  await touch(page, 'End', settings);
  await expect(screen(page, 'settings')).toBeVisible();
  await page.locator('#settings-back').press('Enter');
  await expect(screen(page, 'garage')).toBeVisible();
  await touch(page, 'End', shop);
  await handled(page);
  await expect(screen(page, 'garage')).toBeVisible();
  await touch(page, 'Start', shop);
  await touch(page, 'End', shop);
  await expect(screen(page, 'shop')).toBeVisible();
  expect(problems).toEqual([]);
});
