/**
 * Shows which buttons are held down, as `data-pressed`: `:active` doesn't come for a finger whose
 * `touchstart` is prevented. The race controls show `data-on` instead.
 */

/** Whether a point is on the button as it lies at rest: a pressed one is drawn lower. */
export function onButton(button: HTMLElement, x: number, y: number): boolean {
  const box = button.getBoundingClientRect();
  const moved = new DOMMatrix(getComputedStyle(button).transform).m42;
  return (
    box.width > 0 &&
    x >= box.left &&
    x <= box.right &&
    y >= box.top - moved &&
    y <= box.bottom - moved
  );
}

/** Which button each pointer went down on. */
const held = new Map<number, HTMLButtonElement>();

const canPress = (button: HTMLButtonElement) =>
  !button.disabled &&
  button.getAttribute('aria-disabled') !== 'true' &&
  button.closest('[hidden]') === null;

function letGo(pointerId: number): void {
  const button = held.get(pointerId);
  if (!button) return;
  held.delete(pointerId);
  if (![...held.values()].includes(button)) button.removeAttribute('data-pressed');
  if (held.size === 0) changes.disconnect();
}

function letAllGo(): void {
  for (const pointerId of [...held.keys()]) letGo(pointerId);
}

/** Watches only while something is held: a button that is disabled or hidden comes up. */
const changes = new MutationObserver(() => {
  for (const [pointerId, button] of [...held]) if (!canPress(button)) letGo(pointerId);
});

export function listenForPresses(): void {
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const button = e.target.closest('button');
    if (!button || button.dataset.control || !canPress(button)) return;
    held.set(e.pointerId, button);
    button.toggleAttribute('data-pressed', true);
    changes.observe(document.body, {
      subtree: true,
      attributeFilter: ['hidden', 'disabled', 'aria-disabled'],
    });
  });
  window.addEventListener('pointermove', (e) => {
    const button = held.get(e.pointerId);
    // It goes down again when the pointer comes back, as the release would then count.
    button?.toggleAttribute('data-pressed', onButton(button, e.clientX, e.clientY));
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (e) => letGo(e.pointerId));
  }
  for (const type of ['blur', 'resize']) window.addEventListener(type, letAllGo);
  document.addEventListener('visibilitychange', letAllGo);
}
