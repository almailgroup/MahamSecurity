"use client";

import Image from "@tiptap/extension-image";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError, FieldHelp, TextField } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { cn } from "@/lib/cn";
import { normaliseEditorHtml, plainLength } from "@/lib/content/html";
import { isRtlLang, type ContentLang } from "@/lib/content/languages";

import { RICH_TEXT_CLASS } from "./html-view";

const LINK = /^(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+)$/i;

/**
 * The one text editor for news, announcements, policies, emails and website pages: headings, bold,
 * italic, underline, lists and links — what the old editor's toolbar had. Pictures already in old
 * text are kept (there is no button to add new ones, like before). Gives HTML; "" when empty.
 */
export function RichTextEditor({
  id,
  label,
  help,
  error,
  value,
  onChange,
  lang,
  max,
}: {
  /** The editable area's id, so a form can move focus to it. */
  id: string;
  label: string;
  help?: string;
  error?: string;
  value: string;
  onChange: (html: string) => void;
  /** The language the text is written in (direction and spelling). */
  lang: ContentLang;
  /** Shows "120 of 5000 characters" under the editor. */
  max?: number;
}) {
  const { t, formatNumber } = useI18n();
  const auto = useId();
  const labelId = `${auto}-label`;
  const helpId = help ? `${auto}-help` : undefined;
  const errorId = error ? `${auto}-error` : undefined;
  const countId = `${auto}-count`;
  const describedBy = [helpId, errorId, max ? countId : undefined].filter(Boolean).join(" ");
  const [linking, setLinking] = useState<string | null>(null);
  const [linkError, setLinkError] = useState("");
  const [length, setLength] = useState(() => plainLength(value));

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto"],
          defaultProtocol: "https",
          isAllowedUri: (url) => LINK.test(url),
          HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        },
      }),
      Image.configure({ allowBase64: true }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(error ? { "aria-invalid": "true" } : {}),
        lang,
        dir: isRtlLang(lang) ? "rtl" : "ltr",
        class: cn(RICH_TEXT_CLASS, "min-h-48 px-4 py-3 outline-none"),
      },
    },
    onUpdate: ({ editor: current }) => {
      const html = normaliseEditorHtml(current.getHTML());
      setLength(plainLength(html));
      onChange(html);
    },
  });

  const openLink = () => {
    if (!editor) return;
    setLinkError("");
    setLinking((editor.getAttributes("link").href as string | undefined) ?? "https://");
  };

  const applyLink = () => {
    if (!editor || linking === null) return;
    const href = linking.trim();
    if (!LINK.test(href)) {
      setLinkError(t("content.editor.linkInvalid"));
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    setLinking(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <span
        id={labelId}
        className="block text-label font-medium text-fg"
        onClick={() => editor?.commands.focus()}
      >
        {label}
      </span>
      <FieldHelp id={helpId}>{help}</FieldHelp>
      <div
        className={cn(
          "overflow-hidden rounded-control border-2 bg-surface focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus",
          error ? "border-danger-fg" : "border-outline-strong",
        )}
      >
        <Toolbar editor={editor} onLink={openLink} />
        {editor ? (
          <EditorContent editor={editor} />
        ) : (
          <div aria-hidden="true" className="min-h-48 px-4 py-3 text-fg-muted">
            {t("common.loading")}
          </div>
        )}
      </div>
      {linking !== null ? (
        <div className="flex flex-col gap-3 rounded-control border border-outline bg-surface-muted p-3 sm:flex-row sm:items-end">
          <TextField
            label={t("content.editor.linkLabel")}
            help={t("content.editor.linkHelp")}
            error={linkError || undefined}
            value={linking}
            onChange={(event) => setLinking(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
              if (event.key === "Escape") setLinking(null);
            }}
            dir="ltr"
            inputMode="url"
            autoComplete="off"
            autoFocus
            className="sm:flex-1"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="md" onClick={applyLink}>
              {t("content.editor.linkAdd")}
            </Button>
            {editor?.isActive("link") ? (
              <Button
                type="button"
                size="md"
                variant="secondary"
                icon={Link2Off}
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setLinking(null);
                }}
              >
                {t("content.editor.removeLink")}
              </Button>
            ) : null}
            <Button type="button" size="md" variant="ghost" onClick={() => setLinking(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      ) : null}
      {max ? (
        <p
          id={countId}
          className={cn("text-caption", length > max ? "font-semibold text-danger-fg" : "text-fg-muted")}
        >
          {t("content.editor.countOf", { count: formatNumber(length), max: formatNumber(max) })}
        </p>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

type Tool = {
  key: MessageKey;
  icon: LucideIcon;
  active?: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
  can?: (editor: Editor) => boolean;
};

const TOOLS: Tool[] = [
  {
    key: "content.editor.heading",
    icon: Heading2,
    active: (editor) => editor.isActive("heading", { level: 2 }),
    run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    key: "content.editor.subheading",
    icon: Heading3,
    active: (editor) => editor.isActive("heading", { level: 3 }),
    run: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    key: "content.editor.bold",
    icon: Bold,
    active: (editor) => editor.isActive("bold"),
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    key: "content.editor.italic",
    icon: Italic,
    active: (editor) => editor.isActive("italic"),
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    key: "content.editor.underline",
    icon: Underline,
    active: (editor) => editor.isActive("underline"),
    run: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
  {
    key: "content.editor.bulletList",
    icon: List,
    active: (editor) => editor.isActive("bulletList"),
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    key: "content.editor.orderedList",
    icon: ListOrdered,
    active: (editor) => editor.isActive("orderedList"),
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    key: "content.editor.clear",
    icon: RemoveFormatting,
    run: (editor) => editor.chain().focus().unsetAllMarks().clearNodes().run(),
  },
  {
    key: "content.editor.undo",
    icon: Undo2,
    run: (editor) => editor.chain().focus().undo().run(),
    can: (editor) => editor.can().undo(),
  },
  {
    key: "content.editor.redo",
    icon: Redo2,
    run: (editor) => editor.chain().focus().redo().run(),
    can: (editor) => editor.can().redo(),
  },
];

function Toolbar({ editor, onLink }: { editor: Editor | null; onLink: () => void }) {
  const { t } = useI18n();
  // Re-render the buttons when the selection or the text changes (pressed states).
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            active: TOOLS.map((tool) => tool.active?.(current) ?? false),
            can: TOOLS.map((tool) => tool.can?.(current) ?? true),
            link: current.isActive("link"),
          }
        : null,
  });

  return (
    <div
      role="toolbar"
      aria-label={t("content.editor.toolbar")}
      className="flex flex-wrap gap-1 border-b-2 border-outline bg-surface-muted p-1.5"
    >
      {TOOLS.slice(0, 7).map((tool, index) => (
        <ToolButton
          key={tool.key}
          label={t(tool.key)}
          icon={tool.icon}
          pressed={state?.active[index] ?? false}
          onClick={() => editor && tool.run(editor)}
        />
      ))}
      <ToolButton label={t("content.editor.link")} icon={Link2} pressed={state?.link ?? false} onClick={onLink} />
      {TOOLS.slice(7).map((tool, offset) => {
        const index = offset + 7;
        return (
          <ToolButton
            key={tool.key}
            label={t(tool.key)}
            icon={tool.icon}
            unavailable={state ? !state.can[index] : true}
            onClick={() => editor && tool.run(editor)}
          />
        );
      })}
    </div>
  );
}

function ToolButton({
  label,
  icon: Icon,
  pressed,
  unavailable,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  pressed?: boolean;
  /** Undo with nothing to undo: still focusable and named, it just does nothing. */
  unavailable?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-disabled={unavailable || undefined}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!unavailable) onClick();
      }}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-control border-2 px-2.5 text-caption font-semibold transition-colors",
        "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-focus",
        pressed ? "border-brand bg-selected text-on-selected" : "border-transparent text-fg hover:border-outline-strong",
        unavailable && "text-fg-muted",
      )}
    >
      <Icon aria-hidden="true" className="size-5 flex-none" strokeWidth={2.25} />
      <span>{label}</span>
    </button>
  );
}
