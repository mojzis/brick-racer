/** Every tunable of the sim that is not part of a part or a track. */
export const PHYSICS = {
  /** Of a track that states none of its own. */
  gravity_m_s2: 10,
  step_s: 1 / 60,
  /** Most steps one drawn frame catches up; time beyond that is dropped. */
  maxStepsPerFrame: 6,
  velocityIterations: 20,
  positionIterations: 3,
  friction: { ground: 0.9, wheel: 1.2, body: 0.5 },
  suspension: { frequency_hz: 6, dampingRatio: 0.7 },
  /** Damping of a wheel that hangs on a spring; less throws a fast car off its wheels. */
  springDampingRatio: 1.2,
  /** Gap under the lowest point of a car when it spawns. */
  spawnClearance_m: 0.02,
  /** Tilt while a part is on the ground. */
  tiltTorque_nm: 20,
  /** Tilt while no part is. */
  airTiltTorque_nm: 120,
  /** Total over all wheels. */
  brakeTorque_nm: 150,
  /** Total drag on the wheels once the battery is empty, so a car comes to rest. */
  emptyDragTorque_nm: 15,
  /** Always drawn, so every run ends. */
  idleDrain_w: 10,
  /** An empty car slower than this for this long has stopped. */
  rest: { speed_m_s: 0.15, duration_s: 1 },
  /** An empty car that stays this close to one spot for this long has stopped, rocking or not. */
  stall: { distance_m: 0.5, duration_s: 5 },
  /** A harder hit than this (sum over one step) knocks a part off. */
  breakImpulse_ns: 70,
  /**
   * A bird that meets the car. It pushes with its mass times the speed at which the two meet, so a
   * slow car keeps its parts (`breakImpulse_ns`). Then it flies away, at `away_m_s`.
   */
  bird: { mass_kg: 7, radius_m: 0.4, away_m_s: { x: 3, y: 7 } },
  /** How much stronger a rocket that points up pushes: with less the first one lifts no car. */
  liftFactor: 2,
  /** On a track with gaps: a seat this far below its lowest ground has fallen in. */
  fallDepth_m: 6,
  /** So has a car with a part down in a gap that gets nowhere (`stall.distance_m`) for this long. */
  caught_s: 2,
  /** A seat this far behind the farthest point it reached has rolled back: hardly any car gets past that point again. */
  rollBack_m: 20,
  /** Guards against endless runs. */
  runCap_s: 400,
  /** Shorter airborne stretches don't count. */
  minAirtime_s: 0.2,
  /** The last turn of a flip may be this much short. */
  flipTolerance_rad: Math.PI / 4,
  /** The bot leaves tilt alone while the car is this close to level. */
  botDeadBand_rad: 0.1,
} as const;
