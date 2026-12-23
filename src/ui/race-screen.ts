/** The race: the fixed-step loop, the camera, the HUD and the controls. */
import { PHYSICS } from '../data/physics';
import { MEADOW } from '../data/tracks';
import { frameSteps } from '../game/fixed-step';
import { cameraAt, followHeight, toScreen } from '../render/camera';
import { drawRace, type Course } from '../render/draw-race';
import type { Blueprint } from '../sim/geometry';
import { createRace, type PartView, type Race, type RaceView, type SimResult } from '../sim/race';
import { buildGround } from '../sim/terrain';
import { element } from './dom';
import { createRaceControls } from './race-controls';

/** The crash or the finish stays on screen this long. */
const LINGER_S = 1;

export interface RaceScreen {
  start(blueprint: Blueprint): void;
  /** Ends the run now, or skips the wait if it has ended by itself. */
  end(): void;
  draw(width: number, height: number): void;
  /** Forgets the race; the last frame can no longer be drawn. */
  close(): void;
  releaseControls(): void;
}

interface Run {
  race: Race;
  course: Course;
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

const seatOf = (view: RaceView): PartView => view.parts.find((p) => p.id === 'seat')!;
const between = (a: number, b: number, share: number) => a + (b - a) * share;

function interpolate(previous: RaceView, current: RaceView, share: number): RaceView {
  return {
    ...current,
    parts: current.parts.map((part, i) => {
      const from = previous.parts[i]!;
      return {
        ...part,
        x_m: between(from.x_m, part.x_m, share),
        y_m: between(from.y_m, part.y_m, share),
        angle_rad: between(from.angle_rad, part.angle_rad, share),
      };
    }),
  };
}

export function createRaceScreen(
  stage: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  /** Once per run, in the frame the result appears. */
  onResult: (trackId: string, result: SimResult) => void,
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
    run.height_m = followHeight(run.height_m, seat.y_m);
    const camera = cameraAt(seat.x_m, run.height_m, width, height);
    drawRace(ctx, width, height, camera, run.course, view);
    controls.showRocket(run.current.rocket);
    // Behind the results the frame is only a backdrop.
    if (!run.reported) {
      const at = toScreen(camera, seat.x_m, seat.y_m);
      stage.dataset.car = `${at.x.toFixed(1)},${at.y.toFixed(1)}`;
      stage.dataset.lost = JSON.stringify(
        view.parts
          .filter((p) => !p.attached)
          .map((p) => ({ index: p.index, ...toScreen(camera, p.x_m, p.y_m) })),
      );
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
    onResult(MEADOW.id, current.race.result);
  }

  function end(): void {
    if (!run || run.reported) return;
    run.reported = true;
    stopLoop();
    controls.enable(false);
    clearCarData();
    run.race.quit();
    // The backdrop is drawn from this: after the end nothing burns.
    run.current = run.race.view();
    settle(run);
    onEnd();
  }

  function clearCarData(): void {
    delete stage.dataset.car;
    delete stage.dataset.lost;
  }

  /** Steps the sim by the time one frame took; after a crash it only plays on. */
  function advance(current: Run, elapsed_s: number): void {
    const { race } = current;
    const crashed = race.result?.end === 'head';
    // After a finish or a stop the picture stays still.
    if (race.result && !crashed) return;
    const next = frameSteps(current.carry_s, elapsed_s);
    for (let i = 0; i < next.steps && (crashed || !race.result); i++) {
      current.previous = current.current;
      if (crashed) race.coast();
      else race.step(controls.read());
      current.current = race.view();
    }
    current.carry_s = next.carry_s;
    current.share = next.share;
    if (!crashed && race.result) {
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
    advance(run, elapsed_s);
    settle(run);
    draw(stage.clientWidth, stage.clientHeight);
    if (run.ended_s >= LINGER_S - PHYSICS.step_s / 2) end();
    else frame = requestAnimationFrame(tick);
  }

  document.addEventListener('visibilitychange', sync);
  turnHint.addEventListener('change', sync);

  return {
    start(blueprint) {
      const race = createRace({ blueprint, track: MEADOW });
      const view = race.view();
      const seat = seatOf(view);
      run = {
        race,
        course: {
          ground: buildGround(MEADOW),
          wall_height_m: MEADOW.wall_height_m,
          start_x_m: seat.x_m,
          length_m: MEADOW.length_m,
        },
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
