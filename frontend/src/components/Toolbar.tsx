import type { Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import type { ReactNode } from 'react'
import { shortcut } from '../lib/format'

type BlockType = 'paragraph' | 'h1' | 'h2' | 'h3'

interface Props {
  editor: Editor
  disabled: boolean
}

export default function Toolbar({ editor, disabled }: Props) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      block: (e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'paragraph') as BlockType,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  })

  const setBlock = (value: BlockType) => {
    const chain = editor.chain().focus()
    if (value === 'paragraph') chain.setParagraph().run()
    else chain.setHeading({ level: Number(value[1]) as 1 | 2 | 3 }).run()
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      aria-disabled={disabled}
      className={`flex flex-wrap items-center gap-0.5 rounded-full bg-slate-100 px-2 py-1 ${disabled ? 'opacity-50' : ''}`}
    >
      <Btn label="Undo" keys="Mod+Z" disabled={disabled || !s.canUndo} onClick={() => editor.chain().focus().undo().run()}>
        <Icon d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
      </Btn>
      <Btn label="Redo" keys="Mod+Shift+Z" disabled={disabled || !s.canRedo} onClick={() => editor.chain().focus().redo().run()}>
        <Icon d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
      </Btn>

      <Divider />

      <label className="sr-only" htmlFor="block-type">
        Text style
      </label>
      <select
        id="block-type"
        value={s.block}
        disabled={disabled}
        onChange={(e) => setBlock(e.target.value as BlockType)}
        className="h-8 rounded-md bg-transparent px-2 text-sm text-slate-700 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed"
      >
        <option value="paragraph">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>

      <Divider />

      <Btn label="Bold" keys="Mod+B" active={s.bold} disabled={disabled} onClick={() => editor.chain().focus().toggleBold().run()}>
        <span className="text-[15px] font-bold">B</span>
      </Btn>
      <Btn label="Italic" keys="Mod+I" active={s.italic} disabled={disabled} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <span className="font-serif text-[16px] italic">I</span>
      </Btn>
      <Btn label="Underline" keys="Mod+U" active={s.underline} disabled={disabled} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <span className="text-[15px] underline underline-offset-2">U</span>
      </Btn>

      <Divider />

      <Btn label="Bulleted list" keys="Mod+Shift+8" active={s.bulletList} disabled={disabled} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <Icon d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
      </Btn>
      <Btn label="Numbered list" keys="Mod+Shift+7" active={s.orderedList} disabled={disabled} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <Icon d="M10 6h10M10 12h10M10 18h10M4 4.5h1v4M4 8.5h2M4 14.5c0-.8.6-1.3 1.2-1.3s1.1.5 1.1 1.1c0 1-2.3 1.7-2.3 3.2h2.4" />
      </Btn>
    </div>
  )
}

function Btn({
  label,
  keys,
  active = false,
  disabled,
  onClick,
  children,
}: {
  label: string
  keys: string
  active?: boolean
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  const tip = `${label} (${shortcut(keys)})`
  return (
    <button
      type="button"
      title={tip}
      aria-label={tip}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault() /* keep the editor selection */}
      onClick={onClick}
      className={`grid h-8 w-8 place-items-center rounded-md text-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:text-slate-400 ${
        active ? 'bg-blue-100 text-blue-800' : 'enabled:hover:bg-slate-200'
      }`}
    >
      {children}
    </button>
  )
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-slate-300" aria-hidden />
}
