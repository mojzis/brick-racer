/** The tray: a slot for every owned kind of part, in pages when there are many. */
import { PARTS, type PartId, type PartKind } from '../data/parts';
import { remaining, type GarageState } from '../game/garage';
import { element } from './dom';
import { dragging } from './drag';
import { NEXT_ICON, PREV_ICON } from './icons';
import { NAMES } from './names';
import { partPicture } from './part-picture';
import { onPress } from './press';

const KINDS: readonly PartKind[] = [
  'brick', 'seat', 'wheel', 'motor', 'battery', 'spring', 'wing', 'bumper', 'rocket',
];

/** Every part in the order of the tray: by kind, then tier. */
const ORDER = (Object.keys(PARTS) as PartId[]).sort(
  (a, b) =>
    KINDS.indexOf(PARTS[a].kind) - KINDS.indexOf(PARTS[b].kind) || PARTS[a].tier - PARTS[b].tier,
);

const PAGE = 6;
/** On a window lower than this, only two rows of slots fit above the arrows. */
const LOW_PAGE = 4;
const LOW_HEIGHT_PX = 350;

export interface Tray {
  /** Makes the slots match the owned parts and their counts. */
  update(state: GarageState): void;
  /** Turns to the page of a part. */
  show(id: PartId): void;
}

interface Slot {
  id: PartId;
  slot: HTMLButtonElement;
  count: HTMLElement;
}

/** The height the screen has for the side column, without the safe areas. */
function usableHeight(): number {
  const { paddingTop, paddingBottom } = getComputedStyle(element('[data-screen="garage"]'));
  return window.innerHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
}

export function createTray(onGrab: (event: PointerEvent, id: PartId) => void): Tray {
  const tray = element('#tray');
  const arrows = element('#tray-arrows');
  const prev = element<HTMLButtonElement>('#tray-prev');
  const next = element<HTMLButtonElement>('#tray-next');
  let slots: Slot[] = [];
  let page = 0;
  let size = PAGE;

  function createSlot(id: PartId): Slot {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'tray-slot';
    slot.dataset.tray = id;
    const count = document.createElement('span');
    count.className = 'count';
    // The picture lets presses through, so the slot itself is what gets captured.
    slot.append(partPicture(id, 48, 40), count);
    slot.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      onGrab(e, id);
    });
    return { id, slot, count };
  }

  function turn(): void {
    const before = size;
    size = usableHeight() < LOW_HEIGHT_PX ? LOW_PAGE : PAGE;
    // Few kinds are all on one page, at every size.
    const perPage = slots.length > PAGE ? size : PAGE;
    const pages = Math.max(1, Math.ceil(slots.length / perPage));
    // Another page size keeps the first part shown in sight.
    if (size !== before) page = Math.floor((page * before) / size);
    page = Math.min(Math.max(page, 0), pages - 1);
    slots.forEach(({ slot }, i) => (slot.hidden = Math.floor(i / perPage) !== page));
    tray.dataset.page = String(page);
    tray.dataset.pages = String(pages);
    arrows.hidden = pages === 1;
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
  }

  for (const [button, icon, step] of [
    [prev, PREV_ICON, -1],
    [next, NEXT_ICON, 1],
  ] as const) {
    button.innerHTML = icon;
    onPress(button, () => {
      // A drag keeps the slot it started from in view.
      if (dragging()) return;
      page += step;
      turn();
    });
  }
  // Without this Chrome reads a quick drag as a fling and swallows the next tap.
  tray.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('resize', turn);

  return {
    update(state) {
      const ids = ORDER.filter((id) => (state.owned[id] ?? 0) > 0);
      if (ids.join() !== slots.map((s) => s.id).join()) {
        slots = ids.map(createSlot);
        tray.replaceChildren(...slots.map((s) => s.slot));
      }
      for (const { id, slot, count } of slots) {
        const left = remaining(state, id);
        slot.dataset.count = String(left);
        slot.setAttribute('aria-label', `${NAMES[id]}, ${left} left`);
        slot.setAttribute('aria-disabled', String(left === 0));
        count.textContent = String(left);
      }
      turn();
    },
    show(id) {
      const index = slots.findIndex((s) => s.id === id);
      if (index < 0) return;
      page = Math.floor(index / size);
      turn();
    },
  };
}
