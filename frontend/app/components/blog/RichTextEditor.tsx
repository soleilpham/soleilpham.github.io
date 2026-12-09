import { useContext, useEffect, useRef, useState } from "react";
import {
  EditorContent, Extension, Node, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState,
  type Editor as TipTap, type NodeViewProps,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import type { BlogReference, RichNode } from "../../blog";
import { RefsContext, TEXT_COLORS, citeNumber } from "../../blog/rich";

/** Inline [n] citation pointing at an entry in the post's reference list. */
const Citation = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() { return { ref: { default: null } }; },
  parseHTML() { return [{ tag: "sup[data-cite]", getAttrs: (el) => ({ ref: (el as HTMLElement).dataset.cite }) }]; },
  renderHTML({ node }) { return ["sup", { "data-cite": node.attrs.ref, class: "cite" }, "[*]"]; },
  addNodeView() { return ReactNodeViewRenderer(CitationView, { as: "span" }); },
});

function CitationView({ node, selected }: NodeViewProps) {
  const refs = useContext(RefsContext);
  const n = citeNumber(refs, node.attrs.ref);
  return (
    <NodeViewWrapper as="sup" className={`cite ${selected ? "rounded bg-brand-amber/40" : ""}`}>
      <a contentEditable={false} title={n ? refs[n - 1].text || "Empty reference" : "Reference was removed"}>{n ? `[${n}]` : "[?]"}</a>
    </NodeViewWrapper>
  );
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl+";
const SHIFT = isMac ? "⇧" : "Shift+";

type Panel = "link" | "cite" | "color" | "help" | null;

type Props = {
  doc?: RichNode;
  onChange: (doc: RichNode) => void;
  refs: BlogReference[];
  addRef: () => string; // creates an empty reference, returns its id
  /** Images pasted or dropped into the text become an Images block right after it. */
  onImages: (files: File[]) => void;
};

export function RichTextEditor({ doc, onChange, refs, addRef, onImages }: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const openLink = useRef(() => {});
  const imagesCb = useRef(onImages);
  imagesCb.current = onImages;

  const takeImages = (files: FileList | null | undefined) => {
    const imgs = Array.from(files ?? []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!imgs.length) return false;
    imagesCb.current(imgs);
    return true;
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false, codeBlock: false, horizontalRule: false, strike: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer", target: null } },
      }),
      Highlight, // ⌘⇧H
      TextStyle,
      Color,
      Citation,
      Extension.create({
        name: "extraShortcuts",
        addKeyboardShortcuts() {
          return {
            "Mod-k": () => { openLink.current(); return true; },
            "Mod-\\": () => this.editor.chain().focus().unsetAllMarks().clearNodes().run(),
          };
        },
      }),
    ],
    content: doc ?? { type: "doc", content: [{ type: "paragraph" }] },
    editorProps: {
      attributes: { class: "rich min-h-[6rem] px-1 py-2 focus:outline-none", "aria-label": "Text", "aria-multiline": "true" },
      handlePaste: (_v, e) => takeImages(e.clipboardData?.files),
      handleDrop: (_v, e) => { const de = e as DragEvent; if (takeImages(de.dataTransfer?.files)) { de.preventDefault(); return true; } return false; },
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as RichNode),
  });
  openLink.current = () => setPanel("link");

  if (!editor) return <div className="rich min-h-[6rem]" />;
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));
  const close = () => { setPanel(null); editor.commands.focus(); };
  return (
    <div>
      <Toolbar editor={editor} panel={panel} toggle={toggle} />
      {panel === "link" && <LinkBar editor={editor} close={close} />}
      {panel === "color" && <ColorBar editor={editor} close={close} />}
      {panel === "help" && <HelpBar close={close} />}
      {panel === "cite" && (
        <CiteBar refs={refs} close={close}
                 pick={(id) => { editor.chain().focus().insertContent({ type: "citation", attrs: { ref: id } }).run(); setPanel(null); }}
                 addNew={() => { const id = addRef(); editor.chain().focus().insertContent({ type: "citation", attrs: { ref: id } }).run(); setPanel(null); }} />
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

// ─── Toolbar ────────────────────────────────────────────────────────────────

function Toolbar({ editor, panel, toggle }: { editor: TipTap; panel: Panel; toggle: (p: Panel) => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"),
      highlight: e.isActive("highlight"), link: e.isActive("link"),
      h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"), ol: e.isActive("orderedList"), quote: e.isActive("blockquote"),
      color: (e.getAttributes("textStyle").color as string | undefined) ?? null,
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  return (
    <div role="toolbar" aria-label="Text formatting"
         className="opacity-40 transition-opacity group-hover:opacity-70 group-focus-within:!opacity-100 sticky top-14 z-10 -mx-1 mb-1 flex flex-wrap items-center gap-0.5 rounded-xl border border-brand-lavender/50 bg-white/95 p-1 backdrop-blur">
      <Group>
        <Btn label={`Undo (${MOD}Z)`} disabled={!s.canUndo} onClick={() => c().undo().run()}>↶</Btn>
        <Btn label={`Redo (${MOD}${SHIFT}Z)`} disabled={!s.canRedo} onClick={() => c().redo().run()}>↷</Btn>
      </Group>
      <Group>
        <Btn on={s.bold} label={`Bold (${MOD}B)`} onClick={() => c().toggleBold().run()}><b>B</b></Btn>
        <Btn on={s.italic} label={`Italic (${MOD}I)`} onClick={() => c().toggleItalic().run()}><i className="font-serif text-[1.05rem]">I</i></Btn>
        <Btn on={s.underline} label={`Underline (${MOD}U)`} onClick={() => c().toggleUnderline().run()}><u>U</u></Btn>
        <Btn on={s.highlight} label={`Highlight (${MOD}${SHIFT}H)`} onClick={() => c().toggleHighlight().run()}>
          <span className="rounded-sm bg-brand-amber/60 px-1 text-sm font-semibold">H</span>
        </Btn>
        <Btn on={panel === "color" || !!s.color} label="Text color" onClick={() => toggle("color")}>
          <span className="flex flex-col items-center leading-none">
            <span className="text-sm font-bold">A</span>
            <span className="mt-0.5 h-1 w-4 rounded-full" style={{ background: s.color ?? "#334155" }} />
          </span>
        </Btn>
        <Btn on={s.link || panel === "link"} label={`Link (${MOD}K)`} onClick={() => toggle("link")}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
        </Btn>
        <Btn label={`Clear formatting (${MOD}\\)`} onClick={() => c().unsetAllMarks().clearNodes().run()}>
          <span className="relative text-sm">T<span className="absolute -right-1 bottom-0 text-[0.6rem] text-brand-coral">✕</span></span>
        </Btn>
      </Group>
      <Group>
        <Btn on={s.h2} label="Heading" onClick={() => c().toggleHeading({ level: 2 }).run()}><span className="text-sm font-extrabold">H1</span></Btn>
        <Btn on={s.h3} label="Subheading" onClick={() => c().toggleHeading({ level: 3 }).run()}><span className="text-xs font-bold">H2</span></Btn>
        <Btn on={s.ul} label="Bulleted list" onClick={() => c().toggleBulletList().run()}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="4" cy="6" r="1.4" fill="currentColor" /><circle cx="4" cy="12" r="1.4" fill="currentColor" /><circle cx="4" cy="18" r="1.4" fill="currentColor" /><path d="M9 6h12M9 12h12M9 18h12" /></svg>
        </Btn>
        <Btn on={s.ol} label="Numbered list" onClick={() => c().toggleOrderedList().run()}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><text x="1" y="8" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">1</text><text x="1" y="15" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">2</text><text x="1" y="22" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">3</text><path d="M9 6h12M9 12h12M9 18h12" /></svg>
        </Btn>
        <Btn on={s.quote} label="Quote" onClick={() => c().toggleBlockquote().run()}><span className="text-lg leading-none">❝</span></Btn>
      </Group>
      <Group last>
        <Btn on={panel === "cite"} label="Cite a reference" onClick={() => toggle("cite")}><span className="text-xs font-bold">[1]</span></Btn>
        <Btn on={panel === "help"} label="Keyboard shortcuts" onClick={() => toggle("help")}><span className="text-sm font-semibold">?</span></Btn>
      </Group>
    </div>
  );
}

function Group({ children, last }: { children: React.ReactNode; last?: boolean }) {
  return <div className={`flex items-center gap-0.5 ${last ? "" : "border-r border-brand-lavender/50 pr-1 mr-0.5"}`}>{children}</div>;
}

function Btn({ on = false, disabled, label, onClick, children }: { on?: boolean; disabled?: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={disabled}
            onMouseDown={(e) => e.preventDefault()} /* keep the text selection */
            onClick={onClick}
            className={`grid h-8 min-w-8 place-items-center rounded-lg px-1.5 text-slate-700 transition-colors disabled:opacity-30 ${on ? "bg-brand-purple/15 text-brand-purple" : "hover:bg-slate-100"}`}>
      {children}
    </button>
  );
}

// ─── Panels (one at a time, directly under the toolbar) ─────────────────────

const panelCls = "mb-2 rounded-xl border border-brand-purple/30 bg-brand-purple/[0.04] p-2";
const panelBtn = "rounded-lg bg-brand-purple px-3 py-1.5 text-sm font-semibold text-white";
const panelCancel = "px-2 text-sm text-slate-500 hover:text-slate-800";

function LinkBar({ editor, close }: { editor: TipTap; close: () => void }) {
  const existing = (editor.getAttributes("link").href as string | undefined) ?? "";
  const [url, setUrl] = useState(existing);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);
  const apply = () => {
    const u = url.trim();
    if (!u) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else {
      const href = /^(https?:|mailto:|\/|#)/i.test(u) ? u : `https://${u}`;
      if (editor.state.selection.empty && !editor.isActive("link")) {
        editor.chain().focus().insertContent({ type: "text", text: u, marks: [{ type: "link", attrs: { href } }] }).run();
      } else editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    close();
  };
  return (
    <div className={`${panelCls} flex flex-wrap items-center gap-2`}>
      <input ref={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a link, e.g. https://…"
             aria-label="Link address"
             onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } if (e.key === "Escape") close(); }}
             className="min-w-56 flex-1 rounded-lg border border-brand-lavender/70 bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-purple focus:outline-none" />
      <button type="button" onClick={apply} className={panelBtn}>{url.trim() ? "Apply" : "Remove link"}</button>
      {existing && <a href={existing} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-purple underline">Open</a>}
      <button type="button" onClick={close} className={panelCancel}>Cancel</button>
    </div>
  );
}

function ColorBar({ editor, close }: { editor: TipTap; close: () => void }) {
  const current = ((editor.getAttributes("textStyle").color as string | undefined) ?? "").toLowerCase();
  const pick = (v: string | null) => { (v ? editor.chain().focus().setColor(v) : editor.chain().focus().unsetColor()).run(); close(); };
  return (
    <div className={`${panelCls} flex flex-wrap items-center gap-2`} role="group" aria-label="Text color">
      <span className="px-1 text-xs font-semibold text-slate-500">Text color</span>
      <Swatch label="Default" color="#334155" on={!current} onClick={() => pick(null)} />
      {TEXT_COLORS.map((c) => <Swatch key={c.value} label={c.name} color={c.value} on={current === c.value.toLowerCase()} onClick={() => pick(c.value)} />)}
      <button type="button" onClick={close} className={`${panelCancel} ml-auto`}>Close</button>
    </div>
  );
}

function Swatch({ label, color, on, onClick }: { label: string; color: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick} aria-pressed={on}
            className={`flex items-center gap-1.5 rounded-full border bg-white py-1 pl-1 pr-2.5 text-sm ${on ? "border-brand-purple ring-2 ring-brand-purple/20" : "border-brand-lavender/60 hover:border-slate-400"}`}>
      <span className="h-5 w-5 rounded-full" style={{ background: color }} />
      <span style={{ color }} className="font-semibold">{label}</span>
    </button>
  );
}

function CiteBar({ refs, pick, addNew, close }: { refs: BlogReference[]; pick: (id: string) => void; addNew: () => void; close: () => void }) {
  return (
    <div className={panelCls}>
      <p className="px-1 pb-1.5 text-xs font-semibold text-slate-500">Insert a citation where the cursor is</p>
      <div className="flex flex-col gap-1">
        {refs.map((r, i) => (
          <button key={r.id} type="button" onClick={() => pick(r.id)}
                  className="flex gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-white">
            <span className="font-semibold text-brand-purple">[{i + 1}]</span>
            <span className="line-clamp-1">{r.text || <em className="text-slate-400">Empty reference</em>}</span>
          </button>
        ))}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={addNew} className={panelBtn}>＋ New reference</button>
          <button type="button" onClick={close} className={panelCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  [`${MOD}B`, "Bold"], [`${MOD}I`, "Italic"], [`${MOD}U`, "Underline"], [`${MOD}${SHIFT}H`, "Highlight"],
  [`${MOD}K`, "Link"], [`${MOD}\\`, "Clear formatting"], [`${MOD}Z / ${MOD}${SHIFT}Z`, "Undo / redo"], [`${MOD}S`, "Save draft now"],
  ["## + space", "Heading"], ["### + space", "Subheading"], ["- + space", "Bulleted list"], ["1. + space", "Numbered list"],
  ["> + space", "Quote"], ["Paste / drop an image", "Adds it below this text"],
];

function HelpBar({ close }: { close: () => void }) {
  return (
    <div className={panelCls}>
      <div className="grid gap-x-6 gap-y-1 px-1 py-1 text-sm sm:grid-cols-2">
        {SHORTCUTS.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <span className="text-slate-600">{v}</span>
            <kbd className="whitespace-nowrap rounded border border-brand-lavender/70 bg-white px-1.5 font-sans text-xs text-slate-700">{k}</kbd>
          </div>
        ))}
      </div>
      <div className="text-right"><button type="button" onClick={close} className={panelCancel}>Close</button></div>
    </div>
  );
}
