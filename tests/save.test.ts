/** R9: what is read back from storage, whatever is in it. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GRID } from '../src/data/grid';
import { PARTS, STARTER_INVENTORY, type PartId } from '../src/data/parts';
import { loadSave, newSave, readSave, SAVE_KEY, storeSave, type SaveV1 } from '../src/game/save';
import { seededRandom } from '../src/sim/random';
import type { Blueprint } from '../src/sim/geometry';
import { REF, UPGRADED } from './cars';

const IDS = Object.keys(PARTS) as PartId[];

const NEW: SaveV1 = {
  version: 1,
  coins: 0,
  owned: { 'brick-2x1': 6, seat: 1, 'wheel-small': 2, 'motor-small': 1, 'battery-small': 1 },
  blueprint: { parts: [] },
  grid: { width: 24, height: 12 },
  best_m: {},
  best_s: {},
  computerCars: false,
};

const FULL: SaveV1 = {
  version: 1,
  coins: 12345,
  owned: Object.fromEntries(IDS.map((id) => [id, 99])),
  blueprint: REF,
  grid: { width: 24, height: 12 },
  best_m: { meadow: 199.5 },
  best_s: { meadow: 21.4 },
  computerCars: true,
};

/** A brick and a wheel that touch nothing. */
const LOOSE: SaveV1 = {
  ...NEW,
  coins: 40,
  blueprint: {
    parts: [
      { id: 'seat', x: 0, y: 0 },
      { id: 'brick-2x1', x: 8, y: 6 },
      { id: 'wheel-small', x: 4, y: 3 },
    ],
  },
};

const read = (over: Record<string, unknown>) => readSave(JSON.stringify({ ...FULL, ...over }));

afterEach(() => vi.unstubAllGlobals());

