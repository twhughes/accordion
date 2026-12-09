// accordion.js — the accordion page.
//
// The laptop keys are the button board (./layout.js: Stradella bass, or the C-system treble
// buttons), a MIDI keyboard is the right hand, and both sound through this page's own S-1 twin:
// a browser model of the Roland S-1 synthesizer (github.com/twhughes/s1-twin), imported here
// and never edited.
//
//   laptop keys  ── KeyboardEvent.code ──┐
//   pointer on a button ─────────────────┼─ press(id, notes) / release(id) ── twin.noteOn / noteOff
//   MIDI keyboard ── ./midi.js ──────────┘        (a note sounds while anything holds it)
//
// An accordion has no key velocity (the bellows set the loudness) and neither has the S-1, so
// every note plays at one level. Two buttons that share a note share its reed: the note starts
// with the first and stops with the last (counts below).

import { createTwin } from "./twin/audio.js";
import { css, rgbOf } from "./colors.js";
import { HOME, POSITION, ROWS, ROW_SHIFT, buttonAt, clampFirst, clampOctave, keyCap, rowNames } from "./layout.js";
import { openMidi } from "./midi.js";

/** Notes at once: bass (2) + chord (3) + a right hand, with room for release tails. */
const VOICES = 16;

// ── the reed sound, in the S-1's own CC numbers (0..127) ───────────────────────────────────
// What every register shares: one voice per key, an organ-shaped envelope that speaks in about
// 15 ms and stops in about 80 ms, no filter sweep, a small room. The twin's curves are
// uncalibrated, so the times are approximate.
const REED = {
  80: 2,     // Polyphony: Poly
  14: 2,     // Range: the keys as played
  23: 0,     // Noise: off
  24: 0,     // Envelope to cutoff: off (a reed does not sweep)
  25: 0,     // LFO to cutoff: off
  13: 0,     // Vibrato: off
  28: 1,     // Volume shape: the envelope
  73: 45,    // Attack: about 15 ms
  75: 64,    // Decay: unused at full sustain
  30: 127,   // Sustain: full, the note holds while the button is down
  72: 52,    // Release: about 80 ms
  26: 80,    // Key follow: high notes stay bright
  71: 14,    // Resonance: a touch
  91: 20,    // Reverb level: a small room
  89: 60,    // Reverb time
  92: 0,     // Delay: off
  31: 0,     // Glide: off
  65: 0,
};

/** Register switches: reed sets on an accordion, oscillator mixes here. dots = the engraved symbol.
 *  The levels are set so the three are about as loud as each other with ten notes held. */
const REGISTERS = [
  { id: "clarinet", name: "Clarinet", dots: [0, 1, 0],
    patch: { 19: 38, 20: 0, 21: 0, 15: 0, 74: 92, 93: 0 } },      // one reed: a hollow square
  { id: "musette", name: "Musette", dots: [0, 3, 0],
    patch: { 19: 35, 20: 55, 21: 0, 15: 70, 74: 100, 93: 3 } },   // detuned reeds: saw + thin pulse, a 3 Hz beat
  { id: "master", name: "Master", dots: [1, 3, 1],
    patch: { 19: 34, 20: 46, 21: 22, 15: 50, 74: 106, 93: 2 } },  // every reed: adds the octave below
];

const state = { side: "bass", first: HOME, octave: 0, shift: false, register: "musette" };

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const SVG_NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
/** Dark or light ink, whichever reads on this colour. */
const ink = ([r, g, b]) => ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.5 ? "#17060a" : "#fff7e6");

// ── sound ──────────────────────────────────────────────────────────────────────────────────
const AC = window.AudioContext || window.webkitAudioContext;
const ac = new AC({ latencyHint: "interactive" });
const out = ac.createGain();
out.gain.value = 0.8;
out.connect(ac.destination);
let twin = null;
let broken = "";

const patchOf = (id) => ({ ...REED, ...REGISTERS.find((r) => r.id === id).patch });
// The browser holds audio back until a click or a key press on the page.
const wake = () => { if (ac.state !== "running") ac.resume().catch(() => {}); };
ac.onstatechange = () => paintLine();

