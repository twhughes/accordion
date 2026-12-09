<p align="center">
  <img src="icon.svg" width="72" height="72" alt="">
</p>

<h1 align="center">Accordion</h1>

<p align="center">
  An accordion on your laptop keys. Your left hand gets the Stradella bass buttons:<br>
  one key is a bass note, the key under it is a whole chord.
</p>

<p align="center">
  <a href="https://tylerwhughes.com/accordion/"><b>Play it in your browser</b></a><br>
  <sub>needs a laptop keyboard; a MIDI keyboard is optional</sub>
</p>

<br>

![The bass board played from the laptop keys: a bass note and its chord light up, and the piano strip shows the notes that sound](images/accordion.gif)

## Play it

Press `R`, `F`, `T`, `F` and repeat. That is bass, chord, bass, chord in C: the oom-pah
under most accordion tunes. The page walks you through it on a first visit.

| Keys | What they play |
| --- | --- |
| `1` to `=` | Counter-bass: the note a major third above the bass under it |
| `Q` to `]` | Bass notes. `R` is C, and it carries the brass stud |
| `A` to `'` | Major chords. `F` is C major |
| `Z` to `/` | Minor chords. `V` is C minor |
| `Shift` | The two chord rows become seventh and diminished chords |
| `←` `→` | Slide the keys along the board: all 20 columns, B♭♭ to A♯ |
| `Tab` | Switch the keys to the right-hand button grid, and back |

Each step to the right is a fifth up, so the three chords of a key sit side by side.
In C: `D` `F` `G` are F, C and G, and `Shift`+`G` is G7.

`Tab` gives the same keys to the right hand as a C-system chromatic button board. A step
along a row is a minor third, and a step up and to the right is a semitone. `Z` is middle C.

![The right-hand board with C, E and G held: each note lights in its own colour](images/treble.png)

A MIDI keyboard, if you plug one in, is always the right hand (Chrome, Edge or Firefox;
Safari has no Web MIDI). So the laptop can play the bass side while the keyboard plays the tune.

## How it works

- **The layout is two small tables** in [`layout.js`](layout.js). The bass side is the line of
  fifths; each chord button plays three notes folded into one fixed octave, the way the reeds
  of a real bass machine are. A seventh chord leaves out its fifth and a diminished chord is
  root, minor third, sixth, as on a real instrument. `node layout.check.mjs` checks both boards.
- **Keys are read by position, not by letter** (`KeyboardEvent.code`), so the board has the
  same shape on any keyboard layout.
- **Buttons that share a note share its reed.** C major and G major both hold a G; the G starts
  with the first button and stops with the last. Notes are counted, not toggled.
- **The sound is the [S-1 twin](https://tylerwhughes.com/s1-twin/)**: a browser model of the
  Roland S-1 synthesizer, running in an AudioWorklet with 16 voices. The engine in
  [`twin/`](twin) is a copy of the one in [twhughes/s1-twin](https://github.com/twhughes/s1-twin).
- **The three register switches are synth patches**, written in the S-1's own controller
  numbers in [`accordion.js`](accordion.js). Clarinet is one hollow square wave. Musette mixes
  a saw with a thin pulse under a slow chorus, for the beating of detuned reeds. Master adds
  the octave below.
- **Each note is drawn in its own colour** on the buttons and on the piano strip, so a chord
  has a look as well as a sound.

No build step and no dependencies: plain ES modules, about 200 KB with the synth.

## Status, honestly

- **There are no bellows.** Every note plays at one level. A real accordion gets its phrasing
  from the bellows, and this one cannot swell or accent.
- **A laptop keyboard cannot report every combination of keys.** Some shapes of three or four
  keys drop a key, and which ones depends on the keyboard.
- **The synth is a model of a synth, not of reeds.** It sounds like an S-1 playing an accordion
  patch, which is the point of it, but it is not a sampled accordion.
- **The chord rows stop at four.** A full Stradella board has six rows; here seventh and
  diminished share keys with major and minor, behind `Shift`.
- **Phones get a note instead of the board.** The page needs real keys.

## Run it yourself

```sh
git clone https://github.com/twhughes/accordion
cd accordion
python3 -m http.server 8000     # then open http://127.0.0.1:8000/
node layout.check.mjs           # the button tables
```

It needs a web server, not a `file://` path: browsers load modules and the audio worklet
over http only.

## License

MIT. See [LICENSE](LICENSE).
