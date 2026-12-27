# Xutsider-matrix-eye

Interactive dot-matrix eye experiment built with AI assistance (vibe coding): directing the concept, states, and testing, while using AI to iterate on the canvas renderer, Web Audio synthesis, and transition fixes.

**Live demo:** https://rachinskiyv.github.io/Xutsider-matrix-eye/

## Note on Development
This project was built collaboratively with AI. I shaped the idea, visual direction, modes, and manual testing across transitions; AI helped draft, refactor, and debug the code.

## What's Inside
- **Dot-Matrix Canvas Renderer** — procedural eyelid, iris, and pupil rendering, focus/blink states, glitch offsets, cracks, blood-flow overlays, and a final radial vignette.
- **State Reset & Guards** — centralized `st` state and `resetModeState()` to keep mode transitions and text input from leaking state into each other.
- **Procedural Web Audio Engine** — oscillators, filters, noise bursts, heartbeats, breath cues, cracks, screams, sobs, and tension layers.
- **Mode 4 Flow** — 8-slot `xutsider` prompt (`X` to open, `Esc` to close, `Ready` / `Enter` to start), followed by a 30s sequence and a pixel-font weeping-eye intro.

## Controls
- **Cursor** — look around
- **LMB** — focus
- **RMB** — blink
- **Space (1x)** — light tremor
- **Hold Space** — panic
- **Spam Space** — nightmare sequence + blackout (no blood)
- **X → `xutsider` → Ready / Enter** — Mode 4 (30s sequence + weeping eye)
- **Sound button** — toggle Web Audio output

## Tech Stack
- **HTML5 Canvas** (`index.html`, `style.css`)
- **Vanilla JavaScript** (`script.js`)
- **Web Audio API** (`AudioContext`, `BiquadFilterNode`, `GainNode`, `OscillatorNode`, buffer noise)

## Run Locally
```bash
python3 -m http.server 8080
```
```