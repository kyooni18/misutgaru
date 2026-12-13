# Handoff: reading and responding

What the `reading` worker did not reach, and what the next owner needs.
Decision record and checks: `docs/redesign/reading.md`.

1. **Note detail reactions (Vue).** `MkReactionsViewer.reaction.vue` should
   match the native pill in `MkNote.reactions.mun`: accessible name
   "emoji count", `aria-pressed`, and a check glyph plus a 2px ring for the
   own reaction. Per the owner direction, prefer converting it to Mün over
   extending the Vue markup.
2. **Notifications list.** Not reworked. Apply the same type scale (body T1,
   name T2, meta T3 in `--ink`) and a named end-of-list state.
3. **`fetchOlder` error state** in the native timeline: an inline retry row
   at the bottom, in the same place as the end-of-history line.
4. **Tide-line host test.** `releaseHeld()` in
   `MkStreamingNotesTimeline.vue` is not exercised by a test; the integration
   test feeds `mark` directly. A test that releases a held queue twice would
   pin "mark moves only on release".
5. **Motion.** One request in `docs/redesign/MOTION_REQUESTS.md`
   (tide line arrival).
