"""Create a portable static storefront folder without embedding rendered images."""
from pathlib import Path
import shutil
import zipfile

root = Path(__file__).resolve().parent
out = root / "dist"
out.mkdir(exist_ok=True)

for name in ("index.html", "styles.css", "app.js"):
    shutil.copy2(root / name, out / ("habousha-konousha-store.html" if name == "index.html" else name))
for name in ("assets", "engine", "generated"):
    target = out / name
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(root / name, target)

archive = out / "habousha-konousha-source.zip"
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    files = ["index.html", "styles.css", "app.js", "product.cpp", "views.json",
             "build.py", "build_single.py", "audit.py", "verify.py", "journey.json"]
    files += [p.relative_to(root).as_posix() for folder in ("assets", "engine", "generated")
              for p in (root / folder).rglob("*") if p.is_file() and p.name != "browser.json"]
    for rel in files:
        zf.write(root / rel, f"habousha-store/{rel}")

print(f"built {out / 'habousha-konousha-store.html'} with native render files beside it")
print(f"packed {archive}")
