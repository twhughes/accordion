// A copy of music/web/static/offline/midi.js from Changes (github.com/twhughes/changes).
// offline/midi.js — a MIDI keyboard for the page with no server (CONTRACTS.md §12): Web MIDI
// note on/off into the runtime, the way midio/ feeds the server. Chrome, Edge and Firefox
// have Web MIDI; Safari does not — there the on-screen piano and musical typing still play.
//
// The input is a choice, like the server's (trainer/service.py set_midi): "auto" takes the first
// keyboard (never an S-1 or an IAC bus), "off" takes none, a port name takes that port; the choice
// is remembered in this browser. The page asks the browser for MIDI only when it may without a
// prompt (the site already allowed it) or when the reader picks "Connect MIDI…" — never a
// permission prompt on a first visit.
//
//   createMidi({onNote(on, note, vel), onChange(status), slot}) -> {status(), choose(choice)}
//   status() -> {inputs: [name], port: name|null, choice, access}
//   access: "granted" | "prompt" (ask with choose("connect")) | "denied" | "unsupported"

const EXCLUDE = ["s-1", "iac"];
const isBus = (name) => String(name).toLowerCase().includes("iac");

export function createMidi({ onNote, onChange = () => {}, slot = null, nav = globalThis.navigator }) {
  const supported = !!nav && typeof nav.requestMIDIAccess === "function";
  let access = null;                       // the MIDIAccess, once the browser gave it
  let state = supported ? "prompt" : "unsupported";
  let choice = "auto";
  try { choice = (slot && slot.get()) || "auto"; } catch { /* no storage: auto */ }
  let open = null;                         // the MIDIInput listened to

  function onMessage(ev) {
    const [status, note, vel] = ev.data || [];
    const cmd = status & 0xf0;
    if (cmd === 0x90 && vel > 0) onNote(true, note, vel);
    else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) onNote(false, note, vel || 0);
  }
  const live = () => (access ? [...access.inputs.values()].filter((i) => i.state !== "disconnected") : []);
  const nameOf = (input) => input.name || "MIDI keyboard";

  function target() {
    if (choice === "off") return null;
    const inputs = live();
    if (choice === "auto") return inputs.find((i) => !EXCLUDE.some((x) => nameOf(i).toLowerCase().includes(x))) || null;
    return inputs.find((i) => nameOf(i) === choice) || null;
  }

  function status() {
    return { inputs: live().map(nameOf).filter((n) => !isBus(n)), port: open ? nameOf(open) : null, choice, access: state };
  }

  function apply() {
    const next = target();
    if (open && open !== next) open.onmidimessage = null;
    // The onmidimessage setter opens the port implicitly (addEventListener does not, in every
    // browser); assigning it again on a later scan is harmless.
    if (next && next.onmidimessage !== onMessage) next.onmidimessage = onMessage;
    open = next;
    onChange(status());
  }

  async function connect() {
    if (!supported) return status();
    try {
      access = await nav.requestMIDIAccess({ sysex: false });
      state = "granted";
      access.addEventListener("statechange", apply);
    } catch {
      state = "denied";
    }
    apply();
    return status();
  }

  /** "connect" asks the browser (call it from a click); "auto", "off" or a port name chooses. */
  function choose(next) {
    if (next === "connect") { connect(); return status(); }
    if (next !== "auto" && next !== "off" && !live().some((i) => nameOf(i) === next)) return null;
    choice = next;
    try { if (slot) slot.set(next); } catch { /* no storage: this visit only */ }
    apply();
    return status();
  }

  // On load: connect only when the site may without a prompt.
  if (supported) {
    const perms = nav.permissions && typeof nav.permissions.query === "function" ? nav.permissions : null;
    (perms ? perms.query({ name: "midi" }).then((p) => p.state, () => "prompt") : Promise.resolve("prompt"))
      .then((s) => {
        if (s === "granted") connect();
        else { state = s === "denied" ? "denied" : "prompt"; onChange(status()); }
      });
  } else {
    onChange(status());
  }
  return { status, choose };
}
