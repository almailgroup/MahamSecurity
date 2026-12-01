#!/usr/bin/env python3
"""Generate every app icon for the native iOS and Android apps from one source image.

Source:  brand/maham-icon-source.jpg, the MAHAM "M" on white inside a drawn rounded square.
         Only the letter is used. The square, its outline and the corners are rebuilt here,
         because iOS and Android each apply their own icon shape.

Outputs
  brand/maham-icon-1024.png                     master icon, square, no transparency
  ios/.../AppIcon.appiconset/AppIcon.png        iOS app icon (1024 x 1024)
  android/app/src/main/ic_launcher-playstore.png  Google Play icon (512 x 512)
  android/app/src/main/res/mipmap-*/ic_launcher.webp, ic_launcher_round.webp
                                                launcher icons for Android 7.0 and 7.1
  android/app/src/main/res/mipmap-*/ic_launcher_foreground.webp
                                                adaptive icon foreground (Android 8 and later)
  android/app/src/main/res/mipmap-*/ic_launcher_monochrome.webp
                                                themed icon (Android 13 and later)
  android/app/src/main/res/drawable-*/ic_notification.png
                                                status bar icon for notifications
  ios/.../MahamLogo.imageset, android/.../drawable-nodpi/logo_maham*.png
                                                the in-app logo, for light and for dark screens

Run from the repository root:  python3 tools/icons/generate_app_icons.py
Needs Pillow and NumPy.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "brand/maham-icon-source.jpg"
MASTER = ROOT / "brand/maham-icon-1024.png"
IOS_ICON = ROOT / "ios/MahamSecurity/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png"
ANDROID_RES = ROOT / "android/app/src/main/res"
PLAY_ICON = ROOT / "android/app/src/main/ic_launcher-playstore.png"
IOS_LOGO = ROOT / "ios/MahamSecurity/Resources/Assets.xcassets/MahamLogo.imageset"
LOGO_WIDTH = 600

WHITE = 254  # the source's background value
DENSITIES = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}

# The letter's width as a share of the icon, taken from the source: 733 px of letter in a
# 1138 px wide rounded square.
LETTER_SHARE_OF_ICON = 0.644
# Adaptive icons are 108 dp, of which a 66 dp circle is always visible. The letter's
# diagonal must fit that circle, which allows about 52 dp of width; 50 dp leaves a margin.
ADAPTIVE_LETTER_DP = 50.0
# Notification icons are 24 dp with about 2 dp of padding.
NOTIFICATION_LETTER_DP = 20.0


def letter_bbox(gray: np.ndarray) -> tuple[int, int, int, int]:
    """Bounding box of the letter, ignoring the drawn outline near the edges."""
    h, w = gray.shape
    inner = gray < 240
    margin = int(min(h, w) * 0.12)
    inner[:margin, :] = False
    inner[h - margin:, :] = False
    inner[:, :margin] = False
    inner[:, w - margin:] = False
    ys, xs = np.where(inner)
    if len(xs) == 0:
        sys.exit("No letter found in the source image")
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def extract_letter(src: Image.Image) -> tuple[Image.Image, Image.Image]:
    """Return the letter as RGBA (colour with soft edges) and as a solid silhouette mask."""
    rgb = np.asarray(src.convert("RGB")).astype(np.float64)
    gray = rgb.mean(axis=2)
    x0, y0, x1, y1 = letter_bbox(gray)
    pad = 6
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    rgb = rgb[y0:y1, x0:x1]
    gray = gray[y0:y1, x0:x1]

    # Matte against the known white background. The lightest part of the silver gradient
    # is about 222, so everything darker is fully opaque; lighter pixels are edges.
    solid = 222.0
    alpha = np.clip((WHITE - 1 - gray) / (WHITE - 1 - solid), 0.0, 1.0)
    safe = np.where(alpha > 0, alpha, 1.0)[..., None]
    colour = np.clip((rgb - (1.0 - alpha[..., None]) * WHITE) / safe, 0, 255)
    rgba = np.dstack([colour, alpha * 255.0]).round().astype(np.uint8)
    letter = Image.fromarray(rgba, "RGBA")

    # Silhouette for single-colour icons: everything that is not background, with the
    # thin gaps between the black strokes and the gradient closed.
    mask = Image.fromarray(((gray < 246) * 255).astype(np.uint8), "L")
    mask = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    return letter, mask


def fit_width(img: Image.Image, width: float) -> Image.Image:
    w = max(1, round(width))
    h = max(1, round(img.height * w / img.width))
    return img.resize((w, h), Image.LANCZOS)


def centred(canvas: Image.Image, item: Image.Image) -> Image.Image:
    x = (canvas.width - item.width) // 2
    y = (canvas.height - item.height) // 2
    canvas.alpha_composite(item, (x, y)) if canvas.mode == "RGBA" else canvas.paste(item, (x, y), item)
    return canvas


def master_icon(letter: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    centred(canvas, fit_width(letter, size * LETTER_SHARE_OF_ICON))
    return canvas.convert("RGB")


def silhouette(mask: Image.Image, size: int, letter_width: float, colour=(255, 255, 255)) -> Image.Image:
    """A single-colour letter on transparency, drawn at 4x and reduced for smooth edges."""
    big = size * 4
    m = fit_width(mask.convert("L"), letter_width * 4)
    layer = Image.new("L", (big, big), 0)
    layer.paste(m, ((big - m.width) // 2, (big - m.height) // 2))
    layer = layer.resize((size, size), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), colour + (0,))
    out.putalpha(layer)
    return out


def legacy_icon(letter: Image.Image, size: int, round_shape: bool) -> Image.Image:
    """Launcher icon for Android versions without adaptive icons: a white shape with a hairline."""
    big = size * 4
    canvas = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    inset = round(big * 0.04)
    box = (inset, inset, big - inset - 1, big - inset - 1)
    outline = (214, 214, 218, 255)
    if round_shape:
        draw.ellipse(box, fill=(255, 255, 255, 255), outline=outline, width=max(2, big // 96))
        letter_width = (big - 2 * inset) * 0.56
    else:
        draw.rounded_rectangle(box, radius=round(big * 0.18), fill=(255, 255, 255, 255), outline=outline,
                               width=max(2, big // 96))
        letter_width = (big - 2 * inset) * LETTER_SHARE_OF_ICON
    centred(canvas, fit_width(letter, letter_width))
    return canvas.resize((size, size), Image.LANCZOS)


def logo_for_dark(letter: Image.Image) -> Image.Image:
    """The letter with its black strokes turned white, for dark screens; the silver stays."""
    a = np.asarray(letter).astype(np.float64)
    lum = a[..., :3].mean(axis=2)
    black = (lum < 25) & (a[..., 3] > 127)
    # The black strokes and the few pixels around them, where black meets the silver.
    near = np.asarray(Image.fromarray((black * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(11))) > 0
    # A seam pixel is black mixed with the neighbouring silver: lum = w * silver. Swapping
    # the black part for white gives 255 - w * (255 - silver), so no dark line is left.
    silver = np.asarray(Image.fromarray(np.clip(lum, 0, 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(11)))
    silver = np.maximum(silver.astype(np.float64), 1.0)
    w = np.clip(lum / silver, 0.0, 1.0)
    swapped = 255.0 - w * (255.0 - silver)
    # Plain silver near a stroke (w close to 1) is left alone, so its grain is not lifted.
    seam = near & ~black & (w < 0.9)
    new = np.where(black & near, 255.0, np.where(seam, swapped, lum))
    a[..., :3] = np.where(near[..., None], new[..., None], a[..., :3])
    return Image.fromarray(np.clip(a, 0, 255).round().astype(np.uint8), "RGBA")


def save_webp(img: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "WEBP", lossless=True, quality=100, method=6)


def main() -> None:
    src = Image.open(SOURCE)
    letter, mask = extract_letter(src)
    written: list[Path] = []

    master = master_icon(letter, 1024)
    MASTER.parent.mkdir(parents=True, exist_ok=True)
    master.save(MASTER, optimize=True)
    master.save(IOS_ICON, optimize=True)
    master.resize((512, 512), Image.LANCZOS).save(PLAY_ICON, optimize=True)
    written += [MASTER, IOS_ICON, PLAY_ICON]

    for density, scale in DENSITIES.items():
        folder = ANDROID_RES / f"mipmap-{density}"
        adaptive = round(108 * scale)
        fg = Image.new("RGBA", (adaptive, adaptive), (0, 0, 0, 0))
        centred(fg, fit_width(letter, ADAPTIVE_LETTER_DP * scale))
        save_webp(fg, folder / "ic_launcher_foreground.webp")
        save_webp(silhouette(mask, adaptive, ADAPTIVE_LETTER_DP * scale), folder / "ic_launcher_monochrome.webp")

        legacy = round(48 * scale)
        save_webp(legacy_icon(letter, legacy, round_shape=False), folder / "ic_launcher.webp")
        save_webp(legacy_icon(letter, legacy, round_shape=True), folder / "ic_launcher_round.webp")
        written += [folder / n for n in ("ic_launcher_foreground.webp", "ic_launcher_monochrome.webp",
                                         "ic_launcher.webp", "ic_launcher_round.webp")]

        note = round(24 * scale)
        path = ANDROID_RES / f"drawable-{density}" / "ic_notification.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        silhouette(mask, note, NOTIFICATION_LETTER_DP * scale).save(path, optimize=True)
        written.append(path)

    logo = fit_width(letter, LOGO_WIDTH)
    logo_dark = logo_for_dark(logo)
    IOS_LOGO.mkdir(parents=True, exist_ok=True)
    logo.save(IOS_LOGO / "MahamLogo.png", optimize=True)
    logo_dark.save(IOS_LOGO / "MahamLogo-Dark.png", optimize=True)
    (IOS_LOGO / "Contents.json").write_text(
        '{\n'
        '  "images" : [\n'
        '    {\n      "filename" : "MahamLogo.png",\n      "idiom" : "universal"\n    },\n'
        '    {\n      "appearances" : [\n        {\n          "appearance" : "luminosity",\n'
        '          "value" : "dark"\n        }\n      ],\n      "filename" : "MahamLogo-Dark.png",\n'
        '      "idiom" : "universal"\n    }\n'
        '  ],\n'
        '  "info" : {\n    "author" : "xcode",\n    "version" : 1\n  }\n'
        '}\n',
        encoding="utf-8",
    )
    nodpi = ANDROID_RES / "drawable-nodpi"
    logo.save(nodpi / "logo_maham.png", optimize=True)
    logo_dark.save(nodpi / "logo_maham_light.png", optimize=True)
    written += [IOS_LOGO / "MahamLogo.png", IOS_LOGO / "MahamLogo-Dark.png",
                nodpi / "logo_maham.png", nodpi / "logo_maham_light.png"]

    for path in written:
        with Image.open(path) as im:
            print(f"{path.relative_to(ROOT)}  {im.size[0]}x{im.size[1]} {im.mode}")


if __name__ == "__main__":
    main()
