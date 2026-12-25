// Judgement weights for the computer players, found by self-play (tools/tune.mjs).
// Each multiplies one part of the scoring rule; 1 means the hand-set starting value.
// Rerun the tuner after any major rule change.
export const TUNED = {
  "toll": 0.6,
  "majority": 1.75,
  "leftover": 0.88,
  "produce": 0.93,
  "rival": 1.1,
  "tech": 1.26,
  "silver": 1.47,
  "build": 1.46,
  "route": 1.45,
  "spread": 1.12,
  "row": 0.83,
  "connect": 0.58
};
