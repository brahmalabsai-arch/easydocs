// Mirrors backend/app/schemas.py 1:1 (snake_case, no conversion layer).

export type MyRole = 'owner' | 'editor' | 'viewer'
export type ShareRole = 'editor' | 'viewer'

export interface User {
  id: number
  name: string
  email: string
}

export interface UserRef {
  id: number
  name: string
}

export interface Doc {
  id: number
  title: string
  content_html: string
  version: number
  created_at: string
  updated_at: string
  my_role: MyRole
  owner: UserRef
}

export interface DocSummary {
  id: number
  title: string
  updated_at: string
  my_role: MyRole
  owner: UserRef
  share_count: number | null
}

export interface DocList {
  owned: DocSummary[]
  shared: DocSummary[]
}

export interface DocPatch {
  version: number
  title?: string
  content_html?: string
}

export interface Share {
  user: User
  role: ShareRole
}

export interface ErrorBody {
  detail: string
  current_version?: number
}
