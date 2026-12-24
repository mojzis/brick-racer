/** R17: the icon of the browser tab and of the phone's home screen. */
import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

/** The preview server answers 200 with the page for any missing file, so look at the type. */
async function image(page: Page, href: string): Promise<{ type: string; body: Buffer } | null> {
  const response = await page.request.get(new URL(href, page.url()).href);
  const type = response.headers()['content-type'] ?? '';
  return response.status() === 200 && type.startsWith('image/')
    ? { type, body: await response.body() }
    : null;
}

const href = (page: Page, rel: string) =>
  page.locator(`link[rel="${rel}"]`).getAttribute('href').then(String);

test('C18 R17: favicon and touch icon are images under the base path', async ({ page }) => {
  const problems = await open(page);
  const icon = await href(page, 'icon');
  const touchIcon = await href(page, 'apple-touch-icon');
  for (const address of [icon, touchIcon]) expect(address).toMatch(/^\/brick-racer\/[^/]+$/);
  expect((await image(page, icon))?.type).toContain('image/svg+xml');
  expect((await image(page, touchIcon))?.type).toBe('image/png');
  // The check can fail.
  expect(await image(page, '/brick-racer/no-such-icon.png')).toBeNull();
  expect(problems).toEqual([]);
});

test('C18 R17: the touch icon is 180 px and opaque, the favicon is a red brick', async ({ page }) => {
  await open(page);
  const look = (address: string) =>
    page.evaluate(async (src) => {
      const picture = new Image();
      picture.src = src;
      await picture.decode();
      const canvas = document.createElement('canvas');
      const { naturalWidth: width, naturalHeight: height } = picture;
      Object.assign(canvas, { width, height });
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(picture, 0, 0);
      const { data } = ctx.getImageData(0, 0, width, height);
      const alphas = data.filter((_, i) => i % 4 === 3);
      const middle = ((height >> 1) * width + (width >> 1)) * 4;
      return {
        width,
        height,
        clearest: alphas.reduce((a, b) => Math.min(a, b), 255),
        middle: [...data.slice(middle, middle + 3)],
      };
    }, address);
  const brick = [0xe8, 0x55, 0x3d];
  expect(await look(await href(page, 'apple-touch-icon'))).toEqual({
    width: 180,
    height: 180,
    clearest: 255,
    middle: brick,
  });
  const tab = await look(await href(page, 'icon'));
  expect(tab.clearest).toBe(0);
  expect(tab.middle).toEqual(brick);
});
