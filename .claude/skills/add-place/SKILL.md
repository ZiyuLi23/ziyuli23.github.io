---
name: add-place
description: Add a place Zoe has been to as a 3D icon on her homepage (B side, Places). Use when she gives a photo of a place and asks to add it, turn it into an icon, or put it on the site.
---

# Add a place

The heavy lifting runs on GitHub (`.github/workflows/add-place.yml` → `bin/add_place.py`).
Locally you only drop the photo into the inbox, write its metadata, and push.

1. Ask only for what is missing: place **name**, **location** (city/state/country), **date** visited
   (YYYY-MM-DD; month is fine, use the 1st). Optional one-line **note** in Zoe's voice, short and plain.
2. Pick a slug: lowercase-hyphenated name, e.g. `big-sur`. Check `places.json` so it is not taken.
3. Prepare the photo. Image-to-3D works best on one clear subject (a landmark, a building, a rock arch),
   centred, not a wide scene with people. If it's a person-heavy photo, crop toward the landmark first.
   Keep it under ~4 MB (resize the long edge to 2048px with PIL if larger). Save as
   `places/inbox/<slug>.jpg`.
4. Write `places/inbox/<slug>.json`:
   `{"name": "...", "location": "...", "date": "YYYY-MM-DD", "note": "..."}`
   (optional: `"maps": "Google Maps search text"`, `"orbit": 30` = starting angle in degrees).
5. Commit and push to `main` (gh lives at `~/.local/bin/gh`, config in `GH_CONFIG_DIR=~/.gh-config`):
   `git -c credential.helper= -c credential.helper="!$HOME/.local/bin/gh auth git-credential" push`
6. Watch the run: `GH_CONFIG_DIR=~/.gh-config ~/.local/bin/gh run watch -R ZiyuLi23/ziyuli23.github.io`.
   It takes ~3–10 minutes. Then `git pull` and tell Zoe the place is live at https://ziyuli23.github.io/#b.

If the run fails with "MESHY_API_KEY is not set", the repo secret is missing:
`gh secret set MESHY_API_KEY -R ZiyuLi23/ziyuli23.github.io` (Zoe pastes the key from meshy.ai → API).
