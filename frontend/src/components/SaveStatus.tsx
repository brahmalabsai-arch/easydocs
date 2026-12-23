import type { SaveStatus as Status } from '../hooks/useDocSaver'

interface Props {
  status: Status
  readOnly: boolean
  onRetry: () => void
}

export default function SaveStatus({ status, readOnly, onRetry }: Props) {
  if (readOnly && status === 'saved') return <span className="text-sm text-slate-500">View only</span>

  switch (status) {
    case 'saving':
      return (
        <span className="flex items-center gap-1.5 text-sm text-slate-500" aria-live="polite">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
          Saving…
        </span>
      )
    case 'dirty':
      return <span className="text-sm text-slate-500">Unsaved changes</span>
    case 'error':
      return (
        <span className="flex items-center gap-2 text-sm text-rose-700" role="alert">
          Save failed
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md px-2 py-0.5 font-medium text-rose-700 ring-1 ring-rose-300 hover:bg-rose-50"
          >
            Retry
          </button>
        </span>
      )
    case 'conflict':
    case 'forbidden':
    case 'gone':
      return <span className="text-sm text-rose-700">Not saved</span>
    case 'saved':
      return (
        <span className="flex items-center gap-1 text-sm text-slate-500" aria-live="polite">
          <svg viewBox="0 0 20 20" className="h-4 w-4 text-emerald-600" fill="currentColor" aria-hidden>
            <path
              fillRule="evenodd"
              d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z"
              clipRule="evenodd"
            />
          </svg>
          Saved
        </span>
      )
  }
}
