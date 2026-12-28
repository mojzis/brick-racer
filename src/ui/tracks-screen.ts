/** The track picker: a big card for every track, with its records and what its finish pays; closed ones have a lock. */
import { TRACKS, type Track } from '../data/tracks';
import { finishPay } from '../game/coins';
import { isFinished, isOpen, recordOf, type Progress } from '../game/progress';
import { fillSky } from '../render/draw-backdrop';
import { PALETTE } from '../render/palette';
import { lookOf } from '../render/track-look';
import { buildGround, ledgesOf } from '../sim/terrain';
import { element } from './dom';
import { BACK_ICON, COIN_ICON, DISTANCE_ICON, FLAG_ICON, LOCK_ICON, TIME_ICON } from './icons';
import { onPress } from './press';

/** The card lies under the Race button on a phone: a double tap must not start a race. */
const GUARD_MS = 400;

/** The browser stretches the picture to the card, so that the whole track is always on it. */
const PICTURE = { width: 480, height: 400 };
/** True to scale a gap would be a hair on the smallest card: the picture never shows it narrower. */
const MIN_GAP = 12;
/** Flat tracks keep their bumps small: no picture spans less height than this, or what the track's look asks for. */
const MIN_RANGE_M = 4;

export interface TracksScreen {
  /** Shows the records and which tracks are open. */
  show(records: Pick<Progress, 'best_m' | 'best_s'>): void;
}

/** The track's real ground line in its colours. */
function picture(track: Track): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, PICTURE);
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const { width, height } = PICTURE;
  const look = lookOf(track.id);
  const ground = buildGround(track).filter((p) => p.x >= 0 && p.x <= track.length_m + 10);
  const heights = ground.map((p) => p.y);
  const lowest = Math.min(...heights);
  const range = Math.max(Math.max(...heights) - lowest, look.card_m ?? MIN_RANGE_M);
  const end = ground.at(-1)!.x;
  const x = (x_m: number) => (x_m / end) * width;
  const y = (y_m: number) => height * 0.8 - ((y_m - lowest) / range) * height * 0.55;

  // Without the landmark: the card would squash it.
  fillSky(ctx, width, height, look.sky);
  // One over the other, each starting deeper: the surface with its lit top, soil, the dark band.
  for (const [colour, deep] of [
    [look.turf.light, 0],
    [look.turf.base, 6],
    [look.turf.shade, 17],
    [look.soil, 21],
  ] as const) {
    ctx.beginPath();
    for (const p of ground) ctx.lineTo(x(p.x), y(p.y) + deep);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.fillStyle = look.deep;
  ctx.fillRect(0, height - 26, width, 26);

  // The gaps, cut out of it down to the bottom.
  ledgesOf(ground).slice(1).forEach(([right]) => {
    const left = ground[ground.indexOf(right!) - 1]!;
    const [from, to] = [x(left.x), x(right!.x)];
    const wide = Math.max(to - from, MIN_GAP);
    ctx.save();
    ctx.beginPath();
    ctx.rect((from + to - wide) / 2, 0, wide, height);
    ctx.clip();
    fillSky(ctx, width, height, look.sky);
    ctx.restore();
  });

  // A bird over every third place where one flies: all of them would hide the sky.
  for (const bird of (track.birds ?? []).filter((_, i) => i % 3 === 1)) {
    const [at, over] = [x(bird.x_m), y(ground.find((p) => p.x >= bird.x_m)!.y) - 66];
    // Clear of the upper edge and of the finish flag.
    if (over < 60 || at > width * 0.85) continue;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [colour, line] of [[PALETTE.bird.line, 13], [PALETTE.bird.base, 6]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.moveTo(at - 17, over - 26);
      ctx.lineTo(at, over);
      ctx.lineTo(at + 17, over - 26);
      ctx.stroke();
    }
  }

  // The finish flag.
  const at = x(track.length_m);
  const foot = y(ground.find((p) => p.x >= track.length_m)!.y);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(at - 5, foot - 92, 10, 94);
  ctx.fillRect(at - 4 - 3 * 18 - 3, foot - 93, 3 * 18 + 3, 2 * 18 + 6);
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 2; row++) {
      if ((col + row) % 2 === 0) continue;
      ctx.fillStyle = PALETTE.paper;
      ctx.fillRect(at - 4 - (col + 1) * 18, foot - 90 + row * 18, 18, 18);
    }
  }
  return canvas;
}

/** An icon and a number. */
function row(icon: string): { row: HTMLElement; value: HTMLElement } {
  const line = document.createElement('span');
  line.className = 'record';
  line.innerHTML = icon;
  const value = document.createElement('span');
  line.append(value);
  return { row: line, value };
}

/** The flag, what reaching it pays, and a coin. */
function finishPill(): { pill: HTMLElement; pay: HTMLElement } {
  const pill = document.createElement('span');
  pill.className = 'finish-pay';
  const pay = document.createElement('span');
  pill.innerHTML = FLAG_ICON + COIN_ICON;
  pill.lastElementChild!.before(pay);
  return { pill, pay };
}

export function createTracksScreen(
  onPick: (track: Track) => void,
  onBack: () => void,
): TracksScreen {
  const grid = element('#track-cards');
  const back = element<HTMLButtonElement>('#tracks-back');
  back.innerHTML = BACK_ICON;
  onPress(back, onBack);
  /** Presses on a card that started before this don't count. */
  let armedAt = 0;

  const cards = TRACKS.map((track) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.track = track.id;
    const view = document.createElement('span');
    view.className = 'view';
    view.append(picture(track));
    const lock = document.createElement('span');
    lock.className = 'lock';
    lock.innerHTML = LOCK_ICON;
    const { pill, pay } = finishPill();
    view.append(lock, pill);
    const distance = row(DISTANCE_ICON);
    const time = row(TIME_ICON);
    const records = document.createElement('span');
    records.className = 'records';
    records.append(distance.row, time.row);
    button.append(view, records);
    grid.append(button);
    onPress(button, (startedAt) => {
      if (startedAt < armedAt || button.hasAttribute('data-locked')) return;
      onPick(track);
    });
    return { track, button, lock, pill, pay, distance: distance.value, time: time.value };
  });
  // With nothing to scroll, a sliding finger must still not be taken as a gesture.
  grid.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  return {
    show({ best_m, best_s }) {
      armedAt = performance.now() + GUARD_MS;
      for (const { track, button, lock, pill, pay, distance, time } of cards) {
        const locked = !isOpen(best_m, track.id);
        const metres = recordOf(best_m, track.id);
        const seconds = recordOf(best_s, track.id);
        const far = metres === undefined ? '–' : `${Math.floor(metres)} m`;
        const fast = seconds === undefined ? '–' : `${seconds.toFixed(1)} s`;
        button.toggleAttribute('data-locked', locked);
        button.setAttribute('aria-disabled', String(locked));
        button.dataset.bestM = metres === undefined ? '' : String(metres);
        button.dataset.bestS = seconds === undefined ? '' : String(seconds);
        const name = `Track ${track.id}${locked ? ', locked' : ''}`;
        const coins = finishPay(isFinished(best_m, track.id));
        const pays = locked ? '' : `. Finish pays ${coins} coins`;
        button.setAttribute('aria-label', `${name}. Best distance ${far}. Best time ${fast}${pays}`);
        lock.hidden = !locked;
        pill.hidden = locked;
        pay.textContent = `+${coins}`;
        distance.textContent = far;
        time.textContent = fast;
      }
    },
  };
}
