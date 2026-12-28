"""Turns the frames of "npm run pictures" into docs/fight.gif and docs/desktop.png. Needs Pillow: pip install pillow."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FRAMES, DOCS = ROOT / "data" / "frames", ROOT / "docs"


def scaled(picture, factor):
    """The frames are twice as large as the game. Made smaller, thin lines become smooth."""
    return picture.resize((round(picture.width * factor), round(picture.height * factor)), Image.LANCZOS)


def common_palette(pictures, colours=250):
    """One palette for all frames, otherwise the colours would flicker.

    A colour counts with the square root of its area, so small things like leaves keep their colour."""
    areas = {}
    for picture in pictures[::4]:
        for count, colour in picture.getcolors(1 << 24):
            total = areas.setdefault(tuple(c >> 2 for c in colour), [0, 0, 0, 0])
            for i, c in enumerate(colour):
                total[i] += c * count
            total[3] += count
    sample = []
    for r, g, b, count in areas.values():
        sample += [(r // count, g // count, b // count)] * max(1, round(count**0.5 / 4))
    sheet = Image.new("RGB", (len(sample), 1))
    sheet.putdata(sample)
    palette = sheet.quantize(colours, method=Image.Quantize.MEDIANCUT, kmeans=4)
    values = palette.getpalette()
    for i in range(0, len(values), 3):
        if min(values[i : i + 3]) > 245:
            values[i : i + 3] = [255, 255, 255]  # the paper is white
    palette.putpalette(values)
    return palette


def report(name, picture):
    print(f"docs/{name}: {picture.width} x {picture.height}, {(DOCS / name).stat().st_size / 1e6:.2f} MB")


def make_fight(name="fight.gif", ms=50, last=1600):
    pictures = [scaled(Image.open(f).convert("RGB"), 0.5) for f in sorted(FRAMES.glob("fight-*.png"))]
    palette = common_palette(pictures)
    first, *rest = [p.quantize(palette=palette, dither=Image.Dither.NONE) for p in pictures]
    times = [ms] * len(rest) + [last]
    first.save(DOCS / name, save_all=True, append_images=rest, duration=times, loop=0)
    report(name, first)


def make_desktop(name="desktop.png"):
    """The window of the game is transparent. Here it lies on the picture of the test desktop."""
    behind, game = (Image.open(FRAMES / f"desktop-{part}.png").convert("RGBA") for part in ("behind", "game"))
    picture = scaled(Image.alpha_composite(behind, game).convert("RGB"), 0.75)
    picture.save(DOCS / name, optimize=True)
    report(name, picture)


DOCS.mkdir(exist_ok=True)
make_fight()
make_desktop()