createTwin({ curves: "bundled", context: ac, voices: VOICES, destination: out }).then((made) => {
  twin = made;
  twin.setAll(patchOf(state.register));
  for (const note of counts.keys()) twin.noteOn(note, 100);     // keys pressed while it loaded
}).catch((e) => {
  console.error("accordion: the S-1 twin did not start", e);
  broken = "The sound engine did not start. Reload the page.";
  paintLine();
});

// ── the first lesson: bass, chord, bass, chord ─────────────────────────────────────────────
// A visitor who never held an accordion gets one line and one lit button at a time: R F T F is a
// bass, its major chord, the bass a fifth up, the chord again — wherever the board has slid to.
// Playing it through once ends the lesson for good in this browser.
const LESSON = ["KeyR", "KeyF", "KeyT", "KeyF"];
const LEARNED = "accordion.lesson";
let step = 0;
try { if (localStorage.getItem(LEARNED)) step = LESSON.length; } catch { /* no storage: teach again */ }

function lessonStep(code) {
  if (step >= LESSON.length || state.side !== "bass" || code !== LESSON[step]) return;
  step++;
  if (step === LESSON.length) { try { localStorage.setItem(LEARNED, "1"); } catch { /* this visit only */ } }
  paintLine();
}

/** The one line over the board: what broke, the lesson, or how to start the sound. */
function paintLine() {
  const el = $("wake");
  const teach = !broken && step < LESSON.length && state.side === "bass";
  if (teach) {
    const caps = LESSON.map((code, i) => h("kbd", i < step ? "done" : i === step ? "now" : "", keyCap(code)));
    el.replaceChildren("Play ", ...caps, " and repeat: bass, chord, bass, chord");
  } else {
    el.replaceChildren(broken || "Press any key to start the sound");
  }
  el.hidden = !broken && !teach && ac.state === "running";
  for (const [code, { el: btn }] of buttons) btn.classList.toggle("next", teach && code === LESSON[step]);
}

// ── what is held ───────────────────────────────────────────────────────────────────────────
const sources = new Map();   // id ("key:KeyF", "ptr:1", "midi:60") -> {notes, code}
const counts = new Map();    // midi note -> how many sources hold it

function press(id, notes, code = null) {
  if (sources.has(id)) return;
  sources.set(id, { notes, code });
  if (code) lessonStep(code);
  for (const note of notes) {
    const n = counts.get(note) || 0;
    counts.set(note, n + 1);
    if (!n && twin) twin.noteOn(note, 100);
  }
  paintHeld();
}

function release(id) {
  const src = sources.get(id);
  if (!src) return;
  sources.delete(id);
  for (const note of src.notes) {
    const n = (counts.get(note) || 1) - 1;
    if (n > 0) counts.set(note, n);
    else { counts.delete(note); if (twin) twin.noteOff(note); }
  }
  paintHeld();
}

function releaseAll(prefix = "") {
  for (const id of [...sources.keys()]) if (id.startsWith(prefix)) release(id);
}

// ── the button board ───────────────────────────────────────────────────────────────────────
const buttons = new Map();   // code -> {el, name}
const rowLabels = [];

function buildBoard() {
  const rows = ROWS.map((codes, row) => {
    const line = h("div", "row");
    const label = h("span", "row-name");
    rowLabels.push(label);
    const keys = h("div", "row-keys");
    keys.style.setProperty("--shift", ROW_SHIFT[row]);
    for (const code of codes) {
      const el = h("button", "btn");
      el.type = "button";
      el.tabIndex = -1;                       // the laptop keys play it; Tab switches sides
      el.dataset.code = code;
      const name = h("span", "name");
      el.append(name, h("span", "cap", keyCap(code)));
      const slot = h("div", "slot");
      slot.append(el);
      keys.append(slot);
      buttons.set(code, { el, name });
    }
    line.append(label, keys);
    return line;
  });
  $("board").replaceChildren(...rows);
}

function paintBoard() {
  const names = rowNames(state.side, state.shift);
  rowLabels.forEach((el, i) => { el.textContent = names[i]; });
  for (const [code, { el, name }] of buttons) {
    const { row, col } = POSITION.get(code);
    const b = buttonAt(state.side, row, col, state);
    name.textContent = b.label;
    el.classList.toggle("light", b.tone === "light");
    el.classList.toggle("dark", b.tone === "dark");
    el.classList.toggle("mark", b.mark);
    el.classList.toggle("long", b.label.length > 3);
    el.setAttribute("aria-label", `${b.label}, key ${keyCap(code)}`);
    const rgb = rgbOf(b.pc);
    el.style.setProperty("--ring", css(rgb, 0.9));
    el.style.setProperty("--tone", css(rgb, 1));
    el.style.setProperty("--tone-ink", ink(rgb));
  }
}

