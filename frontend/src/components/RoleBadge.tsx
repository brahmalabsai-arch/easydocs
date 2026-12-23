import type { MyRole } from '../api/types'

const STYLES: Record<MyRole, string> = {
  owner: 'bg-slate-100 text-slate-700 ring-slate-200',
  editor: 'bg-blue-50 text-blue-700 ring-blue-200',
  viewer: 'bg-amber-50 text-amber-800 ring-amber-200',
}

const LABELS: Record<MyRole, string> = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' }

export default function RoleBadge({ role }: { role: MyRole }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[role]}`}
    >
      {LABELS[role]}
    </span>
  )
}
