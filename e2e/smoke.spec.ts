import { expect, test, type Page } from '@playwright/test';

/** Listens before navigating, so errors during load are caught. */
async function open(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  await page.goto('./', { waitUntil: 'networkidle' });
  return problems;
}

/** Number of different pixel colours on the canvas, counting up to 2. */
function colourCount(page: Page): Promise<number> {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const pixels = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    const seen = new Set<number>();
    for (const pixel of pixels) {
      seen.add(pixel);
      if (seen.size >= 2) break;
    }
    return seen.size;
  });
}

function measure(page: Page) {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const box = canvas.getBoundingClientRect();
    const root = document.documentElement;
    return {
      box: [box.x, box.y, box.width, box.height],
      viewport: [0, 0, window.innerWidth, window.innerHeight],
      overflow: [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight],
      // Difference between the backing store and CSS size × device pixel ratio.
      blur: [
        Math.abs(canvas.width - canvas.clientWidth * window.devicePixelRatio),
        Math.abs(canvas.height - canvas.clientHeight * window.devicePixelRatio),
      ],
    };
  });
}

async function expectSharpFullViewport(page: Page): Promise<void> {
  const m = await measure(page);
  expect(m.box).toEqual(m.viewport);
  expect(m.overflow).toEqual([0, 0]);
  for (const diff of m.blur) expect(diff).toBeLessThanOrEqual(1);
}

test('landing canvas loads, is drawn, fills the viewport and is sharp', async ({ page }) => {
  const problems = await open(page);

  await expect(page).toHaveTitle('Brick Racer');
  await expectSharpFullViewport(page);
  expect(await colourCount(page)).toBeGreaterThanOrEqual(2);
  expect(problems).toEqual([]);
});

test('canvas is redrawn when the viewport changes size', async ({ page }) => {
  const problems = await open(page);
  const size = page.viewportSize();
  if (!size) throw new Error('project has no viewport');

  await page.setViewportSize({ width: size.width - 101, height: size.height - 51 });

  await expect.poll(async () => (await measure(page)).blur.every((d) => d <= 1)).toBe(true);
  await expectSharpFullViewport(page);
  expect(await colourCount(page)).toBeGreaterThanOrEqual(2);
  expect(problems).toEqual([]);
});
