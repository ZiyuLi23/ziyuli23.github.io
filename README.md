# ziyuli23.github.io

Zoe Li's homepage. Side A is professional, side B is personal; the switch at the top right flips between them.

The nine project demos are served from this repository. The five earlier tools (`evm-dashboard`, `schedule-risk`, `variance-notes`, `kitchen-table-finance`, `hydrogen-lcoh`) are copied here so every project page can share the same Home link, hero buttons, and footer.

## Add a place (photo → 3D icon)

1. Put the photo in `places/inbox/<slug>.jpg`.
2. Next to it, add `places/inbox/<slug>.json`:
   ```json
   {"name": "Big Sur", "location": "California", "date": "2026-05-01", "note": "optional one-liner"}
   ```
3. Commit and push. The **Add place** GitHub Action turns the photo into a 3D model with Meshy,
   shrinks it, saves `models/<slug>.glb`, adds it to `places.json`, and commits. It needs the
   repo secret `MESHY_API_KEY`.

Road-trip routes and the first five place models are adapted from
[yaniguan.github.io](https://github.com/yaniguan/yaniguan.github.io) (MIT License).
