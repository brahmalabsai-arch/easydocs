import { Link } from 'react-router'
import TopBar from '../components/TopBar'

export default function NotFoundPage({
  message = "This page doesn't exist.",
}: {
  message?: string
}) {
  return (
    <div className="min-h-full">
      <TopBar />
      <main className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
        <p className="text-5xl font-semibold text-slate-300">404</p>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">{message}</h1>
        <p className="mt-2 text-sm text-slate-500">
          Check the link, or ask the owner to share the document with you.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Back to documents
        </Link>
      </main>
    </div>
  )
}
