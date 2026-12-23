/** The garage: tray, build grid, dragging and the Race button. */
import { PARTS, type PartId } from '../data/parts';
import {
  canPlace,
  movePart,
  placePart,
  remaining,
  removePart,
  type GarageState,
} from '../game/garage';
import { drawGarage, type GarageView } from '../render/draw-garage';
import { drawPart, overhang } from '../render/draw-part';
import {
  fitGrid,
  inGrid,
  partAt,
  placedSlack,
  snapCell,
  toCells,
  type GridLayout,
} from '../render/grid-geometry';
import { checkCar, type MissingKind } from '../sim/check-car';
import type { Blueprint } from '../sim/geometry';
import { looseParts } from '../sim/loose-parts';
import { element } from './dom';
import { dragging, startDrag } from './drag';
import { createTray } from './tray';
import { FLAG_ICON, LOOSE_ICON } from './icons';
import { partPicture } from './part-picture';

/** The part that stands for a missing kind on the Race button. */
const PICTURE_OF: Record<MissingKind, PartId> = {
  seat: 'seat',
  wheel: 'wheel-small',
  motor: 'motor-small',
  battery: 'battery-small',
};

interface Held {
  id: PartId;
  /** Index in the blueprint; null when taken from the tray. */
  index: number | null;
  /** Where the part is held, in cells from its bottom-left corner. */
  grab: { x: number; y: number };
}

export interface GarageScreen {
  blueprint(): Blueprint;
  /** Takes another state, from a purchase or a start over; `show` turns the tray to a part. */
  load(state: GarageState, show?: PartId): void;
  /** Brings the tray, the button and the data attributes up to date, and redraws. */
  update(): void;
  draw(width: number, height: number): void;
}

export function createGarageScreen(
  stage: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  redraw: () => void,
  initial: GarageState,
  /** Called after a drop that changed the build. */
  onChange: (blueprint: Blueprint) => void,
): GarageScreen {
  const area = element('#grid-area');
  const race = element<HTMLButtonElement>('#race');
  const ghost = element<HTMLCanvasElement>('#ghost');

  let state = initial;
  let layout: GridLayout = { left: 0, top: 0, cell: 1 };
  let target: GarageView['target'] = null;
  let held: Held | null = null;

  /** The cell under the dragged part, if the pointer is over the grid. */
  function cellAt(part: Held, px: number, py: number) {
    const slack = part.index === null ? 0 : placedSlack(layout.cell);
    if (!inGrid(layout, px, py, slack)) return null;
    return snapCell(layout, px, py, part.grab, PARTS[part.id]);
  }

  function showGhost(part: Held, px: number, py: number): void {
    const { w, h } = PARTS[part.id];
    const pad = Math.ceil(overhang(PARTS[part.id]) * layout.cell);
    const width = w * layout.cell + 2 * pad;
    const height = h * layout.cell + 2 * pad;
    const ratio = window.devicePixelRatio;
    if (ghost.hidden) {
      ghost.width = Math.round(width * ratio);
      ghost.height = Math.round(height * ratio);
      ghost.style.width = `${width}px`;
      ghost.style.height = `${height}px`;
      const g = ghost.getContext('2d');
      g?.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (g) drawPart(g, PARTS[part.id], pad, pad, layout.cell);
      ghost.hidden = false;
    }
    const left = px - part.grab.x * layout.cell - pad;
    const top = py - (h - part.grab.y) * layout.cell - pad;
    ghost.style.transform = `translate(${left}px, ${top}px)`;
  }

  function endDrag(): void {
    held = null;
    target = null;
    ghost.hidden = true;
    update();
  }

  function drag(event: PointerEvent, part: Held): void {
    if (dragging()) return;
    held = part;
    startDrag(event, {
      move(px, py) {
        showGhost(part, px, py);
        const cell = cellAt(part, px, py);
        const { w, h } = PARTS[part.id];
        target = cell && {
          ...cell,
          w,
          h,
          allowed: canPlace(state, part.id, cell.x, cell.y, part.index ?? undefined),
        };
        redraw();
      },
      drop(px, py) {
        const before = JSON.stringify(state.blueprint);
        const cell = cellAt(part, px, py);
        if (part.index === null) {
          if (cell) state = placePart(state, part.id, cell.x, cell.y);
        } else {
          state = cell
            ? movePart(state, part.index, cell.x, cell.y)
            : removePart(state, part.index);
        }
        endDrag();
        if (JSON.stringify(state.blueprint) !== before) onChange(state.blueprint);
      },
      cancel: endDrag,
    });
  }

  const tray = createTray((event, id) => {
    if (remaining(state, id) <= 0) return;
    const { w, h } = PARTS[id];
    drag(event, { id, index: null, grab: { x: w / 2, y: h / 2 } });
  });

  // Without this Chrome reads a quick drag as a fling and swallows the next tap.
  stage.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || element('[data-screen="garage"]').hidden) return;
    e.preventDefault();
    const { parts } = state.blueprint;
    const footprints = parts.map((p) => ({ x: p.x, y: p.y, w: PARTS[p.id].w, h: PARTS[p.id].h }));
    const index = partAt(layout, footprints, e.clientX, e.clientY);
    if (index === null) return;
    const { id, x, y } = parts[index]!;
    const at = toCells(layout, e.clientX, e.clientY);
    drag(e, { id, index, grab: { x: at.x - x, y: at.y - y } });
  });

  function updateRaceButton(loose: readonly number[]): void {
    const check = checkCar(state.blueprint);
    race.disabled = !check.ok;
    const missing = check.ok ? [] : check.missing;
    const icons = missing.map((kind) => {
      const icon = document.createElement('span');
      icon.className = 'need';
      icon.dataset.missing = kind;
      icon.append(partPicture(PICTURE_OF[kind], 22, 26));
      return icon;
    });
    if (loose.length > 0) {
      const icon = document.createElement('span');
      icon.className = 'need';
      icon.dataset.problem = 'loose';
      icon.innerHTML = LOOSE_ICON;
      icons.push(icon);
    }
    const needs = [...missing, ...(loose.length > 0 ? ['loose parts joined'] : [])];
    race.setAttribute('aria-label', needs.length ? `Race. Needs: ${needs.join(', ')}` : 'Race');
    const flag = document.createElement('span');
    flag.className = 'flag';
    flag.innerHTML = FLAG_ICON;
    const row = document.createElement('span');
    row.className = 'needs';
    row.append(...icons);
    race.replaceChildren(flag, row);
  }

  /** Brings the tray, the button and the data attributes up to date. */
  function update(): void {
    const loose = looseParts(state.blueprint);
    tray.update(state);
    updateRaceButton(loose);
    stage.dataset.blueprint = JSON.stringify(state.blueprint.parts);
    stage.dataset.loose = JSON.stringify(loose);
    redraw();
  }

  return {
    blueprint: () => state.blueprint,
    load(next, show) {
      state = next;
      update();
      if (show) tray.show(show);
    },
    draw(width, height) {
      const { left, top, width: w, height: h } = area.getBoundingClientRect();
      layout = fitGrid({ left, top, width: w, height: h });
      stage.dataset.gridLeft = String(layout.left);
      stage.dataset.gridTop = String(layout.top);
      stage.dataset.gridCell = String(layout.cell);
      drawGarage(ctx, width, height, layout, {
        blueprint: state.blueprint,
        loose: looseParts(state.blueprint),
        dragging: held?.index ?? null,
        target,
      });
    },
    update,
  };
}
