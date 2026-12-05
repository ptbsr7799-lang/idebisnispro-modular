
"use client";

import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import "./rich-text-editor.css";

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export default function RichTextEditor({
  value,
  onChange,
  disabled = false,
}: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Image.configure({
        allowBase64: false,
        HTMLAttributes: { class: "article-editor-image" },
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: { class: "article-editor-table" },
      }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder: "Mulai menulis artikel profesional di sini...",
      }),
    ],
    content: value || "",
    editable: !disabled,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: "article-editor-prose",
        "aria-label": "Konten artikel",
      },

      handlePaste: (view, event) => {
        const clipboard = event.clipboardData;
        if (!clipboard) return false;

        // HTML tabel dari Word atau sumber web ditangani
        // oleh mekanisme paste bawaan Tiptap.
        const html = clipboard.getData("text/html");
        if (html && /<table[\s>]/i.test(html)) {
          return false;
        }

        const text = clipboard.getData("text/plain");

        // Hanya ubah teks menjadi tabel jika berisi pemisah kolom TAB.
        if (!text || !text.includes("\t")) {
          return false;
        }

        const lines = text
          .replace(/\r/g, "")
          .split("\n")
          .filter((line) => line.trim().length > 0);

        if (!lines.length) return false;

        const data = lines.map((line) => line.split("\t"));
        const columnCount = Math.max(
          ...data.map((row) => row.length),
        );

        if (columnCount < 2) return false;

        const schema = view.state.schema;
        const tableType = schema.nodes.table;
        const rowType = schema.nodes.tableRow;
        const headerType = schema.nodes.tableHeader;
        const cellType = schema.nodes.tableCell;
        const paragraphType = schema.nodes.paragraph;

        if (
          !tableType ||
          !rowType ||
          !headerType ||
          !cellType ||
          !paragraphType
        ) {
          return false;
        }

        const rows = data.map((row, rowIndex) => {
          const cells = Array.from(
            { length: columnCount },
            (_, columnIndex) => {
              const cellText = (row[columnIndex] || "").trim();
              const paragraph = paragraphType.create(
                null,
                cellText ? schema.text(cellText) : undefined,
              );

              const cellTypeForRow =
                rowIndex === 0 ? headerType : cellType;

              return cellTypeForRow.create(null, paragraph);
            },
          );

          return rowType.create(null, cells);
        });

        const table = tableType.create(null, rows);
        const transaction =
          view.state.tr.replaceSelectionWith(table);

        view.dispatch(transaction);
        return true;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;

    if (editor.getHTML() !== value) {
      editor.commands.setContent(value || "", {
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="article-editor-loading">
        Menyiapkan editor...
      </div>
    );
  }

  function insertLink() {
    if (!editor) return;

    const previousUrl = editor.getAttributes("link").href as
      | string
      | undefined;

    const url = window.prompt(
      "Masukkan URL tautan (kosongkan untuk menghapus tautan):",
      previousUrl || "https://",
    );

    if (url === null) return;

    if (!url.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    try {
      const parsed = new URL(url.trim());

      if (!["https:", "http:", "mailto:"].includes(parsed.protocol)) {
        window.alert("Gunakan tautan HTTP, HTTPS, atau email.");
        return;
      }

      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({
          href: url.trim(),
          target: "_blank",
          rel: "noopener noreferrer nofollow",
        })
        .run();
    } catch {
      window.alert("URL tautan tidak valid.");
    }
  }

  function insertImage() {
    if (!editor) return;

    const url = window.prompt(
      "Masukkan URL gambar (HTTP/HTTPS):",
      "https://",
    );

    if (url === null || !url.trim()) return;

    try {
      const parsed = new URL(url.trim());

      if (!["https:", "http:"].includes(parsed.protocol)) {
        window.alert("URL gambar harus menggunakan HTTP atau HTTPS.");
        return;
      }

      editor
        .chain()
        .focus()
        .setImage({ src: url.trim(), alt: "Gambar artikel" })
        .run();
    } catch {
      window.alert("URL gambar tidak valid.");
    }
  }

  function insertTable() {
    if (!editor) return;

    editor
      .chain()
      .focus()
      .insertTable({
        rows: 3,
        cols: 4,
        withHeaderRow: true,
      })
      .run();
  }

  const button = (
    label: string,
    title: string,
    active: boolean,
    action: () => void,
  ) => (
    <button
      key={title}
      type="button"
      title={title}
      disabled={disabled}
      className={`article-editor-tool${active ? " is-active" : ""}`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {label}
    </button>
  );

  return (
    <div className="article-rich-editor">
      <div className="article-editor-toolbar">
        {button("B", "Teks tebal", editor.isActive("bold"), () =>
          editor.chain().focus().toggleBold().run()
        )}

        {button("I", "Teks miring", editor.isActive("italic"), () =>
          editor.chain().focus().toggleItalic().run()
        )}

        {button("S", "Teks coret", editor.isActive("strike"), () =>
          editor.chain().focus().toggleStrike().run()
        )}

        {button("H2", "Heading 2", editor.isActive("heading", { level: 2 }), () =>
          editor.chain().focus().toggleHeading({ level: 2 }).run()
        )}

        {button("H3", "Heading 3", editor.isActive("heading", { level: 3 }), () =>
          editor.chain().focus().toggleHeading({ level: 3 }).run()
        )}

        {button("Paragraf", "Paragraf", editor.isActive("paragraph"), () =>
          editor.chain().focus().setParagraph().run()
        )}

        {button("• Daftar", "Daftar berpoin", editor.isActive("bulletList"), () =>
          editor.chain().focus().toggleBulletList().run()
        )}

        {button("1. Daftar", "Daftar bernomor", editor.isActive("orderedList"), () =>
          editor.chain().focus().toggleOrderedList().run()
        )}

        {button("Kutip", "Kutipan", editor.isActive("blockquote"), () =>
          editor.chain().focus().toggleBlockquote().run()
        )}

        {button("Tautan", "Tambah tautan", editor.isActive("link"), insertLink)}

        <button
          type="button"
          className="article-editor-tool"
          disabled={disabled}
          onClick={insertImage}
        >
          + Gambar
        </button>

        <button
          type="button"
          className="article-editor-tool article-editor-table-button"
          disabled={disabled}
          title="Sisipkan tabel empat kolom"
          onMouseDown={(event) => event.preventDefault()}
          onClick={insertTable}
        >
          + Tabel 4×3
        </button>

        {button("↶", "Urungkan", false, () =>
          editor.chain().focus().undo().run()
        )}

        {button("↷", "Ulangi", false, () =>
          editor.chain().focus().redo().run()
        )}
      </div>

      <EditorContent editor={editor} />

      <div className="article-editor-footer">
        Format teks, heading, daftar, kutipan, tautan, gambar melalui URL,
        dan tabel. Untuk menempelkan tabel, salin sel tabel dari Excel
        atau sumber yang menyediakan data kolom bertab.
      </div>
    </div>
  );
}
