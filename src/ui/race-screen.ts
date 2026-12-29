/** The race: the fixed-step loop, the camera, the HUD and the controls. */
import { PHYSICS } from '../data/physics';
import { gravityOf, type Track } from '../data/tracks';
import { frameSteps } from '../game/fixed-step';
import { placeOf } from '../game/place';
import { cameraAt, followHeight, metresAcross, stayAtGround, toScreen, type Reach } from '../render/camera';
import { drawOrder } from '../render/draw-order';
import { FLAG_M, type Course } from '../render/draw-ground';
import { drawRace } from '../render/draw-race';
import { createEffects, type Effects } from '../render/effects';
import { groundAt, groundToDraw } from '../render/ground-line';
import { interpolate, reachOf, seatOf } from '../render/race-view';
import { lookOf } from '../render/track-look';
import type { Blueprint } from '../sim/geometry';
import { createRace, type Race, type RaceView, type SimResult } from '../sim/race';
import { rideTrack } from '../sim/ride';
import { playsOn } from '../sim/run-end';
import { buildGround } from '../sim/terrain';
import { createComputerCars, type ComputerCars } from './computer-cars';
import { element } from './dom';
import { createRaceControls } from './race-controls';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** The crash, the fall or the finish stays on screen this long. */
const LINGER_S = 1;

export interface RaceScreen {
  /** `seed` picks the ride on the track. */
  start(blueprint: Blueprint, track: Track, seed: number, computerCars: boolean): void;
  /** Ends the run now, or skips the wait if it has ended by itself. */
  end(): void;
  draw(width: number, height: number): void;
  /** Forgets the race; the last frame can no longer be drawn. */
  close(): void;
  releaseControls(): void;
}

interface Run {
  race: Race;
  trackId: string;
  /** Null in a race without computer cars. */
  rivals: ComputerCars | null;
  course: Course;
  /** In which its parts are drawn. */
  order: readonly number[];
  effects: Effects;
  /** Of the whole car at the start: a scale that changed on the way would make far layers jump. */
  reach: Reach;
  previous: RaceView;
  current: RaceView;
  /** How far the frame is between the two views. */
  share: number;
  carry_s: number;
  /** Time of the last frame; null before the first and after a pause. */
  last_ms: number | null;
  height_m: number;
  /** Time since the run ended by itself. */
  ended_s: number;
  /** The result has been handed on. */
  settled: boolean;
  /** The results screen has taken over. */
  reported: boolean;
}

