import "server-only";

import sanitize from "sanitize-html";

/*
 * Rich text from the server (news, announcements, policies, emails, website pages) is cleaned here
 * before any page shows it: only the formatting the old editor could make is kept (headings, bold,
 * italic, underline, lists, links, pictures and the old editor's alignment and indent classes).
 * Scripts, styles, event handlers, frames and unknown addresses are dropped. The old panel showed
 * this HTML without cleaning it (inventory §1 and §2, "renders HTML unsanitized").
 */

const IMAGE_SOURCE = /^(https:\/\/[^\s"'<>]+|data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+)$/i;
const QUILL_CLASSES = [/^ql-align-(center|right|justify)$/, /^ql-indent-[1-8]$/, /^ql-direction-rtl$/];

const options: sanitize.IOptions = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "ul", "ol", "li", "a", "img", "blockquote"],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt"],
  },
  allowedClasses: { p: QUILL_CLASSES, li: QUILL_CLASSES, h1: QUILL_CLASSES, h2: QUILL_CLASSES, h3: QUILL_CLASSES },
  allowedSchemes: ["https", "http", "mailto"],
  allowedSchemesByTag: { img: ["https", "data"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...(attribs.href ? { href: attribs.href } : {}), target: "_blank", rel: "noopener noreferrer nofollow" },
    }),
    img: (tagName, attribs) => {
      const src = (attribs.src ?? "").trim();
      const kept: sanitize.Attributes = IMAGE_SOURCE.test(src) ? { src, alt: attribs.alt ?? "" } : {};
      return { tagName, attribs: kept };
    },
  },
  exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
};

/** Safe HTML to show with `dangerouslySetInnerHTML`. */
export function cleanHtml(html: string): string {
  if (typeof html !== "string" || !html.trim()) return "";
  return sanitize(html, options).trim();
}
