/** Inline SVG pictures, so that the garage can be used without reading. */
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;

export const FLAG_ICON = svg(
  '<path d="M4 2h2v20H4z"/><path d="M7 3h14v11H7z" fill="#fff" stroke="currentColor"/>' +
    '<path d="M7 3h4.7v3.7H7zM16.3 3H21v3.7h-4.7zM11.7 6.7h4.6v3.6h-4.6zM7 10.3h4.7V14H7zM16.3 10.3H21V14h-4.7z"/>',
);

/** Two chain links pulled apart. */
export const LOOSE_ICON = svg(
  '<g fill="none" stroke="#b3001b" stroke-width="2.5" stroke-linecap="round">' +
    '<path d="M10 6.5 12 4.5a4.2 4.2 0 0 1 6 6l-2 2M14 17.5 12 19.5a4.2 4.2 0 0 1-6-6l2-2"/>' +
    '<path d="M4 7H2M7 4V2M20 17h2M17 20v2"/></g>',
);

export const BACK_ICON = svg(
  '<path d="M11 4 3 12l8 8v-5h10V9H11z" />',
);

export const GAS_ICON = svg('<path d="M3 4l9 8-9 8zM12 4l9 8-9 8z" />');

export const BRAKE_ICON = svg('<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" />');

const TURN = '<path d="M12 4a8 8 0 1 1-8 8h3a5 5 0 1 0 5-5v3L6 5.5 12 1z" />';
/** Anticlockwise: the nose of a car facing right goes up. */
export const TILT_UP_ICON = svg(TURN);
export const TILT_DOWN_ICON = svg(`<g transform="matrix(-1 0 0 1 24 0)">${TURN}</g>`);

export const DISTANCE_ICON = svg(
  '<path d="M7 3h3L7 21H3zM14 3h3l4 18h-4zM11 4h2v4h-2zM11 10h2v4h-2zM11 16h2v4h-2z" />',
);

/** A cup. */
export const BEST_ICON = svg(
  '<path d="M6 3h12v5a6 6 0 0 1-4.500 5.800V18H17v3H7v-3h3.500v-4.200A6 6 0 0 1 6 8zM2 5h3v5C3 9 2 7 2 5zM22 5h-3v5c2-1 3-3 3-5z" />',
);

export const STAR_ICON = svg(
  '<path d="m12 1 3.400 7 7.600 1.100-5.500 5.400 1.300 7.600-6.800-3.600-6.800 3.600 1.300-7.600L1 9.100 8.600 8z" fill="#ffd23f" stroke="#1d2733" />',
);

