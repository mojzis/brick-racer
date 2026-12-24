/** Turns wheel events into zoom steps: one per notch of a mouse wheel, one per trackpad swipe. */

/** A larger delta in one event is a notch of a wheel, CSS px. */
const NOTCH_PX = 50;
/** What small deltas have to add up to: a trackpad pinch by 1.3 sends about 26. */
const SWIPE_PX = 25;
/** A swipe, with its run-out, ends when nothing has come for this long. */
const QUIET_MS = 200;

type Wheel = Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'timeStamp'>;

/** 1 is nearer (away from the player), -1 is farther, 0 is no step. */
export function createWheelSteps(): (event: Wheel) => -1 | 0 | 1 {
  let last_ms = -Infinity;
  /** The small deltas of the swipe that is going on; null while there is none. */
  let swiped: number | null = null;
  let stepped = false;

  return ({ deltaY, deltaMode, timeStamp }) => {
    if (deltaY === 0) return 0;
    if (timeStamp - last_ms > QUIET_MS) swiped = null;
    last_ms = timeStamp;
    const step = deltaY < 0 ? 1 : -1;
    // A swipe that has begun small may grow as fast as a notch.
    if (swiped === null && (deltaMode !== 0 || Math.abs(deltaY) >= NOTCH_PX)) return step;
    // Turning back is another swipe.
    if (swiped === null || swiped * deltaY < 0) [swiped, stepped] = [0, false];
    swiped += deltaY;
    if (stepped || Math.abs(swiped) < SWIPE_PX) return 0;
    stepped = true;
    return step;
  };
}
