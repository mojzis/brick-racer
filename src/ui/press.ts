/**
 * A button press that works while other fingers are down: the browser sends `click` only
 * for the first finger on the screen, so touch is read directly.
 */
export function onPress(button: HTMLButtonElement, action: () => void): void {
  /** Fingers that went down on the button while it was enabled. */
  const fingers = new Set<number>();

  button.addEventListener(
    'touchstart',
    (e) => {
      // No compatibility click from any finger: it would press twice, land on the screen that
      // just opened, or press for a finger that went down while the button was disabled. It also
      // keeps Chrome from reading a sliding finger as a fling.
      e.preventDefault();
      if (button.disabled) return;
      for (const touch of e.changedTouches) fingers.add(touch.identifier);
    },
    { passive: false },
  );
  button.addEventListener('touchend', (e) => {
    for (const { identifier, clientX, clientY } of e.changedTouches) {
      if (!fingers.delete(identifier)) continue;
      const box = button.getBoundingClientRect();
      const inside =
        clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
      if (inside && !button.disabled) action();
    }
  });
  button.addEventListener('touchcancel', (e) => {
    for (const touch of e.changedTouches) fingers.delete(touch.identifier);
  });
  // Mouse, keyboard and assistive tech.
  button.addEventListener('click', action);
}
