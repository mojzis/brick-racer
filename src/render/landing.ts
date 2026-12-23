// Placeholder landing picture: flat studded blocks on a 16 × 9 cell stage.

type Block = { x: number; y: number; w: number; colour: string };

/** x and w in cells from the stage's left edge; y in cells above the ground. */
const BLOCKS: Block[] = [
  { x: 4, y: 1, w: 8, colour: '#e8553d' },
  { x: 5, y: 2, w: 3, colour: '#f5b82e' },
  { x: 8, y: 2, w: 3, colour: '#3d7de8' },
  { x: 6, y: 3, w: 4, colour: '#8a55c9' },
];

const STAGE_COLS = 16;
const STAGE_ROWS = 9;

export function drawLanding(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const cell = Math.min(width / STAGE_COLS, height / STAGE_ROWS);
  const left = (width - cell * STAGE_COLS) / 2;
  const groundTop = height - cell * 2;

  ctx.fillStyle = '#9fd8f0';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#5cb85c';
  ctx.fillRect(0, groundTop, width, height - groundTop);

  for (const block of BLOCKS) {
    const x = left + block.x * cell;
    const y = groundTop - block.y * cell;
    ctx.fillStyle = block.colour;
    for (let stud = 0; stud < block.w; stud++) {
      ctx.fillRect(x + (stud + 0.25) * cell, y - cell * 0.2, cell * 0.5, cell * 0.2);
    }
    ctx.fillRect(x + 1, y, block.w * cell - 2, cell - 1);
  }
}
