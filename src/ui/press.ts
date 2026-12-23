/**
 * A button press that works while other fingers are down: the browser sends `click` only
 * for the first finger on the screen, so touch is read directly. `action` gets the time
 * (`performance.now`) its finger, mouse button or key went down.
 */
export function onPress(button: HTMLButtonElement, action: (startedAt: number) => void): void {
  /** Fingers that went down on the button while it was enabled, and when. */
  const fingers = new Map<number, number>();
  /** When the mouse or a key went down. */
  let downAt: number | null = null;

  button.addEventListener(
    'touchstart',
    (e) => {
      // No compatibility click from any finger: it would press twice, land on the screen that
      // just opened, or press for a finger that went down while the button was disabled. It also
      // keeps Chrome from reading a sliding finger as a fling.
      e.preventDefault();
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
      const box = button.getBoundingClientRect();
      const inside =
        clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
      if (inside && !button.disabled) action(startedAt);
    }
  });
  button.addEventListener('touchcancel', (e) => {
    for (const touch of e.changedTouches) fingers.delete(touch.identifier);
  });
  // Mouse, keyboard and assistive tech.
  button.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') downAt = performance.now();
  });
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    // A held Enter would click again and again.
    if (e.repeat) e.preventDefault();
    else downAt = performance.now();
  });
  button.addEventListener('click', () => {
    const startedAt = downAt ?? performance.now();
    downAt = null;
    action(startedAt);
  });
}
