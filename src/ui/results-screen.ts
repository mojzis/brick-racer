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
  FALL_ICON,
  FLAG_ICON,
  FLIP_ICON,
  GARAGE_ICON,
  medalIcon,
  QUIT_ICON,
  ROLLED_BACK_ICON,
  STAR_ICON,
  TIME_ICON,
  TIPPED_BACK_ICON,
  TOTAL_ICON,
} from './icons';
import { onPress } from './press';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** The coins have counted up before the way back opens. */
const COUNT_MS = 450;
/** A thumb still mashing the gas must not skip the results. */
const GUARD_MS = 500;

const END: Record<RunEnd, { icon: string; label: string }> = {
  head: { icon: CRASH_ICON, label: 'Crash' },
  fall: { icon: FALL_ICON, label: 'Fell in' },
  finish: { icon: FLAG_ICON, label: 'Finish' },
  battery: { icon: BATTERY_EMPTY_ICON, label: 'Battery empty' },
  broken: { icon: BROKEN_ICON, label: 'Broken' },
  slope: { icon: ROLLED_BACK_ICON, label: 'Rolled back' },
  timeout: { icon: BATTERY_EMPTY_ICON, label: 'Battery empty' },
  quit: { icon: QUIT_ICON, label: 'Stopped' },
};
const TIPPED_BACK = { icon: TIPPED_BACK_ICON, label: 'Tipped over backwards' };

const SOURCES = [
  ['distance', DISTANCE_ICON, 'Distance'],
  ['air', AIR_ICON, 'Air time'],
  ['flips', FLIP_ICON, 'Flips'],
  ['finish', FLAG_ICON, 'Finish'],
  ['place', medalIcon(), 'Place'],
] as const;

export interface ResultsScreen {
  show(applied: Applied, total: number, best_m: number, best_s: number | undefined): void;
  /** Leaves nothing running. */
  close(): void;
}

export function createResultsScreen(onGarage: () => void): ResultsScreen {
  const screen = element('[data-screen="results"]');
  const picture = element('#end-picture');
  const star = element('#new-best');
  const timeStar = element('#new-best-time');
  const medal = element('[data-result="place"]');
  const split = element('#split');
  const coinsText = element('[data-result="coins"] .value');
  const totalText = element('[data-result="total"] .value');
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

  let frame: number | null = null;

  /**
   * Counts the shown coins up to numbers that are in place already: `won` from 0, `total` from
   * what there was before.
   */
  function countUp(won: number, total: number): void {
    stopCount();
    if (won === 0 || calm.matches) return;
    const startedAt = performance.now();
    const play = (now_ms: number) => {
      const share = Math.min(1, Math.max(0, now_ms - startedAt) / COUNT_MS);
      const sofar = Math.round(won * (1 - (1 - share) ** 2));
      coinsText.textContent = `+${sofar}`;
      totalText.textContent = String(total - won + sofar);
      frame = share < 1 ? requestAnimationFrame(play) : null;
    };
    play(startedAt);
  }

  function stopCount(): void {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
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
      const { icon, label } = run.end === 'head' && run.tippedBack ? TIPPED_BACK : END[run.end];
      picture.innerHTML = icon;
      picture.setAttribute('aria-label', label);
      const distance = Math.floor(run.distance_m);
      const best = Math.floor(best_m);
      value('distance', distance, `${distance} m`, 'Distance in metres');
      value('best', best, `${best} m`, 'Best distance in metres');
      value('coins', coins.total, `+${coins.total}`, 'Coins won');
      value('total', total, String(total), 'All coins');
      // Both keep the room of their last number while they count.
      for (const text of [coinsText, totalText]) text.dataset.final = text.textContent;
      countUp(coins.total, total);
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
    close: stopCount,
  };
}