// ── the piano strip: every note sounding now, in its own colour ────────────────────────────
const LOW = 36, HIGH = 101;                   // C2 … F7: both sides at every octave shift
const WHITE = new Set([0, 2, 4, 5, 7, 9, 11]);
const KEY_W = 20, KEY_H = 58, BLACK_W = 12, BLACK_H = 36;
const REST = { white: "#b5aa97", black: "#161012" };
const pianoKeys = new Map();                  // midi -> {rect, black}

function buildPiano() {
  const whites = [];
  for (let n = LOW; n <= HIGH; n++) if (WHITE.has(n % 12)) whites.push(n);
  const index = new Map(whites.map((n, i) => [n, i]));
  const svg = s("svg", { viewBox: `0 0 ${whites.length * KEY_W} ${KEY_H}`, role: "img" });
  for (const n of whites) {
    const x = index.get(n) * KEY_W;
    const rect = s("rect", { x: x + 0.5, y: 0, width: KEY_W - 1, height: KEY_H, rx: 2, fill: REST.white });
    svg.append(rect);
    pianoKeys.set(n, { rect, black: false });
    if (n % 12 === 0) {
      const label = s("text", { x: x + KEY_W / 2, y: KEY_H - 4, "text-anchor": "middle", "font-size": 7,
                                fill: "#3a2d2a", "pointer-events": "none" });
      label.textContent = `C${n / 12 - 1}`;
      svg.append(label);
    }
  }
  for (let n = LOW; n <= HIGH; n++) {          // blacks last: they sit over the whites
    if (WHITE.has(n % 12) || !index.has(n - 1) || !index.has(n + 1)) continue;
    const x = (index.get(n - 1) + 1) * KEY_W - BLACK_W / 2;
    const rect = s("rect", { x, y: 0, width: BLACK_W, height: BLACK_H, rx: 1.5, fill: REST.black });
    svg.append(rect);
    pianoKeys.set(n, { rect, black: true });
  }
  $("keys").replaceChildren(svg);
}

function paintHeld() {
  const down = new Set();
  for (const { code } of sources.values()) if (code) down.add(code);
  for (const [code, { el }] of buttons) el.classList.toggle("down", down.has(code));
  for (const [n, { rect, black }] of pianoKeys) {
    rect.setAttribute("fill", counts.has(n) ? css(rgbOf(n % 12), 1) : (black ? REST.black : REST.white));
  }
}

// ── register switches ──────────────────────────────────────────────────────────────────────
/** The symbol engraved on a register switch: a circle in three bands, one dot per reed. */
function registerGlyph(dots) {
  const svg = s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
  svg.append(s("circle", { cx: 12, cy: 12, r: 10.5, fill: "none", stroke: "currentColor", "stroke-width": 1.4 }));
  for (const y of [8.3, 15.7]) {
    const half = Math.sqrt(10.5 * 10.5 - (y - 12) * (y - 12));
    svg.append(s("line", { x1: 12 - half, x2: 12 + half, y1: y, y2: y, stroke: "currentColor", "stroke-width": 1.2 }));
  }
  [4.9, 12, 19.1].forEach((y, band) => {
    const n = dots[band];
    for (let i = 0; i < n; i++) svg.append(s("circle", { cx: 12 + (i - (n - 1) / 2) * 4.6, cy: y, r: 1.7, fill: "currentColor" }));
  });
  return svg;
}

function buildRegisters() {
  $("registers").replaceChildren(...REGISTERS.map((reg) => {
    const b = h("button");
    b.type = "button";
    b.dataset.register = reg.id;
    b.append(registerGlyph(reg.dots), reg.name);
    b.onclick = () => { setRegister(reg.id); b.blur(); };
    return b;
  }));
}

function setRegister(id) {
  state.register = id;
  if (twin) twin.setAll(patchOf(id));
  paintChrome();
}

