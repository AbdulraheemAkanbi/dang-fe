"use client";

import { Placeholder } from "@tiptap/extensions";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface RichTextEditorProps {
  /** HTML. Only read on mount; remount (change `key`) to load different content. */
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  invalid?: boolean;
  label: string;
  /** Overrides the editing area's minimum height, e.g. `min-h-[64px]`. */
  contentClassName?: string;
}

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()} // keep the editor selection
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-md text-xs font-semibold text-ink-muted hover:bg-black/5",
        active && "bg-brand-50 text-brand-500"
      )}
    >
      {children}
    </button>
  );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-line" />;
const icon = (Icon: LucideIcon) => <Icon className="size-4" />;

function normalizeUrl(input: string): string | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(input)
    ? input
    : `https://${input}`;
  try {
    const url = new URL(withScheme);
    return ["http:", "https:", "mailto:"].includes(url.protocol)
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function setLink(editor: Editor) {
  const previous =
    (editor.getAttributes("link").href as string | undefined) ?? "";
  const input = window.prompt("Link URL (leave empty to remove)", previous);
  if (input === null) return;
  const chain = editor.chain().focus().extendMarkRange("link");
  if (input.trim() === "") {
    chain.unsetLink().run();
    return;
  }
  const href = normalizeUrl(input.trim());
  if (href) chain.setLink({ href }).run();
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  invalid,
  label,
  contentClassName,
}: RichTextEditorProps) {
  const editor = useEditor({
    immediatelyRender: false, // required for SSR
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        link: { openOnClick: false },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
      }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: cn("rich-text min-h-[170px] px-4 py-3 text-sm outline-none", contentClassName),
        "aria-label": label,
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });

  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e?.isActive("heading", { level: 1 }) ?? false,
      h2: e?.isActive("heading", { level: 2 }) ?? false,
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
      bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false,
      link: e?.isActive("link") ?? false,
    }),
  });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-white focus-within:border-brand-500",
        invalid ? "border-danger" : "border-line"
      )}
    >
      <div
        role="toolbar"
        aria-label="Text formatting"
        className="flex flex-wrap items-center gap-0.5 border-b border-line px-2 py-1.5"
      >
        <ToolbarButton
          label="Heading 1"
          active={active?.h1}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 1 }).run()
          }
        >
          H1
        </ToolbarButton>
        <ToolbarButton
          label="Heading 2"
          active={active?.h2}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          H2
        </ToolbarButton>
        <Divider />
        <ToolbarButton
          label="Bold"
          active={active?.bold}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          {icon(Bold)}
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={active?.italic}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          {icon(Italic)}
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          active={active?.underline}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        >
          {icon(Underline)}
        </ToolbarButton>
        <Divider />
        <ToolbarButton
          label="Bulleted list"
          active={active?.bullet}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          {icon(List)}
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={active?.ordered}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          {icon(ListOrdered)}
        </ToolbarButton>
        <Divider />
        <ToolbarButton
          label="Link"
          active={active?.link}
          onClick={() => editor && setLink(editor)}
        >
          {icon(Link2)}
        </ToolbarButton>
        <ToolbarButton
          label="Clear formatting"
          onClick={() =>
            editor?.chain().focus().unsetAllMarks().clearNodes().run()
          }
        >
          {icon(RemoveFormatting)}
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
