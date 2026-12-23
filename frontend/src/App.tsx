import { useEffect, useState } from 'react'

type Health = 'checking' | 'ok' | 'down'

export default function App() {
  const [health, setHealth] = useState<Health>('checking')

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setHealth(r.ok ? 'ok' : 'down'))
      .catch(() => setHealth('down'))
  }, [])

  const dot =
    health === 'ok' ? 'bg-emerald-500' : health === 'down' ? 'bg-rose-500' : 'bg-amber-400'

  return (
    <main className="flex h-full items-center justify-center">
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold">EasyDocs</h1>
        <p className="mt-1 text-sm text-slate-500">Skeleton build — features land in the next phases.</p>
        <p className="mt-4 flex items-center gap-2 text-sm">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${dot}`} />
          API: <code className="font-mono">{health}</code>
        </p>
      </div>
    </main>
  )
}
