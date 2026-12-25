// Judgement weights for the computer players, found by self-play (tools/tune.mjs).
// Each multiplies one part of the scoring rule; 1 means the hand-set starting value.
// Rerun the tuner after any major rule change.
// Retuned 2026-12-25 for the 92-space map and the new building points.
export const TUNED = {
  "toll": 0.74,
  "majority": 2.97,
  "leftover": 1.38,
  "produce": 1.06,
  "rival": 0.89,
  "tech": 0.92,
  "silver": 2.31,
  "build": 0.91,
  "route": 1.55,
  "spread": 1.12,
  "row": 0.89,
  "connect": 0.58,
  "techs": 0.57,
  "late": 1.05,
  "leanB": 0.9
};
