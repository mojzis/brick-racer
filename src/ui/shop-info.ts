/** What the selected part does: bars beside those of the best owned part of its kind, and a line. */
import { PARTS, type PartId } from '../data/parts';
import { bestOwned, statsOf, type Stat } from '../game/part-stats';
import type { Wallet } from '../game/shop';
import { element } from './dom';
import {
  CHARGE_ICON,
  DRAIN_ICON,
  GARAGE_ICON,
  HEIGHT_ICON,
  POWER_ICON,
  SOFT_ICON,
  SPEED_ICON,
  STEADY_ICON,
  TIME_ICON,
  WEIGHT_ICON,
} from './icons';
import { LINES, NAMES } from './names';
import { partPicture } from './part-picture';

/** A `cost` is better short. */
const STATS: Record<Stat, { icon: string; label: string; cost?: true }> = {
  speed: { icon: SPEED_ICON, label: 'Speed' },
  power: { icon: POWER_ICON, label: 'Power' },
  drain: { icon: DRAIN_ICON, label: 'Battery use', cost: true },
  battery: { icon: CHARGE_ICON, label: 'Battery' },
  softness: { icon: SOFT_ICON, label: 'Softness' },
  steadiness: { icon: STEADY_ICON, label: 'Steadiness' },
  height: { icon: HEIGHT_ICON, label: 'Height' },
  burn: { icon: TIME_ICON, label: 'Burn time' },
  weight: { icon: WEIGHT_ICON, label: 'Weight', cost: true },
};

function box(className: string, ...children: (Node | string)[]): HTMLElement {
  const made = document.createElement('div');
  made.className = className;
  made.append(...children);
  return made;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** How a bar gets to its length; one without it is there at once. */
interface Growth {
  from: number;
  duration: number;
  delay?: number;
}

function bar(className: string, share: number, growth?: Growth): HTMLElement {
  const fill = box(`fill ${className}`);
  const width = `${share * 100}%`;
  fill.style.width = width;
  // The style sheet's rule for reduced motion doesn't reach this animation.
  if (growth && !calm.matches) {
    const { from, duration, delay = 0 } = growth;
    fill.animate([{ width: `${from * 100}%` }, { width }], {
      duration,
      delay,
      easing: 'ease-out',
      fill: 'backwards',
    });
  }
  return box('track', fill);
}

/** Large enough for larger rows; the same condition as in the style sheet. */
const roomy = matchMedia('(min-height: 501px) and (min-width: 501px)');

/** A picture for each row, drawn at the size shown, and a garage at the one that is owned. */
function fillKey(key: HTMLElement, id: PartId, best: PartId | null): void {
  const [width, height] = roomy.matches ? ([30, 24] as const) : ([20, 16] as const);
  key.replaceChildren(partPicture(id, width, height));
  if (!best) return;
  const mark = box('mine');
  mark.innerHTML = GARAGE_ICON;
  key.append(partPicture(best, width, height), mark);
}

const percent = (share: number) => `${Math.round(share * 100)} %`;

/** What the panel shows: only a change of it moves the bars. */
let shown: { id: PartId; best: PartId | null } | null = null;

roomy.addEventListener('change', () => {
  if (shown) fillKey(element('#shop-info .key'), shown.id, shown.best);
});

/** Fills `#shop-info`, or empties it without a part. */
export function showPartInfo(id: PartId | null, owned: Wallet['owned']): void {
  const panel = element('#shop-info');
  const before = shown;
  panel.replaceChildren();
  shown = null;
  delete panel.dataset.for;
  panel.removeAttribute('aria-label');
  const kind = id && PARTS[id].kind;
  if (!id || !kind || kind === 'seat') return;

  panel.dataset.for = id;
  panel.setAttribute('aria-label', NAMES[id]);
  const best = bestOwned(kind, owned);
  const bestShares = best && statsOf(best);
  shown = { id, best };
  const key = box('key');
  fillKey(key, id, best);
  const selected = before?.id !== id;
  const sharesBefore = before?.best && statsOf(before.best);
  const bestGrowth = (i: number): Growth | undefined => {
    if (selected) return { from: 0, duration: 220, delay: 60 };
    // A purchase: from the old best owned one to the new.
    if (before.best !== best) return { from: sharesBefore?.[i]?.share ?? 0, duration: 250 };
    return undefined;
  };
  const stats = statsOf(id).map(({ stat, share }, i) => {
    const { icon, label, cost } = STATS[stat];
    const bars = box('bars', bar(cost ? 'cost' : 'good', share, selected ? { from: 0, duration: 220 } : undefined));
    const shown = box('stat');
    shown.innerHTML = icon;
    shown.append(bars);
    shown.dataset.stat = stat;
    shown.dataset.share = String(share);
    shown.setAttribute('role', 'img');
    let text = `${label}: ${percent(share)}`;
    // Parts of one kind have the same stats in the same order.
    const other = bestShares?.[i]?.share;
    if (other !== undefined) {
      bars.append(bar('best', other, bestGrowth(i)));
      shown.dataset.best = String(other);
      text += `, your best: ${percent(other)}`;
    }
    shown.setAttribute('aria-label', text);
    return shown;
  });
  panel.append(box('stats', key, ...stats), box('line', LINES[kind]));
}
