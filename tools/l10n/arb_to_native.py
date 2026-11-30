#!/usr/bin/env python3
"""Convert the Flutter app's translations into the native iOS and Android formats.

Source:  mobile/lib/src/localization/arb/intl_{en,ar,hi,ur}.arb
Outputs: android/app/src/main/res/values{,-ar,-hi,-ur}/strings.xml
         ios/MahamSecurity/Resources/Localizable.xcstrings
         ios/Packages/MahamKit/Sources/MahamFeatures/Localization/LKey+Generated.swift

Run from the repository root:  python3 tools/l10n/arb_to_native.py

Rules
- Android names are the ARB key in snake_case. A name that is a Java or Kotlin keyword
  gets the suffix "_label". iOS keeps the ARB key unchanged.
- "{name}" placeholders become positional arguments, numbered by first appearance in the
  English text: "%1$s" on Android and "%1$@" on iOS. Pass every argument as a string.
- In a text that has placeholders a literal "%" is written "%%".
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
ARB_DIR = ROOT / "mobile/lib/src/localization/arb"
ANDROID_RES = ROOT / "android/app/src/main/res"
IOS_CATALOG = ROOT / "ios/MahamSecurity/Resources/Localizable.xcstrings"
IOS_KEYS = ROOT / "ios/Packages/MahamKit/Sources/MahamFeatures/Localization/LKey+Generated.swift"

LANGUAGES = ["en", "ar", "hi", "ur"]
SOURCE = "en"
PLACEHOLDER = re.compile(r"\{([A-Za-z_][A-Za-z0-9_]*)\}")

JVM_KEYWORDS = {
    "abstract", "as", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const",
    "continue", "default", "do", "double", "else", "enum", "extends", "false", "final", "finally", "float",
    "for", "fun", "goto", "if", "implements", "import", "in", "instanceof", "int", "interface", "is", "long",
    "native", "new", "null", "object", "package", "private", "protected", "public", "return", "short",
    "static", "strictfp", "super", "switch", "synchronized", "this", "throw", "throws", "transient", "true",
    "try", "typealias", "typeof", "val", "var", "void", "volatile", "when", "while",
}
SWIFT_KEYWORDS = {
    "Any", "Protocol", "Self", "Type", "as", "associatedtype", "break", "case", "catch", "class", "continue",
    "default", "defer", "deinit", "do", "else", "enum", "extension", "fallthrough", "false", "fileprivate",
    "for", "func", "guard", "if", "import", "in", "init", "inout", "internal", "is", "let", "nil", "operator",
    "private", "protocol", "public", "repeat", "rethrows", "return", "self", "static", "struct", "subscript",
    "super", "switch", "throw", "throws", "true", "try", "typealias", "var", "where", "while",
}


def load() -> dict[str, dict[str, str]]:
    data: dict[str, dict[str, str]] = {}
    for lang in LANGUAGES:
        raw = json.loads((ARB_DIR / f"intl_{lang}.arb").read_text(encoding="utf-8"))
        data[lang] = {k: v for k, v in raw.items() if not k.startswith("@") and isinstance(v, str)}
    return data


def snake(key: str) -> str:
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", "_", key).lower()
    name = re.sub(r"[^a-z0-9_]", "_", name)
    if name[0].isdigit():
        name = "_" + name
    return name + "_label" if name in JVM_KEYWORDS else name


def placeholder_order(source_text: str, other_texts: list[str]) -> list[str]:
    order: list[str] = []
    for text in [source_text, *other_texts]:
        for name in PLACEHOLDER.findall(text):
            if name not in order:
                order.append(name)
    return order


def positional(text: str, order: list[str], spec: str) -> str:
    if not order:
        return text
    text = text.replace("%", "%%")
    return PLACEHOLDER.sub(lambda m: f"%{order.index(m.group(1)) + 1}${spec}", text)


def android_escape(text: str) -> str:
    text = text.replace("\\", "\\\\")
    text = escape(text)  # & < >
    text = text.replace("'", "\\'").replace('"', '\\"')
    text = text.replace("\r\n", "\n").replace("\n", "\\n").replace("\t", "\\t")
    if text[:1] in ("@", "?"):
        text = "\\" + text
    if text != text.strip() or "  " in text:
        text = f'"{text}"'
    return text


def swift_member(key: str) -> str:
    # These cannot be read back as ".name" in Swift, so they get a suffix instead of backticks.
    if key in {"self", "init", "Type", "Protocol", "Self"}:
        return key + "Label"
    return f"`{key}`" if key in SWIFT_KEYWORDS else key


def main() -> int:
    data = load()
    keys = list(data[SOURCE].keys())
    problems: list[str] = []

    for lang in LANGUAGES:
        missing = [k for k in keys if k not in data[lang]]
        if missing:
            problems.append(f"{lang}: {len(missing)} keys missing, e.g. {missing[:5]}")

    names: dict[str, str] = {}
    for key in keys:
        name = snake(key)
        if name in names.values():
            clash = next(k for k, v in names.items() if v == name)
            problems.append(f"Android name clash: {key} and {clash} both become {name}")
        names[key] = name

    orders = {k: placeholder_order(data[SOURCE][k], [data[l].get(k, "") for l in LANGUAGES if l != SOURCE]) for k in keys}
    for key in keys:
        for lang in LANGUAGES:
            found = set(PLACEHOLDER.findall(data[lang].get(key, "")))
            source_found = set(PLACEHOLDER.findall(data[SOURCE][key]))
            if found != source_found:
                problems.append(f"placeholder mismatch in {key} [{lang}]: {sorted(found)} vs en {sorted(source_found)}")

    # Android
    for lang in LANGUAGES:
        folder = ANDROID_RES / ("values" if lang == SOURCE else f"values-{lang}")
        folder.mkdir(parents=True, exist_ok=True)
        lines = [
            '<?xml version="1.0" encoding="utf-8"?>',
            "<!-- Generated by tools/l10n/arb_to_native.py from the Flutter ARB files. Do not edit by hand. -->",
            "<resources>",
        ]
        for key in keys:
            text = data[lang].get(key, data[SOURCE][key])
            value = android_escape(positional(text, orders[key], "s"))
            lines.append(f'    <string name="{names[key]}">{value}</string>')
        lines.append("</resources>")
        (folder / "strings.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # iOS string catalog
    strings: dict[str, object] = {}
    for key in keys:
        localizations = {}
        for lang in LANGUAGES:
            text = data[lang].get(key, data[SOURCE][key])
            localizations[lang] = {"stringUnit": {"state": "translated", "value": positional(text, orders[key], "@")}}
        strings[key] = {"extractionState": "manual", "localizations": localizations}
    catalog = {"sourceLanguage": SOURCE, "strings": dict(sorted(strings.items())), "version": "1.0"}
    IOS_CATALOG.parent.mkdir(parents=True, exist_ok=True)
    IOS_CATALOG.write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2, separators=(",", " : ")) + "\n", encoding="utf-8"
    )

    # iOS typed keys
    out = [
        "// Generated by tools/l10n/arb_to_native.py from the Flutter ARB files. Do not edit by hand.",
        "// swiftlint:disable all",
        "",
        "public extension LKey {",
    ]
    for key in sorted(keys):
        note = f"  // {len(orders[key])} argument(s): {', '.join(orders[key])}" if orders[key] else ""
        out.append(f'    static let {swift_member(key)} = LKey("{key}"){note}')
    out.append("}")
    IOS_KEYS.parent.mkdir(parents=True, exist_ok=True)
    IOS_KEYS.write_text("\n".join(out) + "\n", encoding="utf-8")

    print(f"{len(keys)} keys x {len(LANGUAGES)} languages")
    print(f"{sum(1 for k in keys if orders[k])} keys take arguments")
    renamed = {k: v for k, v in names.items() if v == k.lower() + "_label" and k.lower() in JVM_KEYWORDS}
    if renamed:
        print("Android names changed because they are keywords:", renamed)
    swift_renamed = {k: swift_member(k) for k in keys if swift_member(k).strip("`") != k}
    if swift_renamed:
        print("Swift names changed because they cannot follow a dot:", swift_renamed)
    for problem in problems:
        print("PROBLEM:", problem)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
