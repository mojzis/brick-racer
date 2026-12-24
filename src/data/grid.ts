/** Build grid: cell (0, 0) is bottom-left, y up. */
export const GRID = { width: 24, height: 12, cell_m: 0.5 } as const;

/** The grid of the first version: saves without a `grid` were built on it. */
export const GRID_V1 = { width: 12, height: 8 } as const;
