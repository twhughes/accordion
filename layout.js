// layout.js — the accordion's two button boards as plain tables: no DOM, no audio.
//
// The laptop keyboard is the button board. Its four staggered rows are close to an accordion's
// slanted rows, so a key's place on the laptop is its place on the board (KeyboardEvent.code:
// the physical key, whatever the keyboard language and whether Shift is down).
//
// Bass side — the Stradella layout. Columns run 1-Q-A-Z down the slant and go up by fifths
// to the right:
//
//     1 2 3 4 …   counter-bass   the note a major third above the column's root
//     Q W E R …   bass           the root
//     A S D F …   major chord    with Shift: seventh chord (root, 3rd, 7th — no 5th, as on the reeds)
//     Z X C V …   minor chord    with Shift: diminished chord (root, minor 3rd, 6th)
//
// At home C sits under R / F / V (the F key's bump marks the column, like the dimple on a real
// C button). A 120-bass board has 20 columns, B♭♭ to A♯; the laptop shows 12 and slides along.
// Bass notes sound in C2…B2 with the octave above; chord notes all sit in the one octave
// G3…F♯4, so a chord's inversion is whatever fits — the way an accordion's reed block does it.
//
// Treble side — the C-system of a chromatic button accordion. Along a row is a minor third;
// up and to the right is a semitone, up and to the left is a whole tone down. Z is C; the
// number row repeats the Z row, like rows 4 and 1 of a five-row instrument.

/** The laptop's four rows, top to bottom. */
export const ROWS = [
  ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"],
  ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight"],
  ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"],
  ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash"],
];

/** How far right of the number row each row starts, in key widths (a MacBook's stagger). */
export const ROW_SHIFT = [0, 0.5, 0.75, 1.25];

/** The most keys in a row. */
export const COLS = 12;

const CAPS = { Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'",
               Comma: ",", Period: ".", Slash: "/" };

/** What is printed on a key: "R", "4", ";". */
export function keyCap(code) {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return CAPS[code] || code;
}

/** code -> {row, col}. */
export const POSITION = new Map();
ROWS.forEach((codes, row) => codes.forEach((code, col) => POSITION.set(code, { row, col })));

const mod = (n, m) => ((n % m) + m) % m;

// ── bass side ──────────────────────────────────────────────────────────────
// A column is a place on the line of fifths: 0 = C, 1 = G, -1 = F, -3 = E♭ …

/** The ends of a 120-bass board on the line of fifths: B♭♭ … A♯. */
export const BASS_MIN = -9, BASS_MAX = 10;
/** Column 0 at home (E♭), which puts C under R / F / V. */
export const HOME = -3;

/** Keep the board's first column on a 120-bass board. */
export const clampFirst = (first) => Math.max(BASS_MIN, Math.min(BASS_MAX - (COLS - 1), Math.round(first)));

const LETTERS = "FCGDAEB";

/** A note name by its place on the line of fifths, spelled right: -3 → "E♭", 6 → "F♯". */
export function fifthName(f) {
  const i = f + 1;                                   // F is 0
  const sharps = Math.floor(i / 7);
  return LETTERS[mod(i, 7)] + (sharps > 0 ? "♯".repeat(sharps) : "♭".repeat(-sharps));
}

/** Pitch class (0 = C) of a place on the line of fifths. */
export const fifthPc = (f) => mod(f * 7, 12);

/** The lowest bass note (C2) and the lowest chord note (G3). */
export const BASS_LOW = 36, CHORD_LOW = 55;

/** The one MIDI note of pitch class pc inside the octave that starts at low. */
const within = (pc, low) => low + mod(pc - low, 12);

const CHORDS = {
  major: { steps: [0, 4, 7], suffix: "" },
  minor: { steps: [0, 3, 7], suffix: "m" },
  seventh: { steps: [0, 4, 10], suffix: "7" },
  dim: { steps: [0, 3, 9], suffix: "°" },
};

function bassButton(row, col, first, shift) {
  const f = first + col;
  if (row < 2) {                                     // a single bass note, doubled at the octave
    const at = row === 0 ? f + 4 : f;                // counter-bass: the major third
    const pc = fifthPc(at);
    const low = within(pc, BASS_LOW);
    return { label: fifthName(at), notes: [low, low + 12], pc, tone: "light", mark: row === 1 && f === 0 };
  }
  const kind = row === 2 ? (shift ? "seventh" : "major") : (shift ? "dim" : "minor");
  const root = fifthPc(f);
  const notes = CHORDS[kind].steps.map((s) => within(root + s, CHORD_LOW)).sort((a, b) => a - b);
  return { label: fifthName(f) + CHORDS[kind].suffix, notes, pc: root, tone: "dark", mark: false };
}

// ── treble side ────────────────────────────────────────────────────────────

/** Semitones from Z to the first key of each row (top to bottom). */
const TREBLE_ROW = [-6, -4, -2, 0];
const TREBLE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const NATURAL = new Set([0, 2, 4, 5, 7, 9, 11]);

/** The treble side moves one octave down or up (F♯2 … F7 in all). */
export const clampOctave = (octave) => Math.max(-1, Math.min(1, Math.round(octave)));

function trebleButton(row, col, octave) {
  const note = 60 + 12 * octave + TREBLE_ROW[row] + 3 * col;
  const pc = mod(note, 12);
  return { label: TREBLE_NAMES[pc], notes: [note], pc, tone: NATURAL.has(pc) ? "light" : "dark", mark: pc === 0 };
}

// ── the board ──────────────────────────────────────────────────────────────

/**
 * The button under a key, or null where the row has no key.
 *   side: "bass" | "treble"; row 0..3 (top to bottom); col 0..11
 *   state: {first, octave, shift} — the bass board's first column, the treble octave, Shift held
 * Returns {label, notes: [midi], pc: the pitch class its colour comes from,
 *          tone: "light" | "dark" (the button's finish), mark: the C marker}.
 */
export function buttonAt(side, row, col, { first = HOME, octave = 0, shift = false } = {}) {
  if (!ROWS[row] || col < 0 || col >= ROWS[row].length) return null;
  return side === "treble" ? trebleButton(row, col, octave) : bassButton(row, col, first, shift);
}

/** What each row is, top to bottom ("" where a name would say nothing). */
export function rowNames(side, shift = false) {
  if (side === "treble") return ["Repeats the bottom row", "", "", ""];
  return ["Counter-bass", "Bass", shift ? "Seventh chord" : "Major chord", shift ? "Diminished chord" : "Minor chord"];
}
