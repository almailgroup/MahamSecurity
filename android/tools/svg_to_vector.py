#!/usr/bin/env python3
"""Turns a one-colour SVG icon of the Flutter app into an Android vector drawable.

    python3 tools/svg_to_vector.py ../mobile/assets/icons/svg_icon/eye.svg \
        app/src/main/res/drawable/ic_eye.xml
    python3 tools/svg_to_vector.py ../mobile/assets/icons/svg_icon/arrow_left.svg \
        app/src/main/res/drawable/ic_arrow_left.xml --mirror

Pass --mirror for an icon that points along the reading direction (arrows, lists); it is then
flipped in Arabic and Urdu. The drawable is 24dp wide and black; colour it where it is drawn
(the `tint` of a Compose `Icon`). Only flat icons made of <path> elements are supported, which
is every icon under mobile/assets/icons/svg_icon; anything else stops with a message.
"""
import sys
import xml.etree.ElementTree as ET

SVG = "{http://www.w3.org/2000/svg}"
KNOWN = {"d", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "fill"}


def convert(source: str, mirrored: bool) -> str:
    root = ET.parse(source).getroot()
    _, _, width, height = root.get("viewBox").split()
    lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
        '    android:width="24dp"',
        f'    android:height="{24 * float(height) / float(width):g}dp"',
        f'    android:viewportWidth="{width}"',
        f'    android:viewportHeight="{height}"',
    ]
    if mirrored:
        lines.append('    android:autoMirrored="true"')
    lines[-1] += ">"
    for child in root:
        if child.tag != SVG + "path":
            sys.exit(f"{source}: unsupported element {child.tag}")
        unknown = set(child.keys()) - KNOWN
        if unknown:
            sys.exit(f"{source}: unsupported attributes {sorted(unknown)}")
        attributes = [f'android:pathData="{" ".join(child.get("d").split())}"']
        if child.get("stroke"):
            attributes.append('android:strokeColor="#FF000000"')
            attributes.append(f'android:strokeWidth="{child.get("stroke-width", "1")}"')
            if child.get("stroke-linecap"):
                attributes.append(f'android:strokeLineCap="{child.get("stroke-linecap")}"')
            if child.get("stroke-linejoin"):
                attributes.append(f'android:strokeLineJoin="{child.get("stroke-linejoin")}"')
        if child.get("fill") and child.get("fill") != "none":
            attributes.append('android:fillColor="#FF000000"')
        lines.append("    <path")
        lines.extend(f"        {attribute}" for attribute in attributes)
        lines[-1] += " />"
    lines.append("</vector>")
    return "\n".join(lines) + "\n"


def main() -> None:
    arguments = [argument for argument in sys.argv[1:] if argument != "--mirror"]
    if len(arguments) != 2:
        sys.exit(__doc__)
    with open(arguments[1], "w", encoding="utf-8") as output:
        output.write(convert(arguments[0], mirrored="--mirror" in sys.argv[1:]))


if __name__ == "__main__":
    main()
