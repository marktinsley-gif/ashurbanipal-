// Judgement weights for the computer players, found by self-play (tools/tune.mjs).
// Each multiplies one part of the scoring rule; 1 means the hand-set starting value.
// Rerun the tuner after any major rule change.
export const TUNED = {
  "toll": 1.5,
  "majority": 2.89,
  "leftover": 0.92,
  "produce": 1.06,
  "rival": 1.72,
  "tech": 1.06,
  "silver": 3.16,
  "build": 1.52,
  "route": 1.22,
  "spread": 1.12,
  "row": 0.89,
  "connect": 0.58,
  "techs": 0.61,
  "late": 0.7,
  "leanB": 0.9,
  "leanD": 0.57
};
