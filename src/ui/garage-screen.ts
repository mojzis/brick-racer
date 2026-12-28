/** The garage: tray, build grid, dragging and the Race button. */
import { PARTS, type PartId } from '../data/parts';
import {
  canPlace,
  movePart,
  placePart,
  remaining,
  removePart,
  turnPart,
  type GarageState,
} from '../game/garage';
import { clipTo, drawGarage, markTarget, type GarageView } from '../render/draw-garage';
import { drawPart, overhang } from '../render/draw-part';
import {
  fitView,
  gridFrame,
  inGrid,
  inRect,
  layoutAt,
  NEAREST,
  panBy,
  partAt,
  placedSlack,
  snapCell,
  toCells,
  WOBBLE,
  zoomAt,
  type GridFrame,
  type GridLayout,
  type GridView,
  type Rect,
  type ZoomStep,
} from '../render/grid-geometry';
import { MOTION_MS, poseAt, type MotionKind } from '../render/motion';
import { checkCar, type MissingKind } from '../sim/check-car';
import type { Blueprint } from '../sim/geometry';
import { looseParts } from '../sim/loose-parts';
import { element } from './dom';
import { dragging, startDrag, startPinch } from './drag';
import { createTray } from './tray';
import { FLAG_ICON, LOOSE_ICON, ZOOM_IN_ICON, ZOOM_OUT_ICON } from './icons';
import { partPicture } from './part-picture';
import { onPress } from './press';
import { createWheelSteps } from './wheel';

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
  /** A rocket that points up. */
  up?: true;
  /** Where the part is held, in cells from its bottom-left corner. */
  grab: { x: number; y: number };
}

/** Drawing only: the build has already changed, or not, when it starts. */
interface Motion {
  kind: MotionKind;
  id: PartId;
  up?: true;
  /** The placed part that moves; null for the ghost of a part from the tray. */
  index: number | null;
  /** The cells that refused the part: they stay marked while it wobbles. */
  refused: GarageView['target'];
  startedAt: number;
  share: number;
  frame: number;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** The same condition as in the style sheet: the hint lies over the whole garage. */
const turnHint = matchMedia('(orientation: portrait) and (pointer: coarse)');

const rectOf = (el: HTMLElement): Rect => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

export interface GarageScreen {
  blueprint(): Blueprint;
  /** The next picture shows the whole build, as near as it can. */
  fit(): void;
  /**
   * Takes another state, from a purchase or a start over, and fits it; `show` turns the tray to
   * a part.
   */
  load(state: GarageState, show?: PartId): void;
  /** Brings the tray, the button and the data attributes up to date, and redraws. */
  update(): void;
  draw(width: number, height: number): void;
  /** Ends a snap or a wobble at once. */
  stopMotion(): void;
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
  const gridView = element('#grid-view');
  const zoomOut = element<HTMLButtonElement>('#zoom-out');
  const zoomIn = element<HTMLButtonElement>('#zoom-in');
  const race = element<HTMLButtonElement>('#race');
  const ghost = element<HTMLCanvasElement>('#ghost');

  const screen = element('[data-screen="garage"]');

  let state = initial;
  let frame: GridFrame = { visible: { left: 0, top: 0, width: 0, height: 0 }, cells: [1, 1, 1] };
  let view: GridView = { step: NEAREST, x: 0, y: 0 };
  /** The view has to be fitted to the build, once the garage shows. */
  let fitting = true;
  let layout: GridLayout = { left: 0, top: 0, cell: 1 };
  let target: GarageView['target'] = null;
  let held: Held | null = null;
  let motion: Motion | null = null;
  const footprints = () =>
    state.blueprint.parts.map(({ id, x, y }) => ({ x, y, w: PARTS[id].w, h: PARTS[id].h }));

  /** Where the ghost was last put, CSS px. */
  let ghostAt = { left: 0, top: 0 };

  function moveGhost(shift = 0): void {
    ghost.style.transform = `translate(${ghostAt.left + shift}px, ${ghostAt.top}px)`;
  }

  /** Room around the ghost for studs and big wheels, CSS px. */
  const padOf = (id: PartId) => Math.ceil(overhang(PARTS[id]) * layout.cell);