// ── sides, sliding, the hint bar ───────────────────────────────────────────────────────────
function paintChrome() {
  $("side-bass").setAttribute("aria-pressed", String(state.side === "bass"));
  $("side-treble").setAttribute("aria-pressed", String(state.side === "treble"));
  for (const b of $("registers").children) b.setAttribute("aria-pressed", String(b.dataset.register === state.register));
  window.KeyHint.set(state.side === "bass"
    ? [{ key: "Shift", label: "7th and dim chords" }, { key: "← →", label: "slide the board" }, { key: "Tab", label: "treble buttons" }]
    : [{ key: "← →", label: "octave" }, { key: "Tab", label: "bass buttons" }]);
}

function setSide(side) {
  if (state.side === side) return;
  state.side = side;
  paintBoard();
  paintChrome();
  paintLine();
}

function slide(by) {
  if (state.side === "bass") state.first = clampFirst(state.first + by);
  else state.octave = clampOctave(state.octave + by);
  paintBoard();
}

function setShift(on) {
  if (state.shift === on) return;
  state.shift = on;
  paintBoard();
}

$("side-bass").onclick = (ev) => { setSide("bass"); ev.currentTarget.blur(); };
$("side-treble").onclick = (ev) => { setSide("treble"); ev.currentTarget.blur(); };

// ── laptop keys ────────────────────────────────────────────────────────────────────────────
const isShift = (code) => code === "ShiftLeft" || code === "ShiftRight";

window.addEventListener("keydown", (ev) => {
  wake();
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;         // the browser's own shortcuts
  if (isShift(ev.code)) { setShift(true); return; }
  if (ev.code === "Tab") {
    ev.preventDefault();
    if (!ev.repeat) setSide(state.side === "bass" ? "treble" : "bass");
    return;
  }
  if (ev.code === "ArrowLeft" || ev.code === "ArrowRight") {
    ev.preventDefault();
    slide(ev.code === "ArrowRight" ? 1 : -1);
    return;
  }
  const pos = POSITION.get(ev.code);
  if (!pos) return;
  ev.preventDefault();
  if (ev.repeat) return;
  const b = buttonAt(state.side, pos.row, pos.col, { ...state, shift: ev.shiftKey });
  press(`key:${ev.code}`, b.notes, ev.code);
});

window.addEventListener("keyup", (ev) => {
  if (isShift(ev.code)) { setShift(ev.shiftKey); return; }   // the other Shift may still be down
  release(`key:${ev.code}`);
});

// A lost key-up (⌘-Tab away, a click in another window) must not leave a note sounding.
window.addEventListener("blur", () => { releaseAll("key:"); releaseAll("ptr:"); setShift(false); });

// ── pointer on a button ────────────────────────────────────────────────────────────────────
$("board").addEventListener("pointerdown", (ev) => {
  const el = ev.target.closest(".btn");
  if (!el) return;
  ev.preventDefault();
  wake();
  const { row, col } = POSITION.get(el.dataset.code);
  const b = buttonAt(state.side, row, col, { ...state, shift: ev.shiftKey });
  press(`ptr:${ev.pointerId}`, b.notes, el.dataset.code);
});
for (const type of ["pointerup", "pointercancel"]) {
  window.addEventListener(type, (ev) => release(`ptr:${ev.pointerId}`));
}
window.addEventListener("pointerdown", wake, { passive: true });

// ── the right hand: a MIDI keyboard (./midi.js) ────────────────────────────────────────────
const midi = openMidi({
  onNote(on, note) {
    if (on) press(`midi:${note}`, [note]);
    else release(`midi:${note}`);
  },
  onStatus({ port, text, warn, ask }) {
    if (!port) releaseAll("midi:");          // an unplugged keyboard sends no note-off
    const el = $("midi");
    el.classList.toggle("on", !!port);
    el.replaceChildren(text);
    if (ask) {
      const b = h("button", "ask", ask);
      b.type = "button";
      b.onclick = () => { midi.connect(); b.blur(); };
      el.append(b);
    }
    if (warn) el.append(h("span", "warn", warn));
  },
});

// ── go ─────────────────────────────────────────────────────────────────────────────────────
buildBoard();
buildPiano();
buildRegisters();
paintBoard();
paintChrome();
paintLine();

/** For the headless check (and the console): what the page is doing. */
window.__accordion = {
  state,
  ready: () => !!twin,
  lesson: () => step,
  sounding: () => [...counts.keys()].sort((a, b) => a - b),
  level: () => (twin ? twin.level() : 0),
};
