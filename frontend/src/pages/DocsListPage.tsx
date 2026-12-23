import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, ApiError } from '../api/client'
import type { DocList, DocSummary } from '../api/types'
import ConfirmDialog from '../components/ConfirmDialog'
import ImportButton from '../components/ImportButton'
import RoleBadge from '../components/RoleBadge'
import TopBar from '../components/TopBar'
import { useToast } from '../hooks/useToast'
import { absoluteTime, timeAgo } from '../lib/format'
import { IMPORT_HELP } from '../lib/importRules'

export default function DocsListPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [docs, setDocs] = useState<DocList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toDelete, setToDelete] = useState<DocSummary | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    document.title = 'EasyDocs'
    api
      .listDocs()
      .then(setDocs)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.detail : 'Could not load documents'))
  }, [])

  const createDoc = async () => {
    setCreating(true)
    setError(null)
    try {
      const doc = await api.createDoc()
      navigate(`/documents/${doc.id}`)
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.detail : 'Could not create document')
      setCreating(false)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api.deleteDoc(toDelete.id)
      setDocs((d) => d && { ...d, owned: d.owned.filter((x) => x.id !== toDelete.id) })
      toast.show(`Deleted “${toDelete.title}”`)
      setToDelete(null)
    } catch (e: unknown) {
      toast.show(e instanceof ApiError ? e.detail : 'Could not delete document', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="min-h-full">
      <TopBar />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <div className="flex flex-col items-end gap-1">
            <div className="flex gap-2">
              <ImportButton />
              <button
                type="button"
                onClick={() => void createDoc()}
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-60"
              >
                <span aria-hidden className="text-lg leading-none">+</span>
                {creating ? 'Creating…' : 'New document'}
              </button>
            </div>
            <p className="text-xs text-slate-500">Import: {IMPORT_HELP}</p>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200" role="alert">
            {error}
          </p>
        )}

        <Section
          title="My documents"
          docs={docs?.owned}
          empty="You don't own any documents yet. Create one or import a file to get started."
          onDelete={setToDelete}
        />
        <Section title="Shared with me" docs={docs?.shared} empty="Nothing has been shared with you yet." />
      </main>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete document?"
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => !deleting && setToDelete(null)}
      >
        “{toDelete?.title}” will be permanently deleted
        {toDelete?.share_count ? ` and removed for the ${toDelete.share_count} people it's shared with` : ''}. This
        can't be undone.
      </ConfirmDialog>
    </div>
  )
}

function Section({
  title,
  docs,
  empty,
  onDelete,
}: {
  title: string
  docs: DocSummary[] | undefined
  empty: string
  onDelete?: (doc: DocSummary) => void
}) {
  const headingId = `h-${title.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <section className="mt-8" aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-2 text-sm font-medium uppercase tracking-wide text-slate-500">
        {title}
        {docs && docs.length > 0 && <span className="ml-2 font-normal normal-case text-slate-400">{docs.length}</span>}
      </h2>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {docs === undefined ? (
          <ul aria-busy="true">
            {[0, 1].map((i) => (
              <li key={i} className="h-[60px] animate-pulse border-b border-slate-100 bg-slate-50 last:border-0" />
            ))}
          </ul>
        ) : docs.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">{empty}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {docs.map((d) => (
              <li key={d.id}>
                <DocRow doc={d} onDelete={onDelete} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function DocRow({ doc, onDelete }: { doc: DocSummary; onDelete?: (doc: DocSummary) => void }) {
  const owned = doc.my_role === 'owner'
  return (
    <div className="group flex items-center hover:bg-slate-50">
      <Link
        to={`/documents/${doc.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 focus:outline-none focus-visible:bg-blue-50"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-blue-600" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-slate-900">{doc.title}</span>
          <span className="block truncate text-xs text-slate-500">
            {owned ? '' : `Owned by ${doc.owner.name} · `}
            <time dateTime={doc.updated_at} title={absoluteTime(doc.updated_at)}>
              Edited {timeAgo(doc.updated_at)}
            </time>
          </span>
        </span>
        {owned ? (
          doc.share_count !== null &&
          doc.share_count > 0 && (
            <span className="flex items-center gap-1 text-xs text-slate-500" title="Shared with other people">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
              </svg>
              Shared with {doc.share_count}
            </span>
          )
        ) : (
          <RoleBadge role={doc.my_role} />
        )}
      </Link>
      {owned && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(doc)}
          aria-label={`Delete “${doc.title}”`}
          title="Delete"
          className="mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-400 opacity-60 hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 group-hover:opacity-100"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6" />
          </svg>
        </button>
      )}
    </div>
  )
}