  /** `refused`: cells whose mark is not to be hidden by the ghost, which lies over the stage. */
  function paintGhost({ id, up }: Pick<Held, 'id' | 'up'>, shift = 0, refused: GarageView['target'] = null): void {
    const g = ghost.getContext('2d');
    if (!g) return;
    const ratio = window.devicePixelRatio;
    const pad = padOf(id);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, ghost.width, ghost.height);
    drawPart(g, PARTS[id], pad, pad, layout.cell, 0, up);
    if (!refused) return;
    g.translate(-ghostAt.left - shift, -ghostAt.top);
    g.save();
    clipTo(g, frame.visible);
    markTarget(g, layout, frame.visible, refused);
    g.restore();
  }

  /** A frame of the wobble of a part from the tray. */
  function wobbleGhost(part: Motion): void {
    const shift = poseAt('wobble', part.share).shift * layout.cell;
    moveGhost(shift);
    paintGhost(part, shift, part.refused);
  }

  function stopMotion(): void {
    if (!motion) return;
    cancelAnimationFrame(motion.frame);
    motion = null;
    delete stage.dataset.motion;
    ghost.hidden = true;
  }

  function startMotion(
    kind: MotionKind,
    { id }: Held,
    index: number | null,
    refused: GarageView['target'] = null,
  ): void {
    stopMotion();
    if (calm.matches) return;
    motion = {
      kind,
      id,
      index,
      refused,
      startedAt: performance.now(),
      share: 0,
      frame: requestAnimationFrame(play),
    };
    stage.dataset.motion = kind;
    // The ghost still has the picture and the place of the drop.
    if (index === null) {
      ghost.hidden = false;
      wobbleGhost(motion);
    }
    // The frames of a ghost's wobble don't draw the stage.
    redraw();
  }

  function play(now: number): void {
    if (!motion) return;
    motion.share = (now - motion.startedAt) / MOTION_MS[motion.kind];
    if (motion.share >= 1) stopMotion();
    else {
      motion.frame = requestAnimationFrame(play);
      if (motion.index === null) {
        wobbleGhost(motion);
        return;
      }
    }
    redraw();
  }

  /** The cell under the dragged part, if the pointer is over what shows of the grid. */
  function cellAt(part: Held, px: number, py: number) {
    const placed = part.index !== null;
    if (!inRect(frame.visible, px, py, placed ? WOBBLE : 0)) return null;
    if (!inGrid(layout, px, py, placed ? placedSlack(layout.cell) : 0)) return null;
    return snapCell(layout, px, py, part.grab, PARTS[part.id]);
  }

  function showGhost(part: Held, px: number, py: number): void {
    const { w, h } = PARTS[part.id];
    const pad = padOf(part.id);
    const width = w * layout.cell + 2 * pad;
    const height = h * layout.cell + 2 * pad;
    const ratio = window.devicePixelRatio;
    if (ghost.hidden) {
      ghost.width = Math.round(width * ratio);
      ghost.height = Math.round(height * ratio);
      ghost.style.width = `${width}px`;
      ghost.style.height = `${height}px`;
      paintGhost(part);
      ghost.hidden = false;
    }
    ghostAt = {
      left: px - part.grab.x * layout.cell - pad,
      top: py - (h - part.grab.y) * layout.cell - pad,
    };
    moveGhost();
  }

  function look(next: GridView): void {
    // It is drawn for the cells where it began.
    stopMotion();
    view = next;
    redraw();
  }

  const canZoom = (by: 1 | -1) => view.step + by >= 0 && view.step + by <= NEAREST;

  /** One step nearer (1) or farther (-1), with a point of the screen, or the middle, kept. */
  function zoom(by: 1 | -1, at?: { x: number; y: number }): void {
    if (held || !canZoom(by)) return;
    const step = (view.step + by) as ZoomStep;
    look(at ? zoomAt(frame, view, step, at.x, at.y) : { ...view, step });
  }

  function pan(event: PointerEvent): void {
    let last = { x: event.clientX, y: event.clientY };
    const stop = () => {};
    startDrag(event, {
      move(x, y) {
        const [dx, dy] = [x - last.x, y - last.y];
        last = { x, y };
        if (dx !== 0 || dy !== 0) look(panBy(frame, view, dx, dy));
      },
      drop: stop,
      cancel: stop,
    });
  }

