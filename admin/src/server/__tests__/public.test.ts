import { beforeEach, describe, expect, it, vi } from "vitest";

const publicApi = vi.fn();
vi.mock("../api/client", () => ({ publicApi: (...args: unknown[]) => publicApi(...args) }));
vi.mock("../settings", () => ({ getServerSettings: () => ({ imageBaseUrl: "https://files.example.com" }) }));

const { loadLegalText, loadPublicPass } = await import("../public");
const { cleanHtml } = await import("../sanitize");

/** A legal text as an attacker with the Admin's editor (or the database) could leave it. */
const HOSTILE = [
  "<h2>Privacy</h2>",
  '<p onclick="steal()">We keep <strong>your data</strong> safe.</p>',
  "<script>window.__maham_pwned = 1</script>",
  '<iframe src="https://evil.example"></iframe>',
  '<a href="javascript:alert(1)">Click</a>',
  '<a href="JaVaScRiPt:alert(1)">Caps</a>',
  '<a href="&#106;avascript:alert(1)">Encoded</a>',
  '<a href="data:text/html;base64,PHNjcmlwdD4=">Data</a>',
  '<a href="https://maham.example/help">Help</a>',
  '<img src="x" onerror="steal()">',
  '<svg><script>steal()</script></svg>',
  '<form action="https://evil.example"><input name="password"></form>',
  '<object data="https://evil.example/x"></object><embed src="https://evil.example/y">',
  '<p style="background:url(javascript:alert(1))">Styled</p>',
  "<style>body{display:none}</style>",
].join("");

describe("cleaning a public legal text", () => {
  it("keeps the words and formatting and drops anything that can run or post", () => {
    const html = cleanHtml(HOSTILE);
    for (const kept of ["<h2>Privacy</h2>", "<strong>your data</strong>", "Click", "Caps", "Encoded", "Styled", 'href="https://maham.example/help"']) {
      expect(html).toContain(kept);
    }
    for (const dropped of ["<script", "__maham_pwned", "onclick", "onerror", "<iframe", "javascript:", "avascript", "data:text", "<svg", "<form", "<input", "<object", "<embed", "style=", "<style", "display:none"]) {
      expect(html.toLowerCase()).not.toContain(dropped.toLowerCase());
    }
  });
});

describe("loading the public pages", () => {
  beforeEach(() => publicApi.mockReset());

  it("always asks for the text in the page's language and cleans it", async () => {
    publicApi.mockResolvedValue({ ok: true, data: { description: HOSTILE, type: 1, user: { email: "admin@example.com" } } });
    const result = await loadLegalText(1, "hi");
    expect(publicApi).toHaveBeenCalledWith("/cms/public-cms", { query: { type: 1 }, lang: "hi" });
    expect(result.ok).toBe(true);
    const html = result.ok ? result.html : "";
    expect(html).toContain("<h2>Privacy</h2>");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("admin@example.com");
  });

  it("gives an empty text when the page is not written, and a failure when the server cannot answer", async () => {
    publicApi.mockResolvedValueOnce({ ok: true, data: {} });
    expect(await loadLegalText(3, "en")).toEqual({ ok: true, html: "" });
    publicApi.mockResolvedValueOnce({ ok: false, status: null, error: { kind: "network" } });
    expect(await loadLegalText(3, "en")).toEqual({ ok: false });
  });

  it("reads a pass, and tells a missing pass from a server failure", async () => {
    publicApi.mockResolvedValueOnce({ ok: true, data: { visitor: { _id: "67c8a0000000000000000001", name: "Sara", mobile: "96550001111" } } });
    const found = await loadPublicPass("VS-261229-A1B2C3", "ar");
    expect(publicApi).toHaveBeenLastCalledWith("/visitor/public/pass/VS-261229-A1B2C3", { lang: "ar" });
    expect(found.kind).toBe("found");
    expect(JSON.stringify(found)).not.toContain("96550001111");
    publicApi.mockResolvedValueOnce({ ok: false, status: 404, error: { kind: "message", message: "Visitor not found" } });
    expect(await loadPublicPass("VS-000000-000000", "en")).toEqual({ kind: "missing" });
    publicApi.mockResolvedValueOnce({ ok: false, status: 503, error: { kind: "network" } });
    expect(await loadPublicPass("VS-000000-000000", "en")).toEqual({ kind: "failed" });
  });
});