describe('save record', () => {
  it.each([
    ['a new game', NEW],
    ['a full game', FULL],
    ['one with loose parts', LOOSE],
  ])('save record: writes and reads back %s', (_name, save) => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, text: string) => kept.set(key, text),
    });
    storeSave(save);
    expect([...kept.keys()]).toEqual([SAVE_KEY]);
    expect(loadSave()).toEqual(save);
  });

  it('save record: missing, not JSON, not an object or another version is a new game', () => {
    expect(newSave()).toEqual(NEW);
    const texts = [null, '', '{', 'null', '7', '"x"', '[]', '{}'];
    texts.push(JSON.stringify({ ...FULL, version: 99 }), JSON.stringify({ ...FULL, version: '1' }));
    for (const text of texts) expect(readSave(text), String(text)).toEqual(NEW);
  });

  it('save record: bad coins are 0 and the rest is kept', () => {
    for (const coins of [-5, 1.5, '10', null, 2 ** 53]) {
      expect(read({ coins }), String(coins)).toEqual({ ...FULL, coins: 0 });
    }
    // Too large for a number: JSON reads it as infinity.
    const text = JSON.stringify({ ...FULL, coins: 7 }).replace('"coins":7', '"coins":1e999');
    expect(readSave(text)).toEqual({ ...FULL, coins: 0 });
  });

  it('save record: drops unknown parts and bad counts', () => {
    const owned = {
      'wheel-t1': 2,
      'wheel-t2': 0,
      'wheel-t3': 100,
      'motor-t1': 1.5,
      'motor-t2': '3',
      nope: 4,
      toString: 1,
    };
    const expected = { ...STARTER_INVENTORY, 'wheel-t1': 2 };
    expect(read({ owned, blueprint: { parts: [] } }).owned).toEqual(expected);
    const text = '{"version":1,"owned":{"__proto__":5,"wheel-t1":2}}';
    expect(readSave(text).owned).toEqual(expected);
  });

  it('save record: fewer starter parts than a new game are raised', () => {
    const save = read({ owned: { 'brick-2x1': 1, 'wheel-small': 7 }, blueprint: REF });
    expect(save.owned).toEqual({ ...STARTER_INVENTORY, 'wheel-small': 7 });
    expect(save.blueprint).toEqual(REF);
    expect(read({ owned: 'all', blueprint: { parts: [] } }).owned).toEqual(STARTER_INVENTORY);
  });

  it('save record: drops blueprint parts that cannot be there', () => {
    const parts = [
      { id: 'seat', x: 0, y: 0, colour: 'red' },
      { id: 'nope', x: 2, y: 0 },
      { id: '__proto__', x: 2, y: 0 },
      { id: 'brick-2x1', x: GRID.width - 1, y: 0 },
      { id: 'brick-2x1', x: -1, y: 0 },
      { id: 'brick-2x1', x: 3, y: GRID.height },
      { id: 'brick-2x1', x: 2.5, y: 0 },
      { id: 'brick-2x1', x: '2', y: 0 },
      null,
      { id: 'brick-2x1', x: 0, y: 1 }, // on the seat
      { id: 'seat', x: 4, y: 0 }, // only one owned
      { id: 'brick-2x1', x: 6, y: 5 },
    ];
    expect(read({ owned: NEW.owned, blueprint: { parts } }).blueprint.parts).toEqual([
      { id: 'seat', x: 0, y: 0 },
      { id: 'brick-2x1', x: 6, y: 5 },
    ]);
    for (const blueprint of [null, 3, { parts: 'x' }, []]) {
      expect(read({ blueprint }).blueprint).toEqual({ parts: [] });
    }
  });

  it('save record: drops records that are not finite or below 0', () => {
    const best_m = { meadow: 12, a: -1, b: '5', c: null, d: 7 };
    const text = JSON.stringify({ ...FULL, best_m }).replace('"d":7', '"d":1e999');
    expect(readSave(text).best_m).toEqual({ meadow: 12 });
    expect(read({ best_m: 'far' }).best_m).toEqual({});
  });

  it('save record: ignores unknown fields', () => {
    expect(read({ bots: [1], sound: false })).toEqual(FULL);
  });

  it('save record: storage that throws gives a new game and no error', () => {
    const fail = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadSave()).toEqual(NEW);
    expect(() => storeSave(FULL)).not.toThrow();
  });

  it.each([
    ['with a grid', true, 5, 24, 12],
    ['of version 1', false, 6, 12, 8],
  ])('save record: 600 damaged records %s never throw and stay playable', (_name, big, seed, w, h) => {
    const random = seededRandom(seed);
    const below = (n: number) => Math.floor(random() * n);
    const pick = <T>(of: readonly T[]) => of[below(of.length)]!;
    const wild = () =>
      pick<unknown>([
        -1, 0, 1, 2.5, 99, 100, 1e300, 2 ** 53, null, true, 'x', '__proto__', 'seat', [], {}, [1],
        { parts: 1 }, below(12),
      ]);
    const id = () => pick<string>([...IDS, ...IDS, 'nope', '__proto__', 'toString']);
    /** Replaces values anywhere in the record with wild ones. */
    const damage = (value: unknown): unknown => {
      if (random() < 0.08) return wild();
      if (Array.isArray(value)) return value.map(damage);
      if (typeof value !== 'object' || value === null) return value;
      return Object.fromEntries(
        Object.entries(value).map(([key, v]) => [random() < 0.05 ? id() : key, damage(v)]),
      );
    };

    let parsed = 0;
    let withParts = 0;
    for (let n = 0; n < 600; n++) {
      const parts = Array.from({ length: below(30) }, () => ({ id: id(), x: below(w), y: below(h) }));
      const owned = Object.fromEntries(Array.from({ length: below(10) }, () => [id(), below(5)]));
      const { grid, ...v1 } = FULL;
      const record = { ...v1, ...(big && { grid }), owned: random() < 0.5 ? FULL.owned : owned, blueprint: { parts } };
      let text = JSON.stringify(damage(record)) ?? '';
      if (random() < 0.3) text = text.slice(0, below(text.length));
      try {
        JSON.parse(text);
        parsed++;
      } catch {
        // Cut text is part of the test.
      }

      const save = readSave(text);
      expect(Number.isSafeInteger(save.coins) && save.coins >= 0, text).toBe(true);
      expect(Object.values(save.best_s).every((s) => Number.isFinite(s) && s! > 0), text).toBe(true);
      expect(typeof save.computerCars, text).toBe('boolean');
      for (const [starter, count] of Object.entries(STARTER_INVENTORY)) {
        expect(save.owned[starter as PartId], text).toBeGreaterThanOrEqual(count);
      }
      const cells = new Set<string>();
      for (const { id: placed, x, y } of save.blueprint.parts) {
        for (let dx = 0; dx < PARTS[placed].w; dx++) {
          for (let dy = 0; dy < PARTS[placed].h; dy++) {
            expect(x + dx < GRID.width && y + dy < GRID.height, text).toBe(true);
            expect(cells.has(`${x + dx},${y + dy}`), text).toBe(false);
            cells.add(`${x + dx},${y + dy}`);
          }
        }
        const used = save.blueprint.parts.filter((p) => p.id === placed).length;
        expect(used, text).toBeLessThanOrEqual(save.owned[placed] ?? 0);
      }
      if (save.blueprint.parts.length > 1) withParts++;
    }
    expect(parsed).toBeGreaterThanOrEqual(100);
    expect(withParts).toBeGreaterThanOrEqual(100);
  });
});