  function endDrag(): void {
    held = null;
    target = null;
    ghost.hidden = true;
    update();
  }

  function drag(event: PointerEvent, part: Held): void {
    if (dragging()) return;
    stopMotion();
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
      drop(px, py, moved) {
        const before = JSON.stringify(state.blueprint);
        const cell = cellAt(part, px, py);
        const from = part.index === null ? null : state.blueprint.parts[part.index]!;
        if (part.index === null) {
          if (cell) state = placePart(state, part.id, cell.x, cell.y);
        } else {
          // A tap on a rocket turns it.
          if (!moved) state = turnPart(state, part.index);
          else state = cell
            ? movePart(state, part.index, cell.x, cell.y)
            : removePart(state, part.index);
        }
        endDrag();
        const changed = JSON.stringify(state.blueprint) !== before;
        if (changed) onChange(state.blueprint);
        // Off the grid is a removal or a change of mind, not a mistake.
        if (!cell) return;
        if (changed) startMotion('snap', part, part.index ?? state.blueprint.parts.length - 1);
        else if (cell.x !== from?.x || cell.y !== from.y) {
          const { w, h } = PARTS[part.id];
          startMotion('wobble', part, part.index, { ...cell, w, h, allowed: false });
        }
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

  window.addEventListener('blur', () => {
    if (!motion) return;
    stopMotion();
    redraw();
  });

  const wheelStep = createWheelSteps();
  stage.addEventListener(
    'wheel',
    (e) => {
      if (screen.hidden) return;
      // With ctrl the browser would zoom the page.
      e.preventDefault();
      if (!inRect(frame.visible, e.clientX, e.clientY)) return;
      const by = wheelStep(e);
      if (by !== 0) zoom(by, { x: e.clientX, y: e.clientY });
    },
    { passive: false },
  );
  zoomOut.innerHTML = ZOOM_OUT_ICON;
  zoomIn.innerHTML = ZOOM_IN_ICON;
  onPress(zoomOut, () => zoom(-1));
  onPress(zoomIn, () => zoom(1));

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || screen.hidden) return;
    e.preventDefault();
    // The grid runs on under the zoom buttons: nothing is to be grabbed there.
    if (!inRect(frame.visible, e.clientX, e.clientY)) return;
    if (dragging()) {
      const steps = { step: (by: 1 | -1, x: number, y: number) => zoom(by, { x, y }), canStep: canZoom };
      startPinch(e, steps, held === null);
      return;
    }
    const { parts } = state.blueprint;
    const index = partAt(layout, footprints(), e.clientX, e.clientY, frame.visible);
    if (index === null) {
      pan(e);
      return;
    }
    const { id, x, y, up } = parts[index]!;
    const at = toCells(layout, e.clientX, e.clientY);
    drag(e, { id, index, up, grab: { x: at.x - x, y: at.y - y } });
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
    fit() {
      fitting = true;
    },
    load(next, show) {
      stopMotion();
      fitting = true;
      state = next;
      update();
      if (show) tray.show(show);
    },
    draw(width, height) {
      frame = gridFrame(rectOf(area), rectOf(gridView));
      if (fitting) {
        view = fitView(frame, footprints());
        // Under the hint nobody has seen it: it fits the turned phone then.
        fitting = turnHint.matches;
      }
      layout = layoutAt(frame, view);
      zoomOut.disabled = view.step === 0;
      zoomIn.disabled = view.step === NEAREST;
      stage.dataset.zoom = String(view.step);
      stage.dataset.gridLeft = String(layout.left);
      stage.dataset.gridTop = String(layout.top);
      stage.dataset.gridCell = String(layout.cell);
      drawGarage(ctx, width, height, layout, frame.visible, {
        blueprint: state.blueprint,
        loose: looseParts(state.blueprint),
        dragging: held?.index ?? null,
        target: target ?? motion?.refused ?? null,
        moving:
          motion && motion.index !== null
            ? { index: motion.index, ...poseAt(motion.kind, motion.share) }
            : null,
      });
    },
    stopMotion,
    update,
  };
}