const coin = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="6" fill="#ffd23f" stroke="#1d2733" stroke-width="1.500" />`;
export const COIN_ICON = svg(coin(12, 12));
export const TOTAL_ICON = svg(coin(9, 15) + coin(15, 14) + coin(12, 8));

/** A car wheel in the air above the ground. */
export const AIR_ICON = svg(
  '<circle cx="14" cy="8" r="5" /><path d="M2 6h5v2H2zM3 11h5v2H3zM2 19h20v3H2z" />',
);

export const FLIP_ICON = TILT_UP_ICON;

/** A helmet and a bang. */
export const CRASH_ICON = svg(
  '<path d="M3 18a8 8 0 0 1 16 0v1H3z" fill="#e8553d" /><path d="M2 20h20v2H2z" />' +
    '<path d="m17 1 1.500 4L23 4l-3 3.500 3 2.500-4.500.5L18 15l-2.500-4-4 1.500L13 8 9 6l4.500-.5L13 1.500 16 4z" fill="#ffd23f" stroke="#1d2733" />',
);

export const BATTERY_EMPTY_ICON = svg(
  '<path d="M2 6h18v4h2v4h-2v4H2zm2 2v8h14V8z" /><path d="M6 10h2v4H6z" fill="#b3001b" />',
);

/** A brick snapped in two. */
export const BROKEN_ICON = svg(
  '<path d="M2 9h3V6h4v3h3l-2 4 3 3-1 4H2z" fill="#e8553d" stroke="#1d2733" />' +
    '<path d="m15 7 3 1 1-3 3 1-1 3 1 .5-3 11-7-2 2-4-3-3z" fill="#e8553d" stroke="#1d2733" />',
);

export const ROCKET_ICON = svg(
  '<path d="M12 1c4 3 5 8 4 14H8C7 9 8 4 12 1zM8 10l-4 8h4zM16 10l4 8h-4z" />' +
    '<path d="M9 16h6l-3 7z" fill="#e8553d" />',
);

/** A raised hand. */
export const QUIT_ICON = svg(
  '<path d="M7 11V5h2.500v6h.5V3h2.500v8h.5V4h2.500v7h.5V6H18v9a7 7 0 0 1-12 5l-4-6 2-1.500 3 3z" />',
);

export const GARAGE_ICON = svg('<path d="M2 10 12 3l10 7v11h-3v-9H5v9H2zM7 14h10v2H7zM7 18h10v2H7z" />');

export const CART_ICON = svg(
  '<path d="M1 3h4l1 3h17l-3 10H8L4 5H1z" /><circle cx="9" cy="20" r="2.200" /><circle cx="18" cy="20" r="2.200" />',
);

/** A cog: a ring with eight teeth. */
export const GEAR_ICON = svg(
  '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="4" />' +
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="3.500 3.570" />',
);

export const PREV_ICON = svg('<path d="M17 2 5 12l12 10z" />');
export const NEXT_ICON = svg('<path d="m7 2 12 10L7 22z" />');

export const CANCEL_ICON = svg(
  '<path d="m6 2 6 6 6-6 4 4-6 6 6 6-4 4-6-6-6 6-4-4 6-6-6-6z" />',
);

/** An arrow going round: everything from the beginning. */
export const RESTART_ICON = svg(
  '<path d="M12 4a8 8 0 1 1-8 8h3a5 5 0 1 0 5-5v3L6 5.500 12 1z" />',
);

export const TIME_ICON = svg(
  '<path d="M9 1h6v2.500h-2V5a9 9 0 1 1-2 0V3.500H9zM12 7.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zm-1 2h2v5h-2z" />',
);

/** A cup beside a clock. */
export const BEST_TIME_ICON = svg(
  '<path d="M1 3h10v4a5 5 0 0 1-4 4.900V15h2v2H3v-2h2v-3.100A5 5 0 0 1 1 7z" />' +
    '<circle cx="16.500" cy="16" r="6" fill="#fff" stroke="currentColor" stroke-width="2" />' +
    '<path d="M16 12.500h1.500V16H20v1.500h-4z" />',
);

export const LOCK_ICON = svg(
  '<path d="M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0zm2 4v4h2v-4z" />',
);

/** A medal on a ribbon, with the place on it if given; the style colours the disc. */
export const medalIcon = (place?: number) =>
  svg(
    '<path d="M5 1h5l3 8H8zM19 1h-5l-3 8h5z" fill="#3d7de8" />' +
      '<circle class="disc" cx="12" cy="15" r="8.500" stroke="#1d2733" stroke-width="1.200" />' +
      (place === undefined
        ? ''
        : `<text x="12" y="19.500" text-anchor="middle" font-size="12.500" font-weight="bold" fill="#1d2733">${place}</text>`),
  );

/** Three small cars, one behind another. */
const miniCar = (x: number, y: number, colour: string) =>
  `<g transform="translate(${x} ${y})" fill="${colour}"><path d="M0 3h3V0h5v3h4v4H0z"/>` +
  '<circle cx="3" cy="7.500" r="2" fill="#1d2733"/><circle cx="9.500" cy="7.500" r="2" fill="#1d2733"/></g>';
export const CARS_ICON = svg(miniCar(6, 0, '#3d7de8') + miniCar(11, 7, '#3f9e4d') + miniCar(0, 13, '#e8553d'));

export const CHECK_ICON = svg('<path d="m3 12 3-3 4 4 8-9 3 3-11 12z" />');
