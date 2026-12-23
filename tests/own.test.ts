import { expect, it } from 'vitest';
import { STARTER_INVENTORY } from '../src/data/parts';
import { newGarage, remaining } from '../src/game/garage';
import { parseOwn } from '../src/game/own';

it('own: a new garage has the parts it is given, else the starter ones', () => {
  expect(newGarage().owned).toEqual(STARTER_INVENTORY);
  const state = newGarage({ 'rocket-t1': 2 });
  expect(state.owned).toEqual({ 'rocket-t1': 2 });
  expect(remaining(state, 'rocket-t1')).toBe(2);
  expect(remaining(state, 'seat')).toBe(0);
});

it('own: reads ids and counts from the address', () => {
  expect(parseOwn('?own=rocket-t1:1,seat:2')).toEqual({ 'rocket-t1': 1, seat: 2 });
});

it('own: ignores unknown ids and bad counts', () => {
  const bad = 'nope:1,toString:1,__proto__:2,seat:0,seat:-1,seat:1.5,seat:x,seat:100,seat:1:2,seat';
  expect(parseOwn(`?own=${bad},brick-2x1:3`)).toEqual({ 'brick-2x1': 3 });
  for (const query of ['', '?own=', '?own=,,', `?own=${bad}`, '?other=seat:1']) {
    expect(parseOwn(query), query).toBeUndefined();
  }
});
