/**
 * One pointer drag at a time, the same code for mouse and touch. Nothing is committed
 * until the drop, so cancelling only has to forget the drag. Two fingers can turn a drag
 * into a pinch.
 */
export interface DragHandlers {
  move(x: number, y: number): void;
  /** `moved`: more than a tap. */
  drop(x: number, y: number, moved: boolean): void;
  cancel(): void;
}

interface Point {
  x: number;
  y: number;
}

interface Drag {
  pointerId: number;
  touch: boolean;
  target: EventTarget | null;
  from: Point;
  at: Point;
  /** It has been `HELD_PX` away from where it began. */
  moved: boolean;
  handlers: DragHandlers;
}

interface Pinch {
  /** The fingers on the screen. With one left it only waits for that one to lift. */
  fingers: Map<number, Point>;
  /** The distance from which the next step counts. */
  from_px: number;
  /** `by` is 1 for apart, -1 for together; the point is the middle between the fingers. */
  step(by: 1 | -1, x: number, y: number): void;
  /** Whether there is a step in that direction. */
  canStep(by: 1 | -1): boolean;
}

/** A finger that moved less than this still only holds what it is on, CSS px. */
const HELD_PX = 8;
/** One step of a pinch: how many times farther apart, or closer. */
const PINCH = 1.3;

let active: Drag | null = null;
let pinch: Pinch | null = null;

/** Whether a drag or a pinch is going on. */
export function dragging(): boolean {
  return active !== null || pinch !== null;
}

/** Call from `pointerdown`. */
export function startDrag(event: PointerEvent, handlers: DragHandlers): void {
  if (dragging()) return;
  // Keeps the events coming when the pointer leaves the window.
  (event.target as Element).setPointerCapture(event.pointerId);
  const at = { x: event.clientX, y: event.clientY };
  active = {
    pointerId: event.pointerId,
    touch: event.pointerType === 'touch',
    target: event.target,
    from: at,
    at,
    moved: false,
    handlers,
  };
  handlers.move(at.x, at.y);
}

/**
 * Call from the `pointerdown` of a second finger: cancels the drag and pinches instead, if both
 * fingers went down on the same element. A drag that has `moved` goes on, unless `anyway`.
 */
export function startPinch(
  event: PointerEvent,
  steps: Pick<Pinch, 'step' | 'canStep'>,
  anyway: boolean,
): void {
  if (!active || !active.touch || event.pointerType !== 'touch') return;
  if (active.target !== event.target || (active.moved && !anyway)) return;
  const first = active;
  active = null;
  first.handlers.cancel();
  (event.target as Element).setPointerCapture(event.pointerId);
  const fingers = new Map([
    [first.pointerId, first.at],
    [event.pointerId, { x: event.clientX, y: event.clientY }],
  ]);
  pinch = { fingers, from_px: apart([...fingers.values()]), ...steps };
}

function apart([a, b]: Point[]): number {
  return Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y));
}

function movePinch(current: Pinch): void {
  if (current.fingers.size < 2) return;
  const points = [...current.fingers.values()];
  const [a, b] = points as [Point, Point];
  const now_px = apart(points);
  // A quick pinch may be more than one step in one event.
  for (;;) {
    const ratio = now_px / current.from_px;
    const by = ratio >= PINCH ? 1 : ratio <= 1 / PINCH ? -1 : 0;
    if (by === 0) break;
    current.from_px *= by === 1 ? PINCH : 1 / PINCH;
    current.step(by, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  // Past the last step the distance follows the fingers: turning back counts from the farthest.
  const past = now_px > current.from_px ? 1 : -1;
  if (!current.canStep(past)) current.from_px = now_px;
}

export function cancelDrag(): void {
  const drag = active;
  active = null;
  pinch = null;
  drag?.handlers.cancel();
}

export function listenForDrags(): void {
  window.addEventListener('pointermove', (e) => {
    const at = { x: e.clientX, y: e.clientY };
    if (e.pointerId === active?.pointerId) {
      const { from, handlers } = active;
      active.at = at;
      active.moved ||= Math.hypot(at.x - from.x, at.y - from.y) >= HELD_PX;
      handlers.move(at.x, at.y);
    } else if (pinch?.fingers.has(e.pointerId)) {
      pinch.fingers.set(e.pointerId, at);
      movePinch(pinch);
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (pinch?.fingers.delete(e.pointerId) && pinch.fingers.size === 0) pinch = null;
    if (e.pointerId !== active?.pointerId) return;
    const { handlers, moved } = active;
    active = null;
    handlers.drop(e.clientX, e.clientY, moved);
  });
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === active?.pointerId || pinch?.fingers.has(e.pointerId)) cancelDrag();
  });
  window.addEventListener('blur', cancelDrag);
}
