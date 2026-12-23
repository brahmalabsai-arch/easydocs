import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import { useEffect, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '../api/client'
import type { Doc } from '../api/types'
import RoleBadge from '../components/RoleBadge'
import SaveStatus from '../components/SaveStatus'
import ShareDialog from '../components/ShareDialog'
import Toolbar from '../components/Toolbar'
import { UserMenu } from '../components/TopBar'
import { useAuth } from '../hooks/useAuth'
import { useDocSaver } from '../hooks/useDocSaver'
import NotFoundPage from './NotFoundPage'

const NOT_FOUND_MESSAGE = "Document not found or you don't have access"
const TITLE_MAX = 200

type Loaded =
  | { kind: 'notfound' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; doc: Doc }
type LoadState = { kind: 'loading' } | Loaded

export default function EditorPage() {
  const { id } = useParams()
  const docId = Number(id)
  const validId = Number.isInteger(docId) && docId > 0
  // Result is tagged with the id it belongs to; anything else counts as "loading".
  const [result, setResult] = useState<{ id: number; state: Loaded } | null>(null)

  useEffect(() => {
    if (!validId) return
    let cancelled = false
    const settle = (state: Loaded) => !cancelled && setResult({ id: docId, state })
    api
      .getDoc(docId)
      .then((doc) => settle({ kind: 'ready', doc }))
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 404) settle({ kind: 'notfound' })
        else settle({ kind: 'error', message: e instanceof ApiError ? e.detail : 'Could not load document' })
      })
    return () => {
      cancelled = true
    }
  }, [docId, validId])

  const state: LoadState = !validId
    ? { kind: 'notfound' }
    : result?.id === docId
      ? result.state
      : { kind: 'loading' }

  if (state.kind === 'notfound') return <NotFoundPage message={NOT_FOUND_MESSAGE} />
  if (state.kind === 'error')
    return (
      <Centered>
        <p className="text-rose-700">{state.message}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 text-sm text-blue-700 underline">
          Try again
        </button>
      </Centered>
    )
  if (state.kind === 'loading')
    return (
      <Centered>
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" aria-label="Loading" />
      </Centered>
    )
  return <DocEditor key={state.doc.id} doc={state.doc} />
}

