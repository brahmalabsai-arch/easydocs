import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api/client'

/**
 * Single-flight autosaver (docs/02_ARCHITECTURE.md §7).
 *
 * - Changes merge into one pending patch; a 1.5 s debounce triggers a save.
 * - At most ONE PATCH is in flight. Changes that arrive mid-flight are saved
 *   right after it returns, using the version from that response.
 * - 409 / 404 / 403 stop autosaving for good (the page shows a banner).
 * - Network / 5xx failures keep the patch pending and show "Save failed – Retry".
 */

export type SaveStatus =
  | 'saved'
  | 'dirty'
  | 'saving'
  | 'error' // retryable (network, 5xx, 413…)
  | 'conflict' // 409: someone else saved first
  | 'forbidden' // 403: access downgraded to viewer
  | 'gone' // 404: access revoked or document deleted

type PendingPatch = { title?: string; content_html?: string }

export const AUTOSAVE_DELAY_MS = 1500
const STOPPED: ReadonlySet<SaveStatus> = new Set(['conflict', 'forbidden', 'gone'])

// Every mounted saver registers a "drain" so actions that end the session
// (Switch user / sign out) can save pending edits *before* the cookie is cleared.
const drains = new Set<() => Promise<void>>()

/** Wait until every open document has saved (or given up). Bounded to ~5 s. */
export async function flushAllSavers(): Promise<void> {
  await Promise.all([...drains].map((drain) => drain()))
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

export interface DocSaver {
  status: SaveStatus
  errorMessage: string | null
  /** Merge a change into the pending patch and (re)start the debounce. */
  queue: (change: PendingPatch) => void
  /** Save immediately (Ctrl/Cmd+S, title commit, Retry). */
  saveNow: () => void
}

export function useDocSaver(docId: number, initialVersion: number): DocSaver {
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const versionRef = useRef(initialVersion)
  const pendingRef = useRef<PendingPatch>({})
  const inFlightRef = useRef(false)
  const stoppedRef = useRef(false)
  const timerRef = useRef<number | null>(null)

  const hasPending = () => Object.keys(pendingRef.current).length > 0

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const flush = useCallback((): Promise<void> => {
    const run = async (): Promise<void> => {
      clearTimer()
      if (inFlightRef.current || stoppedRef.current) return
      if (!hasPending()) return

      const patch = pendingRef.current
      pendingRef.current = {}
      inFlightRef.current = true
      setStatus('saving')

      try {
        const doc = await api.patchDoc(docId, { version: versionRef.current, ...patch })
        versionRef.current = doc.version
        inFlightRef.current = false
        setErrorMessage(null)
        if (hasPending()) {
          await run() // changes arrived mid-flight → save them now with the new version
        } else {
          setStatus('saved')
        }
      } catch (e: unknown) {
        inFlightRef.current = false
        // Put the failed patch back underneath anything typed since (newer wins).
        pendingRef.current = { ...patch, ...pendingRef.current }
        const err = e instanceof ApiError ? e : new ApiError(0, 'Save failed')
        let next: SaveStatus = 'error'
        if (err.status === 409) next = 'conflict'
        else if (err.status === 404) next = 'gone'
        else if (err.status === 403) next = 'forbidden'
        if (STOPPED.has(next)) stoppedRef.current = true
        setErrorMessage(err.detail)
        setStatus(next)
      }
    }
    return run()
  }, [docId])

  const queue = useCallback(
    (change: PendingPatch) => {
      if (stoppedRef.current) return
      pendingRef.current = { ...pendingRef.current, ...change }
      if (!inFlightRef.current) setStatus('dirty')
      clearTimer()
      timerRef.current = window.setTimeout(() => void flush(), AUTOSAVE_DELAY_MS)
    },
    [flush],
  )

  const saveNow = useCallback(() => void flush(), [flush])

  useEffect(() => {
    const drain = async () => {
      for (let i = 0; i < 50; i++) {
        if (stoppedRef.current) return
        if (inFlightRef.current) {
          await sleep(100)
        } else if (hasPending()) {
          await flush()
          if (hasPending()) return // that attempt failed; don't hammer a dead server
        } else {
          return
        }
      }
    }
    drains.add(drain)
    return () => {
      drains.delete(drain)
    }
  }, [flush])

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // Once stopped (conflict/revoked) the banner already explains; don't block "Reload".
      if (!stoppedRef.current && (hasPending() || inFlightRef.current)) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  // In-app navigation (route change / unmount): flush whatever is pending.
  useEffect(() => {
    return () => {
      clearTimer()
      void flush()
    }
  }, [flush])

  return { status, errorMessage, queue, saveNow }
}
