// Judgement weights for the computer players, found by self-play (tools/tune.mjs).
// Each multiplies one part of the scoring rule; 1 means the hand-set starting value.
// Rerun the tuner after any major rule change.
// Retuned 2026-12-25 for 3 rounds per era, the 121-space map, new costs and points.
export const TUNED = {
  "toll": 0.74,
  "majority": 2.97,
  "leftover": 1.38,
  "produce": 1.06,
  "rival": 1.1,
  "tech": 1.26,
  "silver": 2.31,
  "build": 1.33,
  "route": 1.02,
  "spread": 1.12,
  "row": 0.74,
  "connect": 0.58,
  "techs": 0.93,
  "late": 1.21
};
