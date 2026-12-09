// layout.check.mjs — node check of the accordion's button tables (tests/test_accordion_ui.py runs it).
//   node layout.check.mjs   → prints "ok", or throws at the first wrong button.

import assert from "node:assert/strict";
import { BASS_MAX, BASS_MIN, COLS, HOME, POSITION, ROWS, buttonAt, clampFirst, clampOctave,
         fifthName, keyCap, rowNames } from "./layout.js";

const at = (side, code, state) => {
  const { row, col } = POSITION.get(code);
  return buttonAt(side, row, col, state);
};
const pcs = (b) => [...new Set(b.notes.map((n) => n % 12))].sort((x, y) => x - y);

// ── bass side: the C column is 4 / R / F / V ─────────────────────────────────
assert.deepEqual(at("bass", "KeyR").notes, [36, 48], "R is the C bass, doubled at the octave");
assert.equal(at("bass", "KeyR").label, "C");
assert.equal(at("bass", "KeyR").mark, true, "the C bass carries the marker");
assert.equal(at("bass", "Digit4").label, "E", "the counter-bass is the major third");
assert.deepEqual(at("bass", "Digit4").notes, [40, 52]);
assert.equal(at("bass", "KeyF").label, "C");
assert.deepEqual(pcs(at("bass", "KeyF")), [0, 4, 7], "F is C major");
assert.deepEqual(pcs(at("bass", "KeyV")), [0, 3, 7], "V is C minor");
assert.equal(at("bass", "KeyV").label, "Cm");
assert.deepEqual(pcs(at("bass", "KeyF", { shift: true })), [0, 4, 10], "Shift+F is C7 without its fifth");
assert.equal(at("bass", "KeyF", { shift: true }).label, "C7");
assert.deepEqual(pcs(at("bass", "KeyV", { shift: true })), [0, 3, 9], "Shift+V is C diminished");
assert.equal(at("bass", "KeyV", { shift: true }).label, "C°");

// columns go up by fifths
assert.deepEqual(ROWS[1].map((code) => at("bass", code).label),
  ["E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯", "G♯"]);
assert.deepEqual(ROWS[3].map((code) => at("bass", code).label),
  ["E♭m", "B♭m", "Fm", "Cm", "Gm", "Dm", "Am", "Em", "Bm", "F♯m"]);

// every chord sits in the one octave G3…F♯4; every bass note in C2…B3
for (const first of [BASS_MIN, HOME, clampFirst(99)]) {
  for (const shift of [false, true]) {
    ROWS.forEach((codes, row) => codes.forEach((code, col) => {
      const b = buttonAt("bass", row, col, { first, shift });
      assert.ok(b.label, `${code} has a name`);
      const [lo, hi] = row < 2 ? [36, 59] : [55, 66];
      for (const n of b.notes) assert.ok(n >= lo && n <= hi, `${code} plays ${n}, outside ${lo}…${hi}`);
      assert.equal(b.notes.length, row < 2 ? 2 : 3);
    }));
  }
}

// the board slides along a 120-bass board and stops at its ends
assert.equal(clampFirst(-99), BASS_MIN);
assert.equal(clampFirst(99), BASS_MAX - (COLS - 1));
assert.equal(at("bass", "KeyQ", { first: BASS_MIN }).label, "B♭♭");
assert.equal(at("bass", "BracketRight", { first: clampFirst(99) }).label, "A♯");
assert.equal(fifthName(14), "C♯♯", "the third above A♯ is spelled as a third");

// short rows have no key past their end
assert.equal(buttonAt("bass", 2, 11), null);
assert.equal(buttonAt("bass", 3, 10), null);
assert.equal(buttonAt("bass", 4, 0), null);

// ── treble side: the C-system ────────────────────────────────────────────────
const t = (code, state) => at("treble", code, state).notes[0];
assert.equal(t("KeyZ"), 60, "Z is middle C");
assert.equal(t("KeyX") - t("KeyZ"), 3, "along a row is a minor third");
assert.equal(t("KeyS") - t("KeyZ"), 1, "up and to the right is a semitone");
assert.equal(t("KeyA") - t("KeyZ"), -2, "up and to the left is a whole tone down");
assert.equal(t("KeyE") - t("KeyS"), 1);
assert.equal(t("Digit4") - t("KeyE"), 1);
assert.equal(t("Digit4"), t("KeyX"), "the number row repeats the bottom row");
assert.equal(t("Digit3"), t("KeyZ"));
assert.deepEqual(["KeyZ", "KeyS", "KeyE", "KeyX", "KeyD", "KeyR"].map((c) => at("treble", c).label),
  ["C", "C♯", "D", "E♭", "E", "F"], "the chromatic scale climbs three keys, then starts again one key right");
assert.equal(at("treble", "KeyZ").tone, "light");
assert.equal(at("treble", "KeyS").tone, "dark", "sharps and flats are the dark buttons");
assert.equal(t("KeyZ", { octave: 1 }), 72);
assert.equal(clampOctave(9), 1);
assert.equal(clampOctave(-9), -1);
for (const octave of [-1, 1]) {
  ROWS.forEach((codes, row) => codes.forEach((code, col) => {
    const n = buttonAt("treble", row, col, { octave }).notes[0];
    assert.ok(n >= 36 && n <= 101, `${code} at octave ${octave} is note ${n}, off the piano strip`);
  }));
}

// ── the rest ─────────────────────────────────────────────────────────────────
assert.equal(keyCap("KeyR"), "R");
assert.equal(keyCap("Digit4"), "4");
assert.equal(keyCap("Semicolon"), ";");
assert.equal(POSITION.size, 45);
assert.equal(rowNames("bass")[2], "Major chord");
assert.equal(rowNames("bass", true)[2], "Seventh chord");
assert.equal(rowNames("bass", true)[3], "Diminished chord");

console.log("ok");
