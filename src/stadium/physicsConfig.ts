/**
 * Centralized Rocket League-inspired heavy vehicular soccer physics configuration.
 * Tuned for exact metric arena dimensions (1 m = 100 uu) with 4x sub-stepping.
 */
export const PHYSICS_CONFIG = {
  // 1. Sub-stepping & Anti-Tunneling
  subSteps: 4,
  maxFrameDt: 0.05,

  // 2. Gravity & Surface Glue (Controlled flight & crisp aerial ball control)
  carGravity: -24.5,
  airCarGravity: -15.8, // Realistic predictable aerial fall arc matching ball reads without rocketing to the ceiling
  airBoostAntiGravity: 0.35, // Minimal upward assist so boost pushes cleanly where the car nose is aimed
  ballGravity: -10.5,
  ballWallGravityScale: 0.90, // Strong natural gravity even near arena walls & ceiling (zero wall clinging)
  groundGlueForce: -42.0,

  // 3. Heavy Ground Handling, Low Center of Mass & Zero-Bounce Landing
  centerOfMassYOffset: -0.14, // Low Center of Mass below chassis on ground to prevent turn/landing tip-over
  engineAccel: 24.5,
  reverseAccel: 18.5,
  brakeDecel: 46.0,
  boostAccel: 27.0,
  aerialBoostAccel: 20.5, // Controlled aerial thrust without rocketing past the ball
  nonBoostMaxSpeed: 15.0,
  maxReverseSpeed: 9.8,
  supersonicMaxSpeed: 22.2,
  supersonicThreshold: 19.5,
  supersonicExitThreshold: 18.0,
  supersonicHoldTime: 0.5, // Seconds in supersonic required for Demolition
  rollingDrag: 4.0, // Smooth planted rolling drag when throttle is released
  bounceRestitution: 0.0, // Zero physics bounce on car landing
  landingVisualDip: 0.16, // Downward visual suspension dip on landing

  // 4. Collisions, Ball Authority, Bumps & Demolitions
  ballCarMomentumRetain: 0.95, // Car keeps ~95% momentum when striking the ball
  bumpForce: 11.5,
  bumpUpwardImpulse: 2.2,
  bumpAttackerRetain: 0.88,
  demoForwardDot: 0.65,

  // 5. Octane Baseline Hitbox Half-Extents (meters, unified 1.70x car scale)
  carHalfHeight: 0.3260,
  carHalfWidth: 0.7228,
  carHalfLength: 1.0030,

  // 6. Jump (~1.6m single / ~3.0m double), Smooth AngularVelocity Air Control & Gentle Stabilization
  jumpImpulse: 5.55,
  holdJumpForce: 7.35,
  holdJumpDuration: 0.17,
  doubleJumpImpulse: 5.15,
  dodgeImpulse: 14.4,
  dodgeLiftVel: 0.0,
  dodgeFloorPopVel: 2.55, // Crisp vertical pop when dodging close to turf so bumpers never snag
  dodgeHangDuration: 0.16, // Clamp downward velocity for 0.16s during directional dodge
  dodgeWindow: 1.45,
  flipDuration: 0.54,
  airPitchSpeed: 3.5,
  airYawSpeed: 3.2,
  airRollSpeed: 4.8,
  airAngularResponse: 14.5,
  airAngularDamping: 5.6,
  autoLevelTorque: 2.4, // Subtle landing stabilization near ground without fighting mid-air nose aim
  autoFlipDuration: 0.28, // 180-deg turtle auto-flip duration on jump press when upside-down
  turtleFlipTorque: 12.5,
} as const;

export type PhysicsConfig = typeof PHYSICS_CONFIG;