export function createRaceScreen(
  stage: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  /** Once per run, in the frame the result appears; `place` is null without computer cars. */
  onResult: (trackId: string, result: SimResult, place: number | null) => void,
  /** The run is over on screen. */
  onEnd: () => void,
): RaceScreen {
  const distance = element('[data-hud="distance"]');
  const battery = element('[data-hud="battery"]');
  const charge = element('[data-hud="battery"] .charge');
  const controls = createRaceControls();
  // The same condition as the turn hint in the style sheet.
  const turnHint = matchMedia('(orientation: portrait) and (pointer: coarse)');
  let run: Run | null = null;
  let frame: number | null = null;

  const paused = () => document.hidden || turnHint.matches;

  function draw(width: number, height: number): void {
    if (!run) return;
    const view = interpolate(run.previous, run.current, run.share);
    const seat = seatOf(view);
    const under_m = groundAt(run.course.ground, seat.x_m);
    run.height_m = stayAtGround(followHeight(run.height_m, seat.y_m), under_m);
    // The dip is only added here: `followHeight` must not hold on to it.
    const { particles, dip_m } = run.effects;
    const across_m = metresAcross(run.reach, width, height, run.course.look.view);
    const camera = cameraAt(seat.x_m, run.height_m - dip_m, width, height, across_m);
    const rivals = run.rivals?.cars(run.share) ?? [];
    const player = { view, order: run.order };
    const startedAt = performance.now();
    drawRace(ctx, width, height, camera, run.course, player, rivals, particles);
    if (import.meta.env.MODE === 'qa') {
      performance.measure('race-draw', { start: startedAt, end: performance.now() });
    }
    controls.showRockets(run.current);
    // Behind the results the frame is only a backdrop.
    if (!run.reported) {
      const at = toScreen(camera, seat.x_m, seat.y_m);
      stage.dataset.particles = String(particles.length);
      stage.dataset.across = across_m.toFixed(2);
      stage.dataset.car = `${at.x.toFixed(1)},${at.y.toFixed(1)}`;
      stage.dataset.lost = JSON.stringify(
        view.parts
          .filter((p) => !p.attached)
          .map((p) => ({ index: p.index, ...toScreen(camera, p.x_m, p.y_m) })),
      );
      if (view.birds) {
        stage.dataset.birds = JSON.stringify(
          view.birds.map((b) => ({ ...toScreen(camera, b.x_m, b.y_m), scared: b.scared })),
        );
      }
      if (run.rivals) {
        stage.dataset.rivals = JSON.stringify(
          rivals.map((car) => seatOf(car.view)).map((p) => toScreen(camera, p.x_m, p.y_m)),
        );
      }
    }

    const metres = String(Math.floor(run.current.distance_m));
    distance.dataset.value = metres;
    distance.textContent = `${metres} m`;
    battery.dataset.value = String(run.current.battery);
    charge.style.width = `${run.current.battery * 100}%`;
  }

  function stopLoop(): void {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  /** Starts or stops the loop to match the pause; never runs two. */
  function sync(): void {
    stopLoop();
    const running = run !== null && !run.reported && !paused();
    // Nothing is left to control once the run is over, also after a pause.
    controls.enable(running && !run?.race.result);
    if (run) run.last_ms = null;
    if (running) frame = requestAnimationFrame(tick);
  }

  function settle(current: Run): void {
    if (current.settled || !current.race.result) return;
    current.settled = true;
    const { result } = current.race;
    const place = current.rivals ? placeOf(result, current.rivals.outcomes(result)) : null;
    onResult(current.trackId, result, place);
  }

  function end(): void {
    if (!run || run.reported) return;
    run.reported = true;
    stopLoop();
    controls.enable(false);
    clearCarData();
    run.effects.clear();
    run.race.quit();
    // The backdrop is drawn from this: after the end nothing burns.
    run.current = run.race.view();
    settle(run);
    onEnd();
  }

  function clearCarData(): void {
    delete stage.dataset.car;
    delete stage.dataset.across;
    delete stage.dataset.particles;
    delete stage.dataset.lost;
    delete stage.dataset.birds;
    delete stage.dataset.rivals;
    delete stage.dataset.seed;
  }

  function celebrate({ effects, course }: Run): void {
    const x_m = course.start_x_m + course.length_m;
    effects.celebrate(x_m, groundAt(course.ground, x_m) + FLAG_M);
  }

  /**
   * Steps the sim by the time one frame took; after a crash or a fall it only plays on. The computer
   * cars go on when the player's run is over.
   */
  function advance(current: Run, elapsed_s: number): void {
    const { race, rivals, effects } = current;
    const over = playsOn(race.result?.end);
    // After a finish or a stop the player's picture stays still.
    const still = race.result !== null && !over;
    if (still && !rivals) return;
    const next = frameSteps(current.carry_s, elapsed_s);
    for (let i = 0; i < next.steps; i++) {
      const moves = over || !race.result;
      if (!moves && !rivals) break;
      if (moves) {
        current.previous = current.current;
        const held = controls.read();
        if (over) race.coast();
        else race.step(held);
        current.current = race.view();
        // The brake beats the gas.
        effects.step(current.current, !over && held.gas && !held.brake);
        if (race.result?.end === 'finish') celebrate(current);
      }
      rivals?.step();
    }
    current.carry_s = next.carry_s;
    current.share = next.share;
    if (!over && race.result) {
      // The last view as it is, and nothing held from here on.
      current.previous = current.current;
      controls.enable(false);
    }
  }

  function tick(now_ms: number): void {
    frame = null;
    if (!run || run.reported) return;
    // No time has passed on the first frame, nor on the first after a pause.
    const elapsed_s = run.last_ms === null ? 0 : (now_ms - run.last_ms) / 1000;
    run.last_ms = now_ms;

    if (run.race.result) run.ended_s += elapsed_s;
    // First, so that what starts in this frame is drawn from its beginning.
    run.effects.age(elapsed_s);
    advance(run, elapsed_s);
    if (!run.settled) run.rivals?.think();
    settle(run);
    draw(stage.clientWidth, stage.clientHeight);
    if (run.ended_s >= LINGER_S - PHYSICS.step_s / 2) end();
    else frame = requestAnimationFrame(tick);
  }

  document.addEventListener('visibilitychange', sync);
  turnHint.addEventListener('change', sync);

  return {
    start(blueprint, declared, seed, computerCars) {
      // The one ride for the race, the drawing, the effects and the computer cars.
      const track = rideTrack(declared, seed);
      const race = createRace({ blueprint, track });
      const view = race.view();
      const seat = seatOf(view);
      const ground = groundToDraw(buildGround(track));
      const look = lookOf(track.id);
      run = {
        race,
        trackId: track.id,
        rivals: computerCars ? createComputerCars(track) : null,
        course: {
          ground,
          wall_height_m: track.wall_height_m,
          start_x_m: seat.x_m,
          length_m: track.length_m,
          look,
        },
        order: drawOrder(blueprint),
        effects: createEffects(view, ground, look.dust, () => calm.matches, gravityOf(track)),
        reach: reachOf(view),
        previous: view,
        current: view,
        share: 1,
        carry_s: 0,
        last_ms: null,
        height_m: seat.y_m,
        ended_s: 0,
        settled: false,
        reported: false,
      };
      stage.dataset.seed = String(seed);
      sync();
    },
    end,
    draw,
    close() {
      run = null;
      stopLoop();
      controls.enable(false);
      clearCarData();
    },
    releaseControls: controls.release,
  };
}
