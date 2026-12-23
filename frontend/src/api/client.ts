import type { Doc, DocList, DocPatch, ErrorBody, Share, ShareRole, User } from './types'

/** Every non-2xx response (and network failure, status 0) becomes an ApiError. */
export class ApiError extends Error {
  readonly status: number
  readonly detail: string
  readonly body: ErrorBody | null

  constructor(status: number, detail: string, body: ErrorBody | null = null) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.body = body
  }
}

let onUnauthorized: (() => void) | null = null

/** Registered by AuthProvider: any 401 drops the session and sends the user to /login. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

function isErrorBody(value: unknown): value is ErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { detail?: unknown }).detail === 'string'
  )
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  let res: Response
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      // FormData sets its own multipart boundary header.
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  }

  if (res.status === 204) return undefined as T

  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const errBody = isErrorBody(data) ? data : null
    const detail = errBody?.detail ?? `Something went wrong (HTTP ${res.status}). Please try again.`
    if (res.status === 401 && !path.startsWith('/api/auth/')) onUnauthorized?.()
    throw new ApiError(res.status, detail, errBody)
  }
  return data as T
}

export const api = {
  // auth & users
  seededUsers: () => request<User[]>('GET', '/api/users/seeded'),
  login: (userId: number) => request<User>('POST', '/api/auth/login', { user_id: userId }),
  logout: () => request<void>('POST', '/api/auth/logout'),
  me: () => request<User>('GET', '/api/auth/me'),
  otherUsers: () => request<User[]>('GET', '/api/users'),

  // documents
  listDocs: () => request<DocList>('GET', '/api/documents'),
  createDoc: (title?: string) => request<Doc>('POST', '/api/documents', title ? { title } : {}),
  getDoc: (id: number) => request<Doc>('GET', `/api/documents/${id}`),
  patchDoc: (id: number, patch: DocPatch) => request<Doc>('PATCH', `/api/documents/${id}`, patch),
  deleteDoc: (id: number) => request<void>('DELETE', `/api/documents/${id}`),
  importFile: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<Doc>('POST', '/api/documents/import', form)
  },

  // shares (owner only)
  listShares: (id: number) => request<Share[]>('GET', `/api/documents/${id}/shares`),
  putShare: (id: number, userId: number, role: ShareRole) =>
    request<Share>('PUT', `/api/documents/${id}/shares`, { user_id: userId, role }),
  revokeShare: (id: number, userId: number) =>
    request<void>('DELETE', `/api/documents/${id}/shares/${userId}`),
}
