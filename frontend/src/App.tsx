import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuth } from './hooks/useAuth'
import DocsListPage from './pages/DocsListPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'

// Tiptap/ProseMirror is most of the bundle: only load it when a document is opened.
const EditorPage = lazy(() => import('./pages/EditorPage'))

function Spinner() {
  return (
    <div className="flex min-h-full items-center justify-center">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" aria-label="Loading" />
    </div>
  )
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, signedOut } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  // Remember the page only for "opened a link while signed out", not for an explicit sign-out.
  if (!user) return <Navigate to="/login" replace state={signedOut ? null : { from: location.pathname }} />
  return <Suspense fallback={<Spinner />}>{children}</Suspense>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RequireAuth><DocsListPage /></RequireAuth>} />
      <Route path="/documents/:id" element={<RequireAuth><EditorPage /></RequireAuth>} />
      <Route path="*" element={<RequireAuth><NotFoundPage /></RequireAuth>} />
    </Routes>
  )
}
