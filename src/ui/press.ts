import { onButton } from './pressed';

/**
 * A button press that works while other fingers are down: the browser sends `click` only
 * for the first finger on the screen, so touch is read directly. So is the mouse: a pressed
 * button moves, and a click at its edge would miss it. `action` gets the time
 * (`performance.now`) its finger, mouse button or key went down.
 */
export function onPress(button: HTMLButtonElement, action: (startedAt: number) => void): void {
  /** Fingers that went down on the button while it was enabled, and when. */
  const fingers = new Map<number, number>();
  /** The mouse button that is down on the button. */
  let mouse: { pointerId: number; startedAt: number } | null = null;
  /** The next click belongs to a press that has been dealt with. */
  let clickIsOurs = false;
  /** When a key went down. */
  let keyAt: number | null = null;

  button.addEventListener(
    'touchstart',
    (e) => {
      // No compatibility click from any finger: it would press twice, land on the screen that
      // just opened, or press for a finger that went down while the button was disabled. It also
      // keeps Chrome from reading a sliding finger as a fling.
      e.preventDefault();
      // A pen sends both kinds of events.
      mouse = null;
      if (button.disabled) return;
      for (const touch of e.changedTouches) fingers.set(touch.identifier, performance.now());
    },
    { passive: false },
  );
  button.addEventListener('touchend', (e) => {
    for (const { identifier, clientX, clientY } of e.changedTouches) {
      const startedAt = fingers.get(identifier);
      if (startedAt === undefined) continue;
      fingers.delete(identifier);
      if (onButton(button, clientX, clientY) && !button.disabled) action(startedAt);
    }
  });
  button.addEventListener('touchcancel', (e) => {
    for (const touch of e.changedTouches) fingers.delete(touch.identifier);
  });

  button.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || button.disabled) return;
    mouse = { pointerId: e.pointerId, startedAt: performance.now() };
    clickIsOurs = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (mouse?.pointerId !== e.pointerId) return;
    const { startedAt } = mouse;
    mouse = null;
    if (onButton(button, e.clientX, e.clientY) && !button.disabled) action(startedAt);
  });
  window.addEventListener('pointercancel', (e) => {
    if (mouse?.pointerId === e.pointerId) mouse = null;
  });

  // Keyboard and assistive tech.
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    // A held Enter would click again and again.
    if (e.repeat) e.preventDefault();
    else keyAt = performance.now();
  });
  button.addEventListener('click', (e) => {
    const ours = clickIsOurs && e.detail > 0;
    clickIsOurs = false;
    if (ours) return;
    const startedAt = keyAt ?? performance.now();
    keyAt = null;
    action(startedAt);
  });
}