function DocEditor({ doc }: { doc: Doc }) {
  const { user } = useAuth()
  const [shareOpen, setShareOpen] = useState(false)
  const readOnly = doc.my_role === 'viewer'
  const saver = useDocSaver(doc.id, doc.version)
  const stopped = saver.status === 'conflict' || saver.status === 'forbidden' || saver.status === 'gone'

  const [title, setTitle] = useState(doc.title) // last committed title
  const [draftTitle, setDraftTitle] = useState(doc.title)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false },
      }),
      Placeholder.configure({ placeholder: 'Start typing…' }),
    ],
    content: doc.content_html,
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: 'prose prose-slate max-w-none min-h-[60vh] focus:outline-none',
        'aria-label': 'Document body',
      },
    },
    onUpdate: ({ editor: e }) => {
      if (e.isEditable) saver.queue({ content_html: e.getHTML() })
    },
  })

  // Lock the editor for viewers and once saving has stopped. emitUpdate=false so this never triggers a save.
  useEffect(() => {
    editor?.setEditable(!readOnly && !stopped, false)
  }, [editor, readOnly, stopped])

  useEffect(() => {
    document.title = `${title} – EasyDocs`
  }, [title])

  // Ctrl/Cmd+S saves now instead of opening the browser's "Save page" dialog.
  const { saveNow } = saver
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (!readOnly) saveNow()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [readOnly, saveNow])

  const commitTitle = () => {
    const next = draftTitle.trim()
    if (!next) {
      setDraftTitle(title) // empty → revert
      return
    }
    setDraftTitle(next)
    if (next !== title) {
      setTitle(next)
      saver.queue({ title: next })
      saver.saveNow()
    }
  }

  const onTitleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur()
      editor?.commands.focus('start')
    } else if (e.key === 'Escape') {
      setDraftTitle(title)
      e.currentTarget.blur()
    }
  }

  const titleEditable = !readOnly && !stopped

  return (
    <div className="flex min-h-full flex-col bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3 px-3 pt-2 sm:px-4">
          <Link
            to="/"
            title="All documents"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5M9 13h6M9 17h4" />
            </svg>
            <span className="sr-only">All documents</span>
          </Link>
          <div className="min-w-0 flex-1">
            <label htmlFor="doc-title" className="sr-only">
              Document title
            </label>
            <input
              id="doc-title"
              value={draftTitle}
              maxLength={TITLE_MAX}
              readOnly={!titleEditable}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={onTitleKey}
              className="w-full max-w-xl truncate rounded-md border border-transparent px-1.5 py-0.5 text-lg text-slate-900 read-only:cursor-default hover:border-slate-300 read-only:hover:border-transparent focus:border-blue-500 focus:outline-none"
            />
            <div className="flex items-center gap-2 px-1.5 text-xs text-slate-500">
              {doc.my_role === 'owner' ? <span>Your document</span> : <span>Owned by {doc.owner.name}</span>}
              <RoleBadge role={doc.my_role} />
            </div>
          </div>
          <SaveStatus status={saver.status} readOnly={readOnly} onRetry={saver.saveNow} />
          {doc.my_role === 'owner' && (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              Share
            </button>
          )}
          <UserMenu />
        </div>
        <div className="flex justify-center px-3 py-2">
          {editor && <Toolbar editor={editor} disabled={!titleEditable} />}
        </div>
      </header>

      <Banners
        readOnly={readOnly}
        status={saver.status}
        errorMessage={saver.errorMessage}
        onRetry={saver.saveNow}
        ownerName={doc.owner.name}
      />

      {doc.my_role === 'owner' && user && (
        <ShareDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          docId={doc.id}
          docTitle={title}
          owner={user}
        />
      )}

      <main className="flex-1 px-2 py-6 sm:px-4 sm:py-8">
        <div className="mx-auto min-h-[1056px] max-w-[816px] bg-white px-6 py-10 shadow-sm ring-1 ring-slate-200 sm:px-[72px] sm:py-[72px]">
          <EditorContent editor={editor} />
        </div>
      </main>
    </div>
  )
}

function Banners({
  readOnly,
  status,
  errorMessage,
  onRetry,
  ownerName,
}: {
  readOnly: boolean
  status: string
  errorMessage: string | null
  onRetry: () => void
  ownerName: string
}) {
  if (status === 'error')
    return (
      <Banner
        tone="error"
        action={
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md bg-white px-3 py-1 font-medium ring-1 ring-rose-300 hover:bg-rose-100"
          >
            Retry
          </button>
        }
      >
        Your latest changes aren't saved yet{errorMessage ? `: ${errorMessage}` : '.'} They're kept in the editor.
      </Banner>
    )
  if (status === 'conflict')
    return (
      <Banner tone="error" action={<ReloadButton />}>
        This document was changed by someone else. Reload to see the latest.
      </Banner>
    )
  if (status === 'forbidden')
    return (
      <Banner tone="error" action={<ReloadButton />}>
        Your access changed to view only, so your latest edits weren't saved.
      </Banner>
    )
  if (status === 'gone')
    return (
      <Banner
        tone="error"
        action={
          <Link to="/" className="font-medium underline">
            Back to documents
          </Link>
        }
      >
        You no longer have access to this document. Your latest edits weren't saved.
      </Banner>
    )
  if (readOnly)
    return (
      <Banner tone="info">
        You have view access. Ask {ownerName} for edit access if you need to make changes.
      </Banner>
    )
  return null
}

function Banner({ tone, children, action }: { tone: 'info' | 'error'; children: ReactNode; action?: ReactNode }) {
  const cls =
    tone === 'error'
      ? 'bg-rose-50 text-rose-900 border-rose-200'
      : 'bg-amber-50 text-amber-900 border-amber-200'
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`border-b px-4 py-2.5 text-sm ${cls}`}>
      <div className="mx-auto flex max-w-[816px] flex-wrap items-center justify-between gap-2">
        <span>{children}</span>
        {action}
      </div>
    </div>
  )
}

function ReloadButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="rounded-md bg-white px-3 py-1 font-medium ring-1 ring-rose-300 hover:bg-rose-100"
    >
      Reload
    </button>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-full flex-col items-center justify-center p-8 text-center">{children}</div>
}
