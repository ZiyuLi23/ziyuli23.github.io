#!/usr/bin/env python3
"""Turn photos in places/inbox/ into 3D place icons on the homepage.

For every image in places/inbox/ (jpg/jpeg/png/webp) with a sidecar
<same-name>.json holding {"name", "location", "date", optional "note",
"maps", "orbit"}:

  1. send the photo to Meshy image-to-3D (needs MESHY_API_KEY),
  2. download the .glb and shrink it with gltf-transform (needs Node/npx),
  3. save it as models/<slug>.glb and add an entry to places.json,
  4. delete the photo and its .json from the inbox.

Run by .github/workflows/add-place.yml; it can also run locally.
Standard library only.
"""
import base64, json, mimetypes, os, pathlib, re, subprocess, sys, time, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
INBOX = ROOT / "places" / "inbox"
MODELS = ROOT / "models"
PLACES = ROOT / "places.json"
API = "https://api.meshy.ai/openapi/v1/image-to-3d"
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp"}


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "place"


def request(method, url, key, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def image_to_glb(photo, key, out):
    mime = mimetypes.guess_type(photo.name)[0] or "image/jpeg"
    uri = f"data:{mime};base64," + base64.b64encode(photo.read_bytes()).decode()
    task = request("POST", API, key, {"image_url": uri, "should_texture": True, "enable_pbr": False})
    tid = task.get("result") or task.get("id")
    print(f"  Meshy task {tid}")
    for _ in range(120):                      # up to ~20 minutes
        time.sleep(10)
        t = request("GET", f"{API}/{tid}", key)
        print(f"  {t.get('status')} {t.get('progress', '')}%")
        if t.get("status") == "SUCCEEDED":
            urllib.request.urlretrieve(t["model_urls"]["glb"], out)
            return
        if t.get("status") in ("FAILED", "CANCELED", "EXPIRED"):
            raise RuntimeError(f"Meshy task {tid} {t.get('status')}: {t.get('task_error')}")
    raise TimeoutError(f"Meshy task {tid} did not finish")


def optimize(src, dst):
    # Same settings as yaniguan.github.io's bin/place-model.sh: Draco geometry,
    # WebP textures capped at 1024px. Not meshopt (model-viewer 4.0 can't read it).
    subprocess.run(["npx", "--yes", "@gltf-transform/cli", "optimize", str(src), str(dst),
                    "--compress", "draco", "--texture-compress", "webp", "--texture-size", "1024"],
                   check=True)


def main():
    key = os.environ.get("MESHY_API_KEY")
    if not key:
        sys.exit("MESHY_API_KEY is not set")
    places = json.loads(PLACES.read_text())
    MODELS.mkdir(exist_ok=True)
    done = 0
    for photo in sorted(p for p in INBOX.iterdir() if p.suffix.lower() in IMAGE_EXT):
        meta_path = photo.with_suffix(".json")
        if not meta_path.exists():
            print(f"skip {photo.name}: no {meta_path.name}")
            continue
        meta = json.loads(meta_path.read_text())
        for f in ("name", "location", "date"):
            if not meta.get(f):
                sys.exit(f"{meta_path.name} is missing '{f}'")
        slug = slugify(meta.get("slug") or meta["name"])
        raw, out = MODELS / f"{slug}.raw.glb", MODELS / f"{slug}.glb"
        print(f"{photo.name} -> {out.relative_to(ROOT)}")
        image_to_glb(photo, key, raw)
        optimize(raw, out)
        raw.unlink()
        entry = {k: meta[k] for k in ("name", "location", "date", "maps", "orbit", "note", "lat", "lon") if meta.get(k) is not None}
        entry["model"] = f"models/{slug}.glb"
        places = [p for p in places if p["model"] != entry["model"]] + [entry]
        places.sort(key=lambda p: p["date"], reverse=True)
        PLACES.write_text(json.dumps(places, ensure_ascii=False, indent=2) + "\n")
        photo.unlink(); meta_path.unlink()
        done += 1
    print(f"added {done} place(s)")


if __name__ == "__main__":
    main()
