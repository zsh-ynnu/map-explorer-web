"""为静态网页版准备并压缩资源。

- 题目配图：保持原文件名与扩展名（题库按文件名引用），仅按需缩放重编码。
- 地图底图 / 首页世界地图：输出为优化后的 JPEG。
"""
import os
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(r"G:\教学文件\地图学")
OUT = ROOT / "map-explorer-web"
ASSETS = OUT / "assets"
QIMG_OUT = ASSETS / "question_images"

ASSETS.mkdir(parents=True, exist_ok=True)
QIMG_OUT.mkdir(parents=True, exist_ok=True)

TOTAL_BEFORE = 0
TOTAL_AFTER = 0


def _shrink(path: Path, dest: Path, max_width: int, quality: int = 82) -> None:
    global TOTAL_BEFORE, TOTAL_AFTER
    before = path.stat().st_size
    TOTAL_BEFORE += before
    with Image.open(path) as im:
        im = im.convert("RGB") if dest.suffix.lower() in (".jpg", ".jpeg") else im
        if im.width > max_width:
            ratio = max_width / im.width
            im = im.resize((max_width, max(1, round(im.height * ratio))), Image.LANCZOS)
        if dest.suffix.lower() in (".jpg", ".jpeg"):
            im.save(dest, "JPEG", quality=quality, optimize=True, progressive=True)
        else:
            im.save(dest, "PNG", optimize=True)
    after = dest.stat().st_size
    # 重编码后反而变大时，保留原文件更划算
    if after >= before and dest.suffix.lower() == path.suffix.lower():
        shutil.copy2(path, dest)
        after = dest.stat().st_size
        print(f"  {path.name}: 保留原文件 {after/1024:.0f}KB")
    else:
        print(f"  {path.name}: {before/1024:.0f}KB -> {after/1024:.0f}KB")
    TOTAL_AFTER += after


print("== 题目配图 ==")
for src in sorted((ROOT / "question_images").iterdir()):
    if not src.is_file():
        continue
    dest = QIMG_OUT / src.name
    # PNG 本身很小，直接复制；JPEG 统一压到 1100px 宽
    if src.suffix.lower() == ".png":
        shutil.copy2(src, dest)
        size = dest.stat().st_size
        TOTAL_BEFORE += src.stat().st_size
        TOTAL_AFTER += size
        print(f"  {src.name}: 复制 {size/1024:.0f}KB")
    else:
        _shrink(src, dest, max_width=1100, quality=82)

print("== 地图底图 ==")
_shrink(ROOT / "2020最佳地图-最长安.jpg", ASSETS / "map.jpg", max_width=1000, quality=80)

print("== 首页世界地图 ==")
_shrink(
    ROOT / "MapQuizWeb" / "public" / "assets" / "exploration-map.png",
    ASSETS / "exploration-map.jpg",
    max_width=1200,
    quality=80,
)

print()
print(f"合计: {TOTAL_BEFORE/1024/1024:.2f} MB -> {TOTAL_AFTER/1024/1024:.2f} MB")
files = list(ASSETS.rglob("*"))
print(f"资源文件数: {sum(1 for f in files if f.is_file())}")
