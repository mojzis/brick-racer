/** How the run went: pictures and numbers, and the way back to the garage. */
import type { Applied } from '../game/progress';
import type { RunEnd } from '../sim/run-end';
import { element } from './dom';
import {
  AIR_ICON,
  BATTERY_EMPTY_ICON,
  BEST_ICON,
  BEST_TIME_ICON,
  BROKEN_ICON,
  COIN_ICON,
  CRASH_ICON,
  DISTANCE_ICON,
  FLAG_ICON,
  FLIP_ICON,
  GARAGE_ICON,
  medalIcon,
  QUIT_ICON,
  STAR_ICON,
  TIME_ICON,
  TOTAL_ICON,
} from './icons';
import { onPress } from './press';

/** A thumb still mashing the gas must not skip the results. */
const GUARD_MS = 500;

const END: Record<RunEnd, { icon: string; label: string }> = {
  head: { icon: CRASH_ICON, label: 'Crash' },
  finish: { icon: FLAG_ICON, label: 'Finish' },
  battery: { icon: BATTERY_EMPTY_ICON, label: 'Battery empty' },
  broken: { icon: BROKEN_ICON, label: 'Broken' },
  timeout: { icon: BATTERY_EMPTY_ICON, label: 'Battery empty' },
  quit: { icon: QUIT_ICON, label: 'Stopped' },
};

const SOURCES = [
  ['distance', DISTANCE_ICON, 'Distance'],
  ['air', AIR_ICON, 'Air time'],
  ['flips', FLIP_ICON, 'Flips'],
  ['finish', FLAG_ICON, 'Finish'],
  ['place', medalIcon(), 'Place'],
] as const;

export interface ResultsScreen {
  show(applied: Applied, total: number, best_m: number, best_s: number | undefined): void;
}

export function createResultsScreen(onGarage: () => void): ResultsScreen {
  const screen = element('[data-screen="results"]');
  const picture = element('#end-picture');
  const star = element('#new-best');
  const timeStar = element('#new-best-time');
  const medal = element('[data-result="place"]');
  const split = element('#split');
  const toGarage = element<HTMLButtonElement>('#to-garage');
  let guard: number | undefined;

  element('[data-result="distance"] .icon').innerHTML = DISTANCE_ICON;
  element('[data-result="best"] .icon').innerHTML = BEST_ICON;
  element('[data-result="coins"] .icon').innerHTML = COIN_ICON;
  element('[data-result="total"] .icon').innerHTML = TOTAL_ICON;
  star.innerHTML = STAR_ICON;
  timeStar.innerHTML = STAR_ICON;
  element('[data-result="time"] .icon').innerHTML = TIME_ICON;
  element('[data-result="best-time"] .icon').innerHTML = BEST_TIME_ICON;
  toGarage.innerHTML = GARAGE_ICON;
  onPress(toGarage, onGarage);

  function value(name: string, number: number, text: string, label: string): void {
    const row = element(`[data-result="${name}"]`);
    row.dataset.value = String(number);
    row.setAttribute('aria-label', `${label}: ${number}`);
    element(`[data-result="${name}"] .value`).textContent = text;
  }

  /** A time row: gone without a time. */
  function time(name: string, seconds: number | null | undefined, label: string): void {
    const given = typeof seconds === 'number';
    element(`[data-result="${name}"]`).hidden = !given;
    if (given) value(name, seconds, `${seconds.toFixed(1)} s`, label);
  }

  return {
    show({ run, split: coins, newBest, newBestTime }, total, best_m, best_s) {
      screen.dataset.end = run.end;
      picture.innerHTML = END[run.end].icon;
      picture.setAttribute('aria-label', END[run.end].label);
      const distance = Math.floor(run.distance_m);
      const best = Math.floor(best_m);
      value('distance', distance, `${distance} m`, 'Distance in metres');
      value('best', best, `${best} m`, 'Best distance in metres');
      value('coins', coins.total, `+${coins.total}`, 'Coins won');
      value('total', total, String(total), 'All coins');
      star.hidden = !newBest;
      time('time', run.time_s, 'Time in seconds');
      time('best-time', best_s, 'Best time in seconds');
      timeStar.hidden = !newBestTime;
      medal.hidden = run.place === null;
      if (run.place !== null) {
        medal.dataset.value = String(run.place);
        medal.setAttribute('aria-label', `Place: ${run.place}`);
        medal.innerHTML = medalIcon(run.place);
      }
      split.replaceChildren(
        ...SOURCES.filter(([source]) => coins[source] > 0).map(([source, icon, label]) => {
          const item = document.createElement('span');
          item.dataset.source = source;
          item.setAttribute('aria-label', `${label}: ${coins[source]}`);
          item.innerHTML = icon;
          item.append(`+${coins[source]}`);
          return item;
        }),
      );
      toGarage.disabled = true;
      window.clearTimeout(guard);
      guard = window.setTimeout(() => (toGarage.disabled = false), GUARD_MS);
    },
  };
}
