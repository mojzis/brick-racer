/** Wires the screens to the stage, owns the game state and saves every change of it. */
import { TRACKS } from '../data/tracks';
import { parseOwn } from '../game/own';
import { applyResult, isOpen } from '../game/progress';
import { loadSave, newSave, storeSave, type SaveV1 } from '../game/save';
import { purchase } from '../game/shop';
import { element } from './dom';
import { cancelDrag, listenForDrags } from './drag';
import { prepare, stopPreparing } from './computer-cars';
import { createGarageScreen } from './garage-screen';
import { BACK_ICON, CART_ICON, GEAR_ICON } from './icons';
import { onPress } from './press';
import { createRaceScreen } from './race-screen';
import { createResultsScreen } from './results-screen';
import { createSettingsScreen } from './settings-screen';
import { createShopScreen } from './shop-screen';
import { sizeStage } from './stage';
import { createTracksScreen } from './tracks-screen';

const SCREENS = ['garage', 'tracks', 'race', 'results', 'shop', 'settings'] as const;
type Screen = (typeof SCREENS)[number];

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
  const screens = SCREENS.map((name) => [name, element(`[data-screen="${name}"]`)] as const);
  const back = element<HTMLButtonElement>('#back');
  back.innerHTML = BACK_ICON;
  const toShop = element<HTMLButtonElement>('#to-shop');
  toShop.innerHTML = `${CART_ICON}<span class="value"></span>`;
  const toSettings = element<HTMLButtonElement>('#to-settings');
  toSettings.innerHTML = GEAR_ICON;

  let size = sizeStage(stage, ctx);
  let screen: Screen = 'garage';
  // With parts from the address, storage is neither read nor written.
  const own = qaInventory();
  let game: SaveV1 = own ? { ...newSave(), owned: own } : loadSave();

  function showCoins(): void {
    toShop.dataset.value = String(game.coins);
    toShop.setAttribute('aria-label', `Shop. Coins: ${game.coins}`);
    element('#to-shop .value').textContent = String(game.coins);
  }

  function commit(changes: Partial<SaveV1>): void {
    game = { ...game, ...changes };
    if (!own) storeSave(game);
    showCoins();
  }

  const garageState = () => ({ owned: game.owned, blueprint: game.blueprint });
  const garage = createGarageScreen(stage, ctx, redraw, garageState(), (blueprint) =>
    commit({ blueprint }),
  );
  const results = createResultsScreen(() => show('garage'));
  // What the results screen will show of the run that is saved already.
  let finished: Parameters<typeof results.show>;
  const race = createRaceScreen(
    stage,
    ctx,
    (trackId, result, place) => {
      const applied = applyResult(game, trackId, result, place);
      commit(applied.progress);
      finished = [applied, game.coins, game.best_m[trackId] ?? 0, game.best_s[trackId]];
    },
    () => {
      results.show(...finished);
      show('results');
    },
  );
  const shop = createShopScreen(
    (id) => {
      const wallet = purchase({ coins: game.coins, owned: game.owned }, id);
      commit(wallet);
      garage.load(garageState(), id);
      shop.show(wallet);
    },
    () => show('garage'),
  );
  const tracks = createTracksScreen(
    (track) => {
      stopPreparing();
      show('race');
      race.start(garage.blueprint(), track, game.computerCars);
      redraw();
    },
    () => show('garage'),
  );
  const settings = createSettingsScreen(
    () => show('garage'),
    () => {
      commit(newSave());
      show('garage');
      garage.load(garageState());
    },
    () => {
      commit({ computerCars: !game.computerCars });
      prepareRivals();
      return game.computerCars;
    },
  );

  /** With computer cars on, their ends are worked out ahead; the newest open track first. */
  function prepareRivals(): void {
    stopPreparing();
    if (!game.computerCars) return;
    prepare(TRACKS.filter((track) => isOpen(game.best_m, track.id)).reverse());
  }

  function redraw(): void {
    if (size.width === 0 || size.height === 0) return;
    if (screen === 'garage') garage.draw(size.width, size.height);
    // Behind the results stays the last frame of the race.
    else if (screen === 'race' || screen === 'results') race.draw(size.width, size.height);
    // Tracks, shop and settings have the plain sky of the page behind them.
    else ctx!.clearRect(0, 0, size.width, size.height);
  }

  function show(next: Screen): void {
    cancelDrag();
    if (screen === 'shop' && next !== 'shop') shop.close();
    if (screen === 'settings' && next !== 'settings') settings.close();
    screen = next;
    for (const [name, el] of screens) el.hidden = name !== next;
    if (next === 'garage') {
      race.close();
      prepareRivals();
    }
    redraw();
  }

  onPress(element('#race'), () => {
    tracks.show(game);
    show('tracks');
  });
  onPress(back, () => race.end());
  onPress(toShop, () => {
    shop.show({ coins: game.coins, owned: game.owned });
    show('shop');
  });
  onPress(toSettings, () => {
    settings.show(game.computerCars);
    show('settings');
  });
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
  showCoins();
  garage.update();
  prepareRivals();
}
