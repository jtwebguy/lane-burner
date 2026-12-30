#!/usr/bin/env python3
"""Assemble Lane Burner from src/.

  index.html              open it directly, or host the folder (three.js from vendor/)
  build/lane-burner-itch.zip  with --zip: upload this to itch.io
  build/lane-burner.html  one self-contained file (three.js from cdnjs, fonts inlined)
"""
import base64, hashlib, pathlib, re, sys, zipfile

root = pathlib.Path(__file__).parent
src = lambda n: (root / "src" / n).read_text(encoding="utf-8")
TITLE = "Lane Burner"
ABOUT = ("A 3D toy-car racing game. Set up a motorised mini car in the garage, then watch it run by itself round a walled "
         "three-lane track. Gearing, wing, guide rollers and damper weight decide who wins, and prize coins buy better parts. "
         "Bright kit-box colours, in the spirit of battery-powered 4WD mini racers.")
VIEW = '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'

index = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
{VIEW}
<title>{TITLE}</title>
<meta name="description" content="{ABOUT}">
<style>
{src('fonts.css')}</style>
<link rel="stylesheet" href="src/style.css">
</head>
<body>
{src('body.html')}
<script src="vendor/three.min.js"></script>
<script src="src/core.js"></script>
<script src="src/world.js"></script>
<script src="src/main.js"></script>
</body>
</html>
"""
# Stamp each file with its content so browsers never mix old and new versions.
stamp = lambda m: f'{m[1]}?v={hashlib.sha1((root / m[1]).read_bytes()).hexdigest()[:8]}"'
index = re.sub(r'(src/[\w.]+\.(?:js|css))"', stamp, index)
(root / "index.html").write_text(index, encoding="utf-8")

inline = lambda m: "url(data:font/woff2;base64," + base64.b64encode((root / m[1]).read_bytes()).decode() + ")"
fonts = re.sub(r"url\((fonts/[^)]+)\)", inline, src("fonts.css"))
page = f"""<title>{TITLE}</title>
<meta name="claude:search" content="{ABOUT}">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
{fonts}{src('style.css')}</style>
{src('body.html')}
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script>
{src('core.js')}</script>
<script>
{src('world.js')}</script>
<script>
{src('main.js')}</script>
"""
(root / "build").mkdir(exist_ok=True)
(root / "build" / "lane-burner.html").write_text(page, encoding="utf-8")
print("wrote index.html and build/lane-burner.html")

if "--zip" in sys.argv:
    out = root / "build" / "lane-burner-itch.zip"
    files = ["index.html", *(f"src/{n}" for n in ("style.css", "core.js", "world.js", "main.js")),
             *(str(f.relative_to(root)) for d in ("vendor", "fonts") for f in sorted((root / d).iterdir()))]
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in files:
            z.write(root / f, f)
    print(f"wrote {out.relative_to(root)} ({out.stat().st_size // 1024} KB, {len(files)} files)")
