/** Settings: the computer cars, and start over, behind a button that has to be held. */
import { element } from './dom';
import { BACK_ICON, CANCEL_ICON, CARS_ICON, CHECK_ICON, RESTART_ICON } from './icons';
import { onPress } from './press';

const HOLD_MS = 2000;

export interface SettingsScreen {
  /** Shows the toggle as it is. */
  show(computerCars: boolean): void;
  /** Ends any hold and closes the confirmation. */
  close(): void;
}

const inside = (el: Element, x: number, y: number) => {
  const box = el.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
};

export function createSettingsScreen(
  onBack: () => void,
  onErase: () => void,
  onToggle: () => boolean,
): SettingsScreen {
  const toggle = element<HTMLButtonElement>('#computer-cars');
  toggle.innerHTML = `${CARS_ICON}<span class="mark">${CHECK_ICON}</span>`;
  const back = element<HTMLButtonElement>('#settings-back');
  const startOver = element<HTMLButtonElement>('#start-over');
  const confirm = element('#confirm');
  const hold = element<HTMLButtonElement>('#start-over-hold');
  const cancel = element<HTMLButtonElement>('#start-over-cancel');
  const fill = document.createElement('span');
  fill.className = 'fill';
  back.innerHTML = BACK_ICON;
  startOver.innerHTML = RESTART_ICON;
  cancel.innerHTML = CANCEL_ICON;
  hold.innerHTML = RESTART_ICON;
  hold.prepend(fill);

  /** The one pointer or key that is holding; others neither help nor hurt. */
  let holding: { source: string; since: number } | null = null;
  let frame = 0;

  function progress(share: number): void {
    hold.dataset.progress = String(share);
    fill.style.transform = `scaleX(${share})`;
  }

  function release(): void {
    holding = null;
    cancelAnimationFrame(frame);
    progress(0);
  }

  function tick(): void {
    if (!holding) return;
    const share = Math.min(1, (performance.now() - holding.since) / HOLD_MS);
    progress(share);
    if (share < 1) frame = requestAnimationFrame(tick);
    else {
      release();
      onErase();
    }
  }

  function press(source: string): void {
    if (holding) return;
    holding = { source, since: performance.now() };
    frame = requestAnimationFrame(tick);
  }

  function lift(source: string): void {
    if (holding?.source === source) release();
  }

  function ask(on: boolean): void {
    release();
    confirm.hidden = !on;
    startOver.hidden = on;
    toggle.hidden = on;
  }

  hold.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    press(`pointer ${e.pointerId}`);
  });
  // Without this Chrome reads a sliding finger as a fling and swallows the next tap.
  hold.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('pointermove', (e) => {
    if (!inside(hold, e.clientX, e.clientY)) lift(`pointer ${e.pointerId}`);
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (e) => lift(`pointer ${e.pointerId}`));
  }
  hold.addEventListener('keydown', (e) => {
    if (e.code !== 'Enter' && e.code !== 'Space') return;
    e.preventDefault();
    if (!e.repeat) press(`key ${e.code}`);
  });
  window.addEventListener('keyup', (e) => lift(`key ${e.code}`));
  hold.addEventListener('blur', () => {
    if (holding?.source.startsWith('key')) release();
  });
  for (const type of ['blur', 'resize']) window.addEventListener(type, release);
  document.addEventListener('visibilitychange', release);
  matchMedia('(orientation: portrait)').addEventListener('change', release);

  const show = (on: boolean) => toggle.setAttribute('aria-pressed', String(on));
  onPress(back, onBack);
  onPress(toggle, () => show(onToggle()));
  onPress(startOver, () => ask(true));
  onPress(cancel, () => ask(false));
  ask(false);

  return { show, close: () => ask(false) };
}
