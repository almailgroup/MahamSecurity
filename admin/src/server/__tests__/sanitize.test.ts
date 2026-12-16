import { describe, expect, it } from "vitest";

import { cleanHtml } from "../sanitize";

describe("cleanHtml", () => {
  it("keeps the formatting the editor makes", () => {
    const html = '<h2>Title</h2><p class="ql-align-right">A <strong>bold</strong> <em>word</em> and <u>more</u></p><ul><li>One</li></ul>';
    expect(cleanHtml(html)).toBe(html);
  });

  it("drops scripts, styles, frames and event handlers", () => {
    expect(cleanHtml('<p onclick="alert(1)">Hi</p><script>alert(1)</script><style>p{}</style><iframe src="https://x.test"></iframe>')).toBe(
      "<p>Hi</p>",
    );
    expect(cleanHtml('<img src="x" onerror="alert(1)">')).toBe("");
    expect(cleanHtml('<p class="evil ql-indent-2" style="color:red">x</p>')).toBe('<p class="ql-indent-2">x</p>');
  });

  it("allows only safe link and picture addresses", () => {
    expect(cleanHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a target="_blank" rel="noopener noreferrer nofollow">x</a>');
    expect(cleanHtml('<a href="https://example.com">x</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">x</a>',
    );
    expect(cleanHtml('<img src="data:image/png;base64,iVBORw0KGgo=">')).toBe('<img src="data:image/png;base64,iVBORw0KGgo=" alt="" />');
    expect(cleanHtml('<img src="data:text/html;base64,PHNjcmlwdD4=">')).toBe("");
    expect(cleanHtml('<img src="http://plain.test/a.png">')).toBe("");
  });

  it("gives an empty string for nothing", () => {
    expect(cleanHtml("")).toBe("");
    expect(cleanHtml(undefined as unknown as string)).toBe("");
  });
});
