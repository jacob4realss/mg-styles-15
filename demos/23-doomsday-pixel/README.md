# 23 · Doomsday pixel boss fight

Vertical (1080×1920, 40.8 s) pixel-art reel built on the look of `20-pixel`: indexed 180×320 frame, ×6, CRT pass.

- `film.js`: sprites, sets, shots, dialogue captions (timed from `cues.json`)
- `cues.json`: start / end of each voice line; `assets/vo.wav`: the voice (Kokoro, `am_michael`)
- `audio.py`: chiptune score, SFX and voice mix, writes `out/audio.wav` (−14 LUFS)

```
python demos/23-doomsday-pixel/audio.py
node harness/render.mjs demos/23-doomsday-pixel --workers 3
```
Font: Press Start 2P (OFL, licence in `assets/`).
