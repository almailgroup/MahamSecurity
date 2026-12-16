import { describe, expect, it } from "vitest";

import { ar } from "../ar/index";
import { locales } from "../config";
import { getDictionary } from "../dictionaries";
import { en } from "../en/index";

type Node = string | { [key: string]: Node };

function isPluralObject(value: Node): boolean {
  return typeof value === "object" && typeof value.other === "string";
}

/** Dotted paths of every text. Plural objects count as one text. */
function leafKeys(node: Node, prefix = ""): string[] {
  if (typeof node === "string" || isPluralObject(node)) return [prefix];
  return Object.entries(node).flatMap(([key, value]) => leafKeys(value, prefix ? `${prefix}.${key}` : key));
}

function leafValues(node: Node): string[] {
  if (typeof node === "string") return [node];
  return Object.values(node).flatMap(leafValues);
}

const englishKeys = leafKeys(en as unknown as Node).sort();

describe("dictionaries", () => {
  it("Arabic has exactly the same keys as English", () => {
    const arabicKeys = leafKeys(ar as unknown as Node).sort();
    const missing = englishKeys.filter((key) => !arabicKeys.includes(key));
    const extra = arabicKeys.filter((key) => !englishKeys.includes(key));
    expect({ missing, extra }).toEqual({ missing: [], extra: [] });
  });

  it.each(locales)("%s: every language has a dictionary with the English keys", (locale) => {
    expect(leafKeys(getDictionary(locale) as unknown as Node).sort()).toEqual(englishKeys);
  });

  it.each(locales)("%s: no text is empty", (locale) => {
    const empty = leafValues(getDictionary(locale) as unknown as Node).filter((value) => value.trim() === "");
    expect(empty).toEqual([]);
  });

  it("Arabic plural texts have every Arabic form", () => {
    const plurals: Node[] = [];
    const walk = (node: Node) => {
      if (typeof node === "string") return;
      if (isPluralObject(node)) plurals.push(node);
      else Object.values(node).forEach(walk);
    };
    walk(ar as unknown as Node);
    expect(plurals.length).toBeGreaterThan(0);
    for (const plural of plurals) {
      expect(Object.keys(plural).sort()).toEqual(["few", "many", "one", "other", "two", "zero"]);
    }
  });

  it("placeholders in Arabic match the English ones", () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    const lookup = (dict: Node, key: string) =>
      key.split(".").reduce<Node>((node, part) => (node as Record<string, Node>)[part], dict);
    for (const key of englishKeys) {
      const english = lookup(en as unknown as Node, key);
      const arabic = lookup(ar as unknown as Node, key);
      if (typeof english === "string" && typeof arabic === "string") {
        expect([key, placeholders(arabic)]).toEqual([key, placeholders(english)]);
      }
    }
  });
});
