import { cn } from "@/lib/cn";
import { isRtlLang, type ContentLang } from "@/lib/content/languages";

/**
 * How rich text looks: in the editor, in the preview and on the details pages, so the preview is
 * exactly what people see. Also keeps the old editor's alignment and indent classes.
 */
export const RICH_TEXT_CLASS = cn(
  "text-body text-fg break-words",
  "[&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
  "[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-title [&_h1]:font-bold",
  "[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-heading [&_h2]:font-bold",
  "[&_h3]:mt-3 [&_h3]:mb-2 [&_h3]:text-body [&_h3]:font-bold",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:ps-6 [&_li]:my-1 [&_li>p]:my-0",
  "[&_a]:font-medium [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4",
  "[&_blockquote]:my-2 [&_blockquote]:border-s-4 [&_blockquote]:border-outline-strong [&_blockquote]:ps-4",
  "[&_img]:my-2 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-control",
  "[&_.ql-align-center]:text-center [&_.ql-align-right]:text-right [&_.ql-align-justify]:text-justify",
  "[&_.ql-indent-1]:ps-8 [&_.ql-indent-2]:ps-16 [&_.ql-indent-3]:ps-24 [&_.ql-direction-rtl]:[direction:rtl]",
);

/**
 * Shows HTML that the server has already cleaned (`cleanHtml` in server/sanitize.ts, or the
 * preview action). Never pass anything else.
 */
export function HtmlView({ html, lang, className }: { html: string; lang: ContentLang; className?: string }) {
  return (
    <div
      lang={lang}
      dir={isRtlLang(lang) ? "rtl" : "ltr"}
      className={cn(RICH_TEXT_CLASS, className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
