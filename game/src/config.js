// Neon Coastline 2 — Night Flight: every tuning number for the sortie in one place.
// Distances are metres, altitude is metres above the sea, speed is knots on the HUD.

export const MISSION = {
  totalRings: 12,          // neon rings to thread before the runway opens
  goldEvery: 4,            // every 4th ring is a gold boost ring
  hull: 3,                 // hits the airframe can take
  comboMax: 8,             // combo multiplier cap for chained rings
  ringRadius: 30,          // metres; gold rings are a little tighter
  goldRadius: 26,
  firstRingAt: 620,        // metres from take-off to ring 1
  ringSpacing: 640,        // metres between rings, shrinking as you progress
  ringSpacingShrink: 16,   // metres shaved off the spacing per ring cleared
  runwayLength: 950,       // metres of final approach once the rings are done
};

export const FLIGHT = {
  startAltitude: 320,
  minAltitude: 45,
  maxAltitude: 720,
  startThrottle: 0.55,
  idleSpeedKt: 85,         // knots at zero throttle
  fullSpeedKt: 285,        // knots at full throttle
  boostSpeedKt: 85,        // extra knots while a gold boost burns
  boostSeconds: 2.4,
  bankRate: 2.6,           // how fast the wings roll toward the stick
  maxBank: 0.85,           // radians of bank at full stick
  turnRateDeg: 26,         // heading change per second at full bank
  climbRate: 95,           // metres per second at full pitch stick
  lateralRate: 130,        // metres per second of sideways drift at full bank
  corridorHalfWidth: 420,  // soft walls either side of the coast course
};

export const FUEL = {
  capacity: 100,
  idleBurnPerSecond: 0.7, // plus throttleBurn * throttle
  throttleBurn: 1.5,
  goldRefuel: 16,          // a gold ring tops the tank up as well as boosting
  lowWarning: 25,
};

export const SCORE = {
  ring: 100,
  goldRing: 250,
  nearMiss: 25,            // slipping past a tower or balloon close aboard
  landingBase: 600,
  landingTimePenalty: 4,   // points per second of sortie time
  hullBonus: 150,          // per hull point left at touchdown
  fuelBonus: 3,            // per percent of fuel left at touchdown
};

export const COLORS = {
  skyTop: '#04061c', skyMid: '#141a4d', skyGlow: '#3b1d5e',
  sea: '#07273f', seaLight: '#082e4b', shore: '#2de2e6',
  land: '#101736', landLight: '#131d42',
  neonPink: '#ff2e88', neonCyan: '#2de2e6', neonGold: '#ffe95e',
  neonGreen: '#3dff8e', neonViolet: '#9b5cff',
  ink: '#eaf6ff', dim: '#9fc6e8',
};
