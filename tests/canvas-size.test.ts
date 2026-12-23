import { describe, expect, it } from 'vitest';
import { canvasSize } from '../src/render/canvas-size';

describe('canvasSize', () => {
  it('keeps CSS size at ratio 1', () => {
    expect(canvasSize(1280, 720, 1)).toEqual({ width: 1280, height: 720 });
  });

  it('doubles at ratio 2', () => {
    expect(canvasSize(640, 360, 2)).toEqual({ width: 1280, height: 720 });
  });

  it('rounds a fractional ratio to whole pixels', () => {
    // 863 × 2.625 = 2265.375, 361 × 2.625 = 947.625
    expect(canvasSize(863, 361, 2.625)).toEqual({ width: 2265, height: 948 });
  });

  it('gives an empty store for a zero-size viewport', () => {
    expect(canvasSize(0, 0, 2)).toEqual({ width: 0, height: 0 });
  });
});
