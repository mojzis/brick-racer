/** One icon style: palette colours, rounded 2 px strokes, no words. */
import { expect, test } from 'vitest';
import { PALETTE } from '../src/render/palette';
import * as icons from '../src/ui/icons';

const { medalIcon, ...pictures } = icons;
const ALL: [string, string][] = [
  ...Object.entries(pictures),
  ['medalIcon()', medalIcon()],
  ['medalIcon(2)', medalIcon(2)],
];

const flat = (c: string | object): string[] => (typeof c === 'string' ? [c] : Object.values(c).flatMap(flat));
const colours = new Set(flat(PALETTE));
const values = (picture: string, attribute: string) =>
  [...picture.matchAll(new RegExp(`\\s${attribute}="([^"]*)"`, 'g'))].map((m) => m[1]!);

test('icons: all of them are looked at', () => {
  expect(ALL.length).toBeGreaterThanOrEqual(30);
});

test.each(ALL)('icons: %s has the one style', (_, picture) => {
  const used = [...values(picture, 'fill'), ...values(picture, 'stroke')];
  expect(used.filter((c) => c !== 'none' && c !== 'currentColor' && !colours.has(c))).toEqual([]);
  // At least one shape has its own colour, and nothing leaves it to the browser's black.
  expect(used.some((c) => colours.has(c))).toBe(true);
  for (const shape of picture.match(/<(?:path|circle)[^>]*>/g)!) {
    expect(shape).toMatch(/ fill="/);
    expect(shape).toMatch(/ stroke="/);
  }
  expect(values(picture, 'viewBox')).toEqual(['0 0 24 24']);
  expect(values(picture, 'stroke-width')).toEqual(['2']);
  expect(values(picture, 'stroke-linejoin')).toEqual(['round']);
  expect(values(picture, 'stroke-linecap')).toEqual(['round']);
});

test('icons: no words, only the digit of a medal', () => {
  for (const [name, picture] of ALL) {
    const text = picture.replace(/<[^>]*>/g, '');
    expect(text, name).toBe(name === 'medalIcon(2)' ? '2' : '');
  }
});

test('icons: gas is green and brake is red', () => {
  expect(values(icons.GAS_ICON, 'fill')).toContain(PALETTE.go.base);
  expect(values(icons.BRAKE_ICON, 'fill')).toContain(PALETTE.stop.base);
});
