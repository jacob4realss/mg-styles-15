# 23 · Doomsday pixel boss fight

Vertical (1080×1920, 44 s) pixel-art reel built on the look of `20-pixel`: indexed 180×320 frame, ×6, CRT pass.

- `film.js`: sprites, sets, shots, dialogue captions (timed from `cues.json`)
- `cues.py` → `cues.json`: script, word times, shot list; `assets/vo.wav`: the voice (Chatterbox, default voice)
- `audio.py`: chiptune score, SFX and voice mix, writes `out/audio.wav` (−14 LUFS)

```
python demos/23-doomsday-pixel/cues.py   # only after changing the voice
python demos/23-doomsday-pixel/audio.py
node harness/render.mjs demos/23-doomsday-pixel --workers 3
```
Font: Press Start 2P (OFL, licence in `assets/`).
