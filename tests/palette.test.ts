/** Every colour comes from the palette; the style sheet and the favicon can't import it. */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PALETTE } from '../src/render/palette';

type Colours = { readonly [name: string]: string | Colours };

/** `motor1.base` as `motor1-base`, `faceDown` as `face-down`. */
function flat(colours: Colours, prefix = ''): [string, string][] {
  return Object.entries(colours).flatMap(([key, value]) => {
    const name = prefix + key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    return typeof value === 'string' ? [[name, value]] : flat(value, `${name}-`);
  });
}

const NAMED = Object.fromEntries(flat(PALETTE));
const LITERAL = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl)a?\(/gi;

const css = readFileSync('src/style.css', 'utf8');
const ROOT = /:root \{([^}]*)\}/;
const declared = [...css.match(ROOT)![1]!.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!]);

test('palette: no other colour literal in src', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
    (name) => /\.(ts|css)$/.test(name) && !name.endsWith('palette.ts'),
  );
  expect(files.length).toBeGreaterThan(40);
  const found = files.flatMap((name) => {
    const text = readFileSync(`src/${name}`, 'utf8');
    return [...(name === 'style.css' ? text.replace(ROOT, '') : text).matchAll(LITERAL)].map(
      ([literal]) => `${name}: ${literal}`,
    );
  });
  expect(found).toEqual([]);
});

test('palette: the variables of the style sheet have its values', () => {
  expect(declared.length).toBeGreaterThan(20);
  expect(Object.fromEntries(declared)).toEqual(
    Object.fromEntries(declared.map(([name]) => [name, NAMED[name!]])),
  );
});

test('palette: every variable used in the page is declared, and none is left over', () => {
  const rest = css.replace(ROOT, '') + readFileSync('index.html', 'utf8');
  const used = new Set([...rest.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1]!));
  // Set in the style sheet itself, or by the shop on its cards.
  const local = new Set([...rest.matchAll(/--([\w-]+):/g)].map((m) => m[1]!));
  for (const name of ['col', 'row', 'narrow-col', 'narrow-row']) local.add(name);
  expect([...used].filter((name) => !local.has(name)).sort()).toEqual(
    declared.map(([name]) => name).sort(),
  );
});

test('palette: the favicon is in its colours', () => {
  const colours = [...readFileSync('public/favicon.svg', 'utf8').matchAll(LITERAL)].map((m) => m[0]);
  expect(colours.length).toBeGreaterThan(2);
  const brick: string[] = Object.values(PALETTE.brick);
  expect(colours.filter((colour) => !brick.includes(colour))).toEqual([]);
});
