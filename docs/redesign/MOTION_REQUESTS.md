# Motion requests from redesign workers

Append only. Each entry names the surface, the static state that already
carries the meaning, and the motion wanted. The animation owner decides the
preset; workers add no durations, easings, springs or keyframes.

## reading — tide line arrival (2026-12-14)

- Surface: `TideLine` in `packages/frontend/src/components/MkTimeline.mun`,
  rendered above the note that was on top when held notes were released.
- Static state: a full-ink 2px rule with a label ("ここより上は新着 N件"),
  `role="separator"` with the same name. It works with motion off.
- Wanted: when the line first appears (or moves on a later release), a
  short reveal of the rule from the margin axis outward, using an existing
  `motion(settings, kind)` preset; none under reduced motion.
