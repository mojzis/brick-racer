/** What the selected part does: bars beside those of the best owned part of its kind, and a line. */
import { PARTS, type PartId } from '../data/parts';
import { bestOwned, statsOf, type Stat } from '../game/part-stats';
import type { Wallet } from '../game/shop';
import { element } from './dom';
import {
  CHARGE_ICON,
  DRAIN_ICON,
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

function bar(className: string, share: number): HTMLElement {
  const fill = box(`fill ${className}`);
  fill.style.width = `${share * 100}%`;
  return box('track', fill);
}

const percent = (share: number) => `${Math.round(share * 100)} %`;

/** Fills `#shop-info`, or empties it without a part. */
export function showPartInfo(id: PartId | null, owned: Wallet['owned']): void {
  const panel = element('#shop-info');
  panel.replaceChildren();
  delete panel.dataset.for;
  panel.removeAttribute('aria-label');
  const kind = id && PARTS[id].kind;
  if (!id || !kind || kind === 'seat') return;

  panel.dataset.for = id;
  panel.setAttribute('aria-label', NAMES[id]);
  const best = bestOwned(kind, owned);
  const bestShares = best && statsOf(best);
  const key = box('key', ...(best ? [id, best] : [id]).map((part) => partPicture(part, 20, 16)));
  const stats = statsOf(id).map(({ stat, share }, i) => {
    const { icon, label, cost } = STATS[stat];
    const bars = box('bars', bar(cost ? 'cost' : 'good', share));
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
      bars.append(bar('best', other));
      shown.dataset.best = String(other);
      text += `, your best: ${percent(other)}`;
    }
    shown.setAttribute('aria-label', text);
    return shown;
  });
  panel.append(box('stats', key, ...stats), box('line', LINES[kind]));
}
