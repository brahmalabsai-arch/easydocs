import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { api, ApiError } from '../api/client'
import type { Share, ShareRole, User } from '../api/types'
import { useToast } from '../hooks/useToast'
import Modal from './Modal'

interface Props {
  open: boolean
  onClose: () => void
  docId: number
  docTitle: string
  owner: User
}

export default function ShareDialog({ open, onClose, docId, docTitle, owner }: Props) {
  return (
    <Modal open={open} onClose={onClose} title={`Share “${docTitle}”`}>
      <ShareBody docId={docId} owner={owner} onClose={onClose} />
    </Modal>
  )
}

const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.detail : fallback)

function ShareBody({ docId, owner, onClose }: { docId: number; owner: User; onClose: () => void }) {
  const toast = useToast()
  const [shares, setShares] = useState<Share[] | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pickedUser, setPickedUser] = useState<string>('')
  const [pickedRole, setPickedRole] = useState<ShareRole>('viewer')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.listShares(docId), api.otherUsers()])
      .then(([s, u]) => {
        if (cancelled) return
        setShares(s)
        setUsers(u)
      })
      .catch((e: unknown) => !cancelled && setLoadError(errText(e, 'Could not load sharing settings')))
    return () => {
      cancelled = true
    }
  }, [docId])

  const sharedIds = new Set(shares?.map((s) => s.user.id))
  const candidates = users.filter((u) => !sharedIds.has(u.id))
  const selectedUser = candidates.some((u) => String(u.id) === pickedUser) ? pickedUser : ''

  const upsertLocal = (share: Share) =>
    setShares((prev) => {
      const rest = (prev ?? []).filter((s) => s.user.id !== share.user.id)
      return [...rest, share].sort((a, b) => a.user.name.localeCompare(b.user.name))
    })

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedUser) return
    setBusy(true)
    try {
      const share = await api.putShare(docId, Number(selectedUser), pickedRole)
      upsertLocal(share)
      setPickedUser('')
      toast.show(`Shared with ${share.user.name} (${share.role === 'editor' ? 'can edit' : 'can view'})`)
    } catch (err: unknown) {
      toast.show(errText(err, 'Could not share'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const changeRole = async (userId: number, role: ShareRole) => {
    setBusy(true)
    try {
      upsertLocal(await api.putShare(docId, userId, role))
    } catch (err: unknown) {
      toast.show(errText(err, 'Could not change access'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (share: Share) => {
    setBusy(true)
    try {
      await api.revokeShare(docId, share.user.id)
      setShares((prev) => (prev ?? []).filter((s) => s.user.id !== share.user.id))
      toast.show(`Removed ${share.user.name}'s access`)
    } catch (err: unknown) {
      toast.show(errText(err, 'Could not remove access'), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (loadError) return <p className="mt-4 text-sm text-rose-700" role="alert">{loadError}</p>

  return (
    <>
      <form onSubmit={(e) => void add(e)} className="mt-4 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="share-user">Person</label>
        <select
          id="share-user"
          value={selectedUser}
          onChange={(e) => setPickedUser(e.target.value)}
          disabled={shares === null || candidates.length === 0}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="">{candidates.length === 0 && shares !== null ? 'Everyone already has access' : 'Add a person…'}</option>
          {candidates.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.email})
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="share-role">Access</label>
        <RoleSelect id="share-role" value={pickedRole} onChange={setPickedRole} disabled={busy} />
        <button
          type="submit"
          disabled={!selectedUser || busy}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Share
        </button>
      </form>

      <h3 className="mt-6 text-sm font-medium text-slate-700">People with access</h3>
      <ul className="mt-2 divide-y divide-slate-100" aria-busy={shares === null}>
        <PersonRow user={owner} note="Owner (you)">
          <span className="px-2 text-sm text-slate-500">Owner</span>
        </PersonRow>
        {shares === null && <li className="my-2 h-12 animate-pulse rounded-lg bg-slate-100" />}
        {shares?.map((s) => (
          <PersonRow key={s.user.id} user={s.user}>
            <label className="sr-only" htmlFor={`role-${s.user.id}`}>Access for {s.user.name}</label>
            <RoleSelect
              id={`role-${s.user.id}`}
              value={s.role}
              disabled={busy}
              onChange={(role) => void changeRole(s.user.id, role)}
            />
            <button
              type="button"
              onClick={() => void revoke(s)}
              disabled={busy}
              className="rounded-md px-2 py-1 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              Remove
            </button>
          </PersonRow>
        ))}
      </ul>
      {shares?.length === 0 && (
        <p className="mt-1 text-sm text-slate-500">Only you can see this document.</p>
      )}

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
        >
          Done
        </button>
      </div>
    </>
  )
}

function PersonRow({ user, note, children }: { user: User; note?: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-200 text-sm font-medium text-slate-700" aria-hidden>
        {user.name.charAt(0)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900">
          {user.name} {note && <span className="font-normal text-slate-500">· {note}</span>}
        </span>
        <span className="block truncate text-xs text-slate-500">{user.email}</span>
      </span>
      {children}
    </li>
  )
}

function RoleSelect({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string
  value: ShareRole
  onChange: (role: ShareRole) => void
  disabled: boolean
}) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as ShareRole)}
      className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
    >
      <option value="viewer">Can view</option>
      <option value="editor">Can edit</option>
    </select>
  )
}
