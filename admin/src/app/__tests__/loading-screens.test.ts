import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/*
 * Every signed-in page shows its loading screen the moment it is opened (PageLoading), so the
 * click is answered at once while the data comes from the server. That needs a loading.tsx next
 * to each page.tsx in the three panels.
 */
const lng = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "[lng]");
const panels = ["(app)", "company", "site"];

function pageFolders(dir: string): string[] {
  const found = existsSync(path.join(dir, "page.tsx")) ? [dir] : [];
  for (const name of readdirSync(dir)) {
    const child = path.join(dir, name);
    if (statSync(child).isDirectory() && !name.startsWith("_")) found.push(...pageFolders(child));
  }
  return found;
}

describe("loading screens", () => {
  const folders = panels.flatMap((panel) => pageFolders(path.join(lng, panel)));

  it("finds the panels' pages", () => {
    expect(folders.length).toBeGreaterThan(200);
  });

  it("gives every page in the panels a loading screen", () => {
    const missing = folders.filter((dir) => !existsSync(path.join(dir, "loading.tsx")));
    expect(missing.map((dir) => path.relative(lng, dir))).toEqual([]);
  });

  it("uses the shared loading screen", () => {
    const other = folders.filter(
      (dir) => !readFileSync(path.join(dir, "loading.tsx"), "utf8").includes('from "@/components/shell/page-loading"'),
    );
    expect(other.map((dir) => path.relative(lng, dir))).toEqual([]);
  });
});
