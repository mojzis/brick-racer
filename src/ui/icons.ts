/**
 * Inline SVG pictures, so that the game can be used without reading. One style: 24 px box,
 * 2 px rounded stroke, filled shapes in palette colours with an outline of their own colour.
 */
import { PALETTE, type Tones } from '../render/palette';

const { ink, paper, brick, seat, battery, wing, metal, rubber, gold, go, stop, skin, skinLine, canyon } = PALETTE;

const svg = (body: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linejoin="round" ' +
  `stroke-linecap="round" aria-hidden="true" focusable="false">${body}</svg>`;

/** A filled shape in a colour and its outline. */
const path = (d: string, { base, line }: Pick<Tones, 'base' | 'line'>) =>
  `<path d="${d}" fill="${base}" stroke="${line}"/>`;
const circle = (x: number, y: number, r: number, { base, line }: Pick<Tones, 'base' | 'line'>) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${base}" stroke="${line}"/>`;
/** A flat patch on a shape. */
const patch = (d: string, fill: string) => `<path d="${d}" fill="${fill}" stroke="none"/>`;
const line = (d: string, stroke: string) => `<path d="${d}" fill="none" stroke="${stroke}"/>`;

/** White with a dark outline: paper, dials, glass. */
const plain = { base: paper, line: ink };

export const FLAG_ICON = svg(
  path('M5 4h16v10H5z', plain) +
    patch('M6 5h4v4H6zM14 5h3v4h-3zM10 9h4v4h-4zM17 9h3v4h-3z', ink) +
    line('M5 3v18', ink),
);

/** Two chain links pulled apart. */
export const LOOSE_ICON = svg(
  line(
    'M10 6.5 12 4.5a4.2 4.2 0 0 1 6 6l-2 2M14 17.5 12 19.5a4.2 4.2 0 0 1-6-6l2-2' +
      'M4 7H2M7 4V2M20 17h2M17 20v2',
    stop.base,
  ),
);

export const BACK_ICON = svg(path('M11 4 3 12l8 8v-5h10V9H11z', seat));

export const GAS_ICON = svg(path('M4 5l8 7-8 7zM12 5l8 7-8 7z', go));

export const BRAKE_ICON = svg(path('M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7z', stop) + line('M8 12h8', paper));

const TURN = 'M12 5a8 8 0 1 1-8 8h4a4 4 0 1 0 4-4v3L6 7l6-5z';
/** Anticlockwise: the nose of a car facing right goes up. */
export const TILT_UP_ICON = svg(path(TURN, seat));
export const TILT_DOWN_ICON = svg(`<g transform="matrix(-1 0 0 1 24 0)">${path(TURN, seat)}</g>`);

/** A road into the distance. */
export const DISTANCE_ICON = svg(
  path('M9 3h6l6 18H3z', { base: metal.shade, line: metal.line }) + line('M12 6v2M12 11.5v2M12 17v2', paper),
);

/** A cup. */
export const BEST_ICON = svg(
  line('M7 5H3c0 4 1.5 6 5 6M17 5h4c0 4-1.5 6-5 6M12 14v4', gold.line) +
    path('M7 3h10v6a5 5 0 0 1-10 0zM7 18h10v3H7z', gold),
);

export const STAR_ICON = svg(
  path(
    'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z',
    gold,
  ),
);

export const COIN_ICON = svg(circle(12, 12, 9.5, gold) + line('M7.5 12A4.5 4.5 0 0 1 12 7.5', gold.light));
export const TOTAL_ICON = svg(circle(8, 16, 5, gold) + circle(16, 16, 5, gold) + circle(12, 8, 5, gold));

/** A car wheel in the air above the ground. */
export const AIR_ICON = svg(
  circle(14, 8, 5, { base: metal.base, line: rubber.base }) +
    line('M3 6h3M3 10h3', ink) +
    line('M3 20h18', battery.base),
);

export const FLIP_ICON = TILT_UP_ICON;

/** A helmet and a bang. */
export const CRASH_ICON = svg(
  path('M2 19a8 8 0 0 1 16 0z', brick) +
    path('M16.5 2l1.5 3 4-.5-2 3.5 2 3.5-4-.5-1.5 3-1.5-3-4 .5 2-3.5-2-3.5 4 .5z', gold),
);

const cell = path('M3 7h15v10H3z', plain) + line('M21 10.5v3', ink);
export const BATTERY_EMPTY_ICON = svg(cell + line('M7 10.5v3', stop.base));

/** A brick snapped in two. */
export const BROKEN_ICON = svg(
  path('M2 9h2V6h4v3h3l-2 4 2 2-1 4H2z', brick) + path('M15 8h1V5h4v3h2v11h-7l2-4-3-3z', brick),
);

/** A brick dropping between two ledges, which run on past the edges of the picture. */
export const FALL_ICON = svg(
  path('M-2 11h8v14h-8zM18 11h8v14h-8z', { base: canyon.turf.base, line: canyon.deep }) +
    `<g transform="translate(12.3 17) rotate(25) scale(.7)">${path('M-4-1.5h1v-2h2v2h2v-2h2v2h1v5h-8z', seat)}</g>` +
    line('M9 3v4M12.5 2v5M16 4v4', ink),
);

/** A small car, 14 x 10. */
const miniCar = (x: number, y: number, colour: Tones) =>
  `<g transform="translate(${x} ${y})">${path('M1 4h3l1-3h5l1 3h3v4H1z', colour)}` +
  `${circle(4.5, 8.5, 1.5, { base: metal.base, line: ink })}${circle(10.5, 8.5, 1.5, { base: metal.base, line: ink })}</g>`;
/** A car on a steep slope, and an arrow back down behind it. */
export const ROLLED_BACK_ICON = svg(
  path('M1.5 22.5 22.5 11.5v11z', battery) +
    `<g transform="translate(12 17) rotate(-27.6)">${path('M-9.2-5.6l4.3-4.5v2.5h3.4v4h-3.4v2.5z', stop)}` +
    `<g transform="translate(-1.5 -11.3) scale(.95)">${miniCar(0, 0, seat)}</g></g>`,
);

/** A car reared up on its back wheel, past upright, and an arrow over it the way it falls. */
export const TIPPED_BACK_ICON = svg(
  line('M3 22.5h18', battery.line) +
    `<g transform="translate(14 15.8) rotate(-120) scale(1.2) translate(-4.5 -8.5)">${miniCar(0, 0, seat)}</g>` +
    path('M22.5 11c0-4.5-2-7-6-7.5V1.5L11.5 5l5 3.5v-2c1.8.4 2.6 1.8 2.6 4.5z', stop),
);

export const ROCKET_ICON = svg(
  path('M10 17h4l-2 5z', wing) +
    path('M8 10l-5 7h5zM16 10l5 7h-5z', brick) +
    path('M12 2c4 3 5 8 4 15H8C7 10 8 5 12 2z', metal) +
    patch('M12 7.5a2 2 0 1 0 .01 0z', seat.base),
);

/** A raised hand. */
export const QUIT_ICON = svg(
  path(
    'M7 13V6a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v3a1.5 1.5 0 0 1 3 0v7' +
      'a6.5 6.5 0 0 1-12 3.5L3.5 14A1.6 1.6 0 0 1 6 12z',
    { base: skin, line: skinLine },
  ) + line('M10 6v5M13 5v6M16 8v3', skinLine),
);

export const GARAGE_ICON = svg(
  path('M3 10l9-7 9 7v11H3z', brick) + path('M8 21v-8h8v8z', metal) + line('M8 17h8', metal.line),
);

export const CART_ICON = svg(
  line('M2 3h3l2.5 13H18', ink) +
    path('M5.5 6H21l-2.5 7H7z', wing) +
    circle(9, 20, 1.5, { base: metal.base, line: ink }) +
    circle(16.5, 20, 1.5, { base: metal.base, line: ink }),
);

/** A cog with eight teeth. */
const cog = Array.from({ length: 32 }, (_, i) => {
  const at = ((Math.floor(i / 4) * 45 + [-15, -9, 9, 15][i % 4]!) * Math.PI) / 180;
  const r = i % 4 === 0 || i % 4 === 3 ? 7 : 10;
  return `${(12 + r * Math.cos(at)).toFixed(1)} ${(12 + r * Math.sin(at)).toFixed(1)}`;
}).join('L');
export const GEAR_ICON = svg(path(`M${cog}z`, metal) + circle(12, 12, 3, { base: paper, line: metal.line }));

export const PREV_ICON = svg(path('M17 4 6 12l11 8z', seat));
export const NEXT_ICON = svg(path('M7 4l11 8-11 8z', seat));

export const CANCEL_ICON = svg(
  path('M7 3l5 5 5-5 4 4-5 5 5 5-4 4-5-5-5 5-4-4 5-5-5-5z', { base: metal.shade, line: metal.line }),
);

/** An arrow going round: everything from the beginning. Red, or white on the red button. */
export const RESTART_ICON = svg(path(TURN, { base: 'currentColor', line: stop.line }));

export const TIME_ICON = svg(
  line('M10 2h4M12 2v3', ink) + circle(12, 13.5, 8, plain) + line('M12 9v4.5h3', ink),
);

/** A cup beside a clock. */
export const BEST_TIME_ICON = svg(
  line('M6.5 11v5M3.5 17h5', gold.line) +
    path('M2 3h9v4a4.5 4.5 0 0 1-9 0z', gold) +
    circle(16, 15, 6, plain) +
    line('M16 12v3h2', ink),
);

export const LOCK_ICON = svg(
  line('M7 11V8a5 5 0 0 1 10 0v3', metal.line) +
    path('M4 11h16v10H4z', gold) +
    line('M12 15v2', gold.line),
);

/** A medal on a ribbon, with the place on it if given; the style colours the disc. */
export const medalIcon = (place?: number) =>
  svg(
    path('M5 2h5l3 7H8zM19 2h-5l-3 7h5z', seat) +
      `<circle class="disc" cx="12" cy="15" r="8" fill="${paper}" stroke="${ink}"/>` +
      (place === undefined
        ? ''
        : `<text x="12" y="19.5" text-anchor="middle" font-size="12.5" font-weight="bold" fill="${ink}">${place}</text>`),
  );

/** Two small cars, one ahead of the other. */
export const CARS_ICON = svg(miniCar(8, 0.5, seat) + miniCar(1, 12.5, brick));

export const CHECK_ICON = svg(path('M3 12.5l3-3 4 4 8-8.5 3 3L10 19z', go));

const lens = circle(10, 10, 7, plain) + line('M15 15l6 6', ink);
/** A magnifier with a minus and one with a plus. */
export const ZOOM_OUT_ICON = svg(lens + line('M7 10h6', ink));
export const ZOOM_IN_ICON = svg(lens + line('M7 10h6M10 7v6', ink));

// What the bars in the shop stand for.

/** A dial with its needle far to the right. */
export const SPEED_ICON = svg(
  path('M4 20a10 10 0 1 1 16 0z', plain) + line('M6 14h.01M8 9.5h.01M12 8h.01', ink) + line('M12 15.5l5-5', stop.base),
);

/** An arrow pushing a block. */
export const POWER_ICON = svg(path('M2 9h6V5l7 7-7 7v-4H2z', wing) + path('M18 4h4v16h-4z', metal));

/** A full battery, standing like the part. */
export const CHARGE_ICON = svg(path('M9 2h6v3h4v17H5V5h4z', battery) + line('M8.5 10h7M8.5 14h7M8.5 18h7', paper));

/** A battery lying down, nearly empty, and an arrow out of it. */
export const DRAIN_ICON = svg(
  path('M2 3h17v8H2z', plain) + line('M22 6v2', ink) + line('M5.5 6.5v1', stop.base) +
    path('M9 9h5v6h4l-6.5 7L5 15h4z', stop),
);

/** An arrow pressing a dent into a cushion. */
export const SOFT_ICON = svg(
  path('M2 12c3-1 5 0 6 2s7 2 8 0 3-3 6-2v9H2z', seat) + path('M10 2h4v5h3l-5 6-5-6h3z', gold),
);

/** A car level on the tip of a stand. */
export const STEADY_ICON = svg(
  path('M12 15l5 7H7z', gold) + line('M2 14.5h20', ink) + `<g transform="translate(4 1) scale(1.15)">${miniCar(0, 0, seat)}</g>`,
);

/** From the floor to the top. */
export const HEIGHT_ICON = svg(line('M3 2h18M3 22h18', ink) + path('M12 4l5 5h-3v6h3l-5 5-5-5h3V9H7z', seat));

/** An iron weight with a ring. */
export const WEIGHT_ICON = svg(
  circle(12, 5.5, 3, { base: paper, line: metal.line }) + path('M7 9h10l4 12H3z', { base: metal.shade, line: metal.line }),
);
