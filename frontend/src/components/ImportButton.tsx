import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { api, ApiError } from '../api/client'
import { useToast } from '../hooks/useToast'
import { IMPORT_ACCEPT, IMPORT_HELP, checkImportFile } from '../lib/importRules'

export default function ImportButton() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow re-picking the same file after an error
    if (!file) return

    const problem = checkImportFile(file)
    if (problem) {
      toast.show(`${file.name}: ${problem}`, 'error')
      return
    }

    setBusy(true)
    try {
      const doc = await api.importFile(file)
      toast.show(`Imported “${doc.title}”`)
      navigate(`/documents/${doc.id}`)
    } catch (err: unknown) {
      toast.show(err instanceof ApiError ? `${file.name}: ${err.detail}` : 'Import failed', 'error')
      setBusy(false)
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={IMPORT_ACCEPT}
        onChange={(e) => void onPick(e)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        title={IMPORT_HELP}
        className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 15V3m0 0-4 4m4-4 4 4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
        </svg>
        {busy ? 'Importing…' : 'Import file'}
      </button>
    </>
  )
}
