# Paint backgrounds

Picks the best photos from a folder and turns them into hand-painted backgrounds for Brain. Everything runs on your own computer. Your photos are never uploaded and never changed: they are only read, and new files are written to the output folder.

Brain shows the pictures in `~/Pictures/Wallpaper Rotation` (or the folder in `BRAIN_ART`) as its background, and "New painting" switches to another one.

## Use
```bash
python3 -m venv ~/.venvs/paint && ~/.venvs/paint/bin/pip install -r requirements.txt
~/.venvs/paint/bin/python paint_backgrounds.py pick "/path/to/photos" --count 12 --sheet ~/picks.jpg   # look first
~/.venvs/paint/bin/python paint_backgrounds.py all  "/path/to/photos" --count 12 --place Virginia      # pick + paint
~/.venvs/paint/bin/python paint_backgrounds.py paint "/path/to/one-photo.jpg" --place Virginia          # one chosen photo
```
Each painting takes about 20 to 40 seconds. Files are named like `Virginia 01, Alex Smith (2026).jpg` (set your name with `--artist "Alex Smith"`), and Brain shows that as the caption. Existing files are never overwritten.

## How it picks
Skips photos that are small (under 1400 px), portrait, or have a big face in them (backgrounds should not be other people's pictures). Scores the rest on sharpness, exposure, color and detail across the frame, and drops near-duplicates. Read the contact sheet and swap any you do not like: use `paint` on the ones you want.

## Notes
- Needs OpenCV 4 (`opencv-python-headless<5`): version 5 removed the face detector.
- iPhone `.HEIC` photos need `pillow-heif` (in requirements.txt).
- Tested on made-up test pictures only. The look (stroke size, texture strength) is easy to tune in `paint()` once you see it on real photos.
