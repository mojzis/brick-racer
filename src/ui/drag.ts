/**
 * One pointer drag at a time, the same code for mouse and touch. Nothing is committed
 * until the drop, so cancelling only has to forget the drag.
 */
export interface DragHandlers {
  move(x: number, y: number): void;
  drop(x: number, y: number): void;
  cancel(): void;
}

let active: { pointerId: number; handlers: DragHandlers } | null = null;

export function dragging(): boolean {
  return active !== null;
}

/** Call from `pointerdown`. */
export function startDrag(event: PointerEvent, handlers: DragHandlers): void {
  if (active) return;
  // Keeps the events coming when the pointer leaves the window.
  (event.target as Element).setPointerCapture(event.pointerId);
  active = { pointerId: event.pointerId, handlers };
  handlers.move(event.clientX, event.clientY);
}

export function cancelDrag(): void {
  const drag = active;
  active = null;
  drag?.handlers.cancel();
}

export function listenForDrags(): void {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId === active?.pointerId) active.handlers.move(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerId !== active?.pointerId) return;
    const { handlers } = active;
    active = null;
    handlers.drop(e.clientX, e.clientY);
  });
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === active?.pointerId) cancelDrag();
  });
  window.addEventListener('blur', cancelDrag);
}
