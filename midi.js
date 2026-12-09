// midi.js — the accordion's MIDI keyboard, straight from the browser (Web MIDI).
//
// Chrome, Edge and Firefox have Web MIDI; Safari does not, and there the laptop keys still play.
// The page never asks for MIDI on a first visit: it shows a "Connect" button, and the browser's
// permission prompt comes from that click. After that the first keyboard found is the right hand.
//
//   openMidi({ onNote(on, note), onStatus(status) }) -> { connect() }
//   status = { port, text, warn, ask }
//     port  the keyboard's name, or null (the page then lets go of every MIDI note)
//     text  the line to show        warn  a second line, or ""
//     ask   the label of a button that calls connect(), or "" for no button

import { createMidi } from "./webmidi.js";

const LINE = {
  granted: "Plug in a MIDI keyboard for the right hand",
  prompt: "",
  denied: "This browser blocks MIDI for this page",
  unsupported: "A MIDI keyboard needs Chrome, Edge or Firefox",
};

export function openMidi({ onNote, onStatus }) {
  const midi = createMidi({
    onNote: (on, note) => onNote(on, note),
    onChange: (s) => onStatus({
      port: s.port,
      text: s.port ? `Right hand: ${s.port}` : LINE[s.access] || "",
      warn: "",
      ask: s.access === "prompt" ? "Connect a MIDI keyboard" : "",
    }),
  });
  return { connect: () => { midi.choose("connect"); } };
}
