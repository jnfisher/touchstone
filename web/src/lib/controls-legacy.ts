/**
 * Files excused from `controls.test.ts` for writing their own controls (a raw `<input>`, `<select>`,
 * `<textarea>` or `<button>`, or a hand-written control class). The overhaul moved every one onto
 * `$lib/components/ui`, and `a11y.test.ts` keeps the list empty: a new control is built from the shared ones.
 */
export const LEGACY_CONTROL_FILES: readonly string[] = [];