describe('added save fields', () => {
  it('added save fields: both are written and read back', () => {
    const save = { ...NEW, best_s: { meadow: 20.6, hills: 24.7 }, computerCars: true };
    expect(readSave(JSON.stringify(save))).toEqual(save);
  });

  it('added save fields: best times that are missing or not an object are none', () => {
    for (const best_s of [undefined, null, 7, 'fast', [20]]) {
      expect(read({ best_s }), String(best_s)).toEqual({ ...FULL, best_s: {} });
    }
  });

  it('added save fields: a time that is not finite or not above 0 is dropped alone', () => {
    const best_s = { meadow: 20.6, a: 0, b: -3, c: '9', d: null, e: 7 };
    const text = JSON.stringify({ ...FULL, best_s }).replace('"e":7', '"e":1e999');
    expect(readSave(text)).toEqual({ ...FULL, best_s: { meadow: 20.6 } });
  });

  it('added save fields: the toggle is on only when stored as true', () => {
    for (const computerCars of [undefined, null, 1, 'true', {}, false]) {
      expect(read({ computerCars }), String(computerCars)).toEqual({ ...FULL, computerCars: false });
    }
    expect(read({ computerCars: true }).computerCars).toBe(true);
  });

  it('added save fields: a record from before them keeps everything else', () => {
    const text =
      '{"version":1,"coins":540,"owned":{"wheel-t1":2},' +
      '"blueprint":{"parts":[{"id":"seat","x":5,"y":2}]},"best_m":{"meadow":200}}';
    expect(readSave(text)).toEqual({
      ...NEW,
      coins: 540,
      owned: { ...STARTER_INVENTORY, 'wheel-t1': 2 },
      // At the bottom middle of the bigger grid.
      blueprint: { parts: [{ id: 'seat', x: 11, y: 0 }] },
      best_m: { meadow: 200 },
    });
  });
});

/** The text of a save from the 12 x 8 grid, which had no `grid`. */
const v1Text = ({ parts }: Blueprint, more: object = {}) => {
  const save: Partial<SaveV1> = { ...FULL, blueprint: { parts } };
  delete save.grid;
  return JSON.stringify({ ...save, ...more });
};
const moved = ({ parts }: Blueprint, dx: number, dy: number): Blueprint => ({
  parts: parts.map(({ id, x, y }) => ({ id, x: x + dx, y: y + dy })),
});

describe('C15 a v1 save on the big grid', () => {
  /** Two groups that don't touch, 10 cells wide, the lowest in row 3. */
  const APART: Blueprint = {
    parts: [
      { id: 'brick-2x1', x: 1, y: 3 },
      { id: 'seat', x: 1, y: 4 },
      { id: 'wheel-small', x: 10, y: 6 },
    ],
  };

  it.each([
    ['REF', REF, 7, 0],
    ['UPGRADED', UPGRADED, 7, 0],
    // floor((24 - 10) / 2) = 7 for the left edge, which was 1.
    ['a build with loose parts at row 3', APART, 6, -3],
    ['one of an odd width', { parts: [{ id: 'seat', x: 0, y: 6 }] } as Blueprint, 11, -6],
  ])('C15 %s stands at the bottom middle, as it was built', (_name, blueprint, dx, dy) => {
    const save = readSave(v1Text(blueprint));
    expect(save).toEqual({ ...FULL, blueprint: moved(blueprint, dx, dy) });
    // Written and read again it stays there.
    expect(readSave(JSON.stringify(save))).toEqual(save);
    // Not written: the same again.
    expect(readSave(v1Text(blueprint))).toEqual(save);
  });

  it('C15 a full 12 x 8 build and an empty one', () => {
    const corners: Blueprint = {
      parts: [
        { id: 'motor-small', x: 0, y: 0 },
        { id: 'motor-small', x: 11, y: 7 },
      ],
    };
    expect(readSave(v1Text(corners)).blueprint).toEqual(moved(corners, 6, 0));
    expect(readSave(v1Text({ parts: [] })).blueprint).toEqual({ parts: [] });
  });

  it('C15 what was off the old grid is dropped before the rest moves', () => {
    const parts = [
      { id: 'brick-2x1', x: 11, y: 0 },
      { id: 'seat', x: 3, y: 7 },
      { id: 'motor-small', x: 20, y: 2 },
      { id: 'battery-small', x: 4, y: 2 },
    ];
    expect(readSave(v1Text({ parts: [] }, { blueprint: { parts } })).blueprint).toEqual({
      parts: [{ id: 'battery-small', x: 11, y: 0 }],
    });
  });

  it('C15 a save with any `grid` stays where it is', () => {
    const blueprint = moved(REF, 14, 8);
    for (const grid of [null, 7, 'big', [], {}, { width: 'x' }, { width: 12, height: 8 }, FULL.grid]) {
      const save = readSave(v1Text(blueprint, { grid }));
      expect(save, JSON.stringify(grid)).toEqual({ ...FULL, blueprint });
    }
  });
});
