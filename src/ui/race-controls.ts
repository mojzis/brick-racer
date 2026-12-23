/**
 * Gas, brake, tilt and rocket from keys and from several pointers at once. A control is on while
 * any key or pointer holds it.
 */
import type { Controls, RaceView } from '../sim/race';
import { element } from './dom';
import { BRAKE_ICON, GAS_ICON, ROCKET_ICON, TILT_DOWN_ICON, TILT_UP_ICON } from './icons';

type Control = 'gas' | 'brake' | 'tilt-up' | 'tilt-down' | 'rocket';

const KEYS: Partial<Record<string, Control>> = {
  ArrowRight: 'gas',
  ArrowLeft: 'brake',
  KeyA: 'tilt-up',
  KeyD: 'tilt-down',
  ArrowUp: 'rocket',
};

const ICONS: Record<Control, string> = {
  gas: GAS_ICON,
  brake: BRAKE_ICON,
  'tilt-up': TILT_UP_ICON,
  'tilt-down': TILT_DOWN_ICON,
  rocket: ROCKET_ICON,
};

export interface RaceControls {
  read(): Controls;
  /** While off, nothing is held and presses are ignored. */
  enable(on: boolean): void;
  release(): void;
  /** The rocket button: hidden on a car without one, filled to the fuel left. */
  showRocket(rocket: RaceView['rocket']): void;
}

export function createRaceControls(): RaceControls {
  const buttons = (Object.keys(ICONS) as Control[]).map((control) => {
    const button = element<HTMLButtonElement>(`[data-control="${control}"]`);
    button.innerHTML = ICONS[control];
    return { control, button };
  });
  const rocketButton = element<HTMLButtonElement>('[data-control="rocket"]');
  const fuel = document.createElement('span');
  fuel.className = 'fuel';
  // Before the icon, which stays clear of the veil.
  rocketButton.prepend(fuel);
  /** What each pointer and key holds. */
  const holds = new Map<string, Control>();
  let enabled = false;

  const held = (control: Control) => [...holds.values()].includes(control);

  function show(): void {
    for (const { control, button } of buttons) button.toggleAttribute('data-on', held(control));
  }

  function hold(source: string, control: Control): void {
    // ArrowUp does nothing on a car without a rocket.
    if (!enabled || (control === 'rocket' && rocketButton.hidden)) return;
    holds.set(source, control);
    show();
  }

  function lift(source: string): void {
    if (holds.delete(source)) show();
  }

  function release(): void {
    holds.clear();
    show();
  }

  for (const { control, button } of buttons) {
    button.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      // The press stays with this button however far the pointer slides.
      button.setPointerCapture(e.pointerId);
      hold(`pointer ${e.pointerId}`, control);
    });
    // Without this Chrome reads a sliding thumb as a fling and swallows the next tap.
    button.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (e) => lift(`pointer ${e.pointerId}`));
  }
  window.addEventListener('keydown', (e) => {
    const control = KEYS[e.code];
    if (!enabled || !control || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    // A repeat must not take back a control that was released under the key.
    if (!e.repeat) hold(`key ${e.code}`, control);
  });
  window.addEventListener('keyup', (e) => lift(`key ${e.code}`));
  window.addEventListener('blur', release);

  return {
    read: () => ({
      gas: held('gas'),
      brake: held('brake'),
      tilt: held('tilt-up') === held('tilt-down') ? 0 : held('tilt-up') ? 1 : -1,
      rocket: held('rocket'),
    }),
    enable(on) {
      enabled = on;
      if (!on) release();
    },
    release,
    showRocket(rocket) {
      rocketButton.hidden = !rocket;
      if (!rocket) return;
      rocketButton.dataset.value = String(rocket.fuel);
      // Empty or knocked off: dimmed, and it stays where it is.
      rocketButton.setAttribute('aria-disabled', String(rocket.fuel === 0));
      fuel.style.height = `${rocket.fuel * 100}%`;
    },
  };
}
