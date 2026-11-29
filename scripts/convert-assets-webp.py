"""Convert only PNG assets exported by src/assets/index.ts.

Usage: C:/Python314/python.exe scripts/convert-assets-webp.py [--delete-originals]
After updating the barrel to .webp, matching source PNGs are still recognized.
Requires Python 3 and Pillow. Existing newer WebPs are reused.
"""

import argparse
from pathlib import Path
import re

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'src' / 'assets'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--delete-originals', action='store_true')
    args = parser.parse_args()
    barrel = (ASSETS / 'index.ts').read_text(encoding='utf-8')
    sources = []
    for relative in re.findall(r"from\s+['\"]([^'\"]+\.(?:png|webp))['\"]", barrel):
        source = (ASSETS / relative).with_suffix('.png').resolve()
        # Не затрагиваем изображения вне экспортируемых каталогов.
        parts = source.relative_to(ASSETS.resolve()).parts
        if parts[0] not in {'products', 'blog', 'testimonials'}:
            continue
        if source.is_file() and source not in sources:
            sources.append(source)

    before_total = after_total = 0
    print(f'{"File":65} {"PNG bytes":>12} {"WebP bytes":>12}  Status')
    for source in sources:
        target = source.with_suffix('.webp')
        before = source.stat().st_size
        status = 'reused'
        if not (target.is_file() and target.stat().st_size > 0
                and target.stat().st_mtime_ns > source.stat().st_mtime_ns):
            with Image.open(source) as original:
                alpha = 'A' in original.getbands() or 'transparency' in original.info
                converted = original.convert('RGBA' if alpha else 'RGB')
                converted.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                converted.save(target, 'WEBP', quality=82, method=6)
            status = 'converted'
        after = target.stat().st_size
        if after <= 0:
            raise RuntimeError(f'Empty WebP: {target}')
        before_total += before
        after_total += after
        if args.delete_originals:
            source.unlink()
            status += ', PNG deleted'
        print(f'{str(source.relative_to(ASSETS)):65} {before:12d} {after:12d}  {status}')
    print(f'TOTAL ({len(sources)} files): {before_total} -> {after_total} bytes')


if __name__ == '__main__':
    main()
