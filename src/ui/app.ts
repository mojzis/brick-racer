/** Wires the screens to the stage and switches between garage, race and results. */
import { parseOwn } from '../game/own';
import { applyResult, newProgress } from '../game/progress';
import { element } from './dom';
import { cancelDrag, listenForDrags } from './drag';
import { createGarageScreen } from './garage-screen';
import { BACK_ICON } from './icons';
import { onPress } from './press';
import { createRaceScreen } from './race-screen';
import { createResultsScreen } from './results-screen';
import { sizeStage } from './stage';

type Screen = 'garage' | 'race' | 'results';

/** The QA build takes the owned parts from the address; the real one has none of this. */
function qaInventory() {
  if (import.meta.env.MODE !== 'qa') return undefined;
  document.documentElement.dataset.build = 'qa-inventory';
  return parseOwn(location.search);
}

export function startApp(): void {
  const stage = element<HTMLCanvasElement>('#stage');
  const ctx = stage.getContext('2d');
  if (!ctx) throw new Error('canvas #stage is not available');
  const screens = (['garage', 'race', 'results'] as const).map(
    (name) => [name, element(`[data-screen="${name}"]`)] as const,
  );
  const back = element<HTMLButtonElement>('#back');
  back.innerHTML = BACK_ICON;

  let size = sizeStage(stage, ctx);
  let screen: Screen = 'garage';
  let progress = newProgress();
  const garage = createGarageScreen(stage, ctx, redraw, qaInventory());
  const results = createResultsScreen(() => show('garage'));
  const race = createRaceScreen(stage, ctx, (trackId, result) => {
    const applied = applyResult(progress, trackId, result);
    progress = applied.progress;
    results.show(applied, progress.coins, progress.best_m[trackId] ?? 0);
    show('results');
  });

  function redraw(): void {
    if (size.width === 0 || size.height === 0) return;
    // Behind the results stays the last frame of the race.
    if (screen === 'garage') garage.draw(size.width, size.height);
    else race.draw(size.width, size.height);
  }

  function show(next: Screen): void {
    cancelDrag();
    screen = next;
    for (const [name, el] of screens) el.hidden = name !== next;
    if (next === 'garage') race.close();
    redraw();
  }

  onPress(element('#race'), () => {
    show('race');
    race.start(garage.blueprint());
    redraw();
  });
  onPress(back, () => race.end());
  window.addEventListener('resize', () => {
    cancelDrag();
    race.releaseControls();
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
