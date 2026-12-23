/** Wires the screens to the stage and switches between garage and race. */
import { drawRaceStub } from '../render/draw-garage';
import { element } from './dom';
import { cancelDrag, listenForDrags } from './drag';
import { createGarageScreen } from './garage-screen';
import { BACK_ICON } from './icons';
import { sizeStage } from './stage';

export function startApp(): void {
  const stage = element<HTMLCanvasElement>('#stage');
  const ctx = stage.getContext('2d');
  if (!ctx) throw new Error('canvas #stage is not available');
  const garageEl = element('[data-screen="garage"]');
  const raceEl = element('[data-screen="race"]');
  const back = element('#back');
  back.innerHTML = BACK_ICON;

  let size = sizeStage(stage, ctx);
  const garage = createGarageScreen(stage, ctx, redraw);

  function redraw(): void {
    if (size.width === 0 || size.height === 0) return;
    if (raceEl.hidden) garage.draw(size.width, size.height);
    else drawRaceStub(ctx!, size.width, size.height, garage.blueprint());
  }

  function show(screen: 'garage' | 'race'): void {
    cancelDrag();
    garageEl.hidden = screen !== 'garage';
    raceEl.hidden = screen !== 'race';
    redraw();
  }

  element('#race').addEventListener('click', () => show('race'));
  back.addEventListener('click', () => show('garage'));
  window.addEventListener('resize', () => {
    cancelDrag();
    size = sizeStage(stage, ctx);
    redraw();
  });
  matchMedia('(orientation: portrait)').addEventListener('change', cancelDrag);
  // No menu on a long press, no native dragging.
  for (const type of ['contextmenu', 'dragstart', 'selectstart']) {
    document.addEventListener(type, (e) => e.preventDefault());
  }
  listenForDrags();
  garage.update();
}
